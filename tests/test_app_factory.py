import json
from unittest.mock import AsyncMock, MagicMock, call

from fastapi import Request
from fastapi.testclient import TestClient
from openai import AsyncOpenAI

from engineering_ops_agent.bootstrap import lifespan as lifespan_module
from engineering_ops_agent.bootstrap.config import Settings
from engineering_ops_agent.presentation.api.dependencies import get_app_settings
from engineering_ops_agent.schemas import Environment
from engineering_ops_agent.shared.llm.exceptions import LLMTimeoutError
from engineering_ops_agent.shared.llm.protocols import LLMProvider
from engineering_ops_agent.shared.llm.schemas import LLMResponse


def test_factory_uses_default_settings_only_when_omitted(
    app_factory, test_settings, monkeypatch
):
    from engineering_ops_agent import main

    defaults = Settings(_env_file=None, app_name="Default app")
    get_settings = MagicMock(return_value=defaults)
    monkeypatch.setattr(main, "get_settings", get_settings)

    explicit = app_factory(test_settings)
    get_settings.assert_not_called()
    default = app_factory()
    get_settings.assert_called_once_with()

    assert explicit is not default
    assert explicit.state.settings is test_settings
    assert default.state.settings is defaults
    assert explicit.dependency_overrides is not default.dependency_overrides


def test_get_app_settings_returns_request_application_settings(app, test_settings):
    request = Request({"type": "http", "app": app})
    assert get_app_settings(request) is test_settings


def test_factory_registers_routes_and_handlers_on_each_app(
    app_factory, test_settings, sdk_client_factory, llm_provider_mock, monkeypatch
):
    monkeypatch.setattr(
        lifespan_module, "OpenAIProvider", lambda **kwargs: llm_provider_mock
    )
    endpoint = "/api/v1/incidents/analyze"
    payload = {"service": "checkout", "environment": "production", "logs": ["Timeout"]}
    other_settings = Settings(
        _env_file=None, app_name="Other", app_version="2.0.0", openai_api_key="test-key"
    )
    for settings in (test_settings, other_settings):
        with TestClient(app_factory(settings)) as client:
            schema = client.get("/openapi.json").json()
            assert schema["info"]["title"] == settings.app_name
            assert schema["info"]["version"] == settings.app_version
            assert set(schema["paths"]) == {"/health", endpoint}
            assert set(schema["paths"]["/health"]) == {"get"}
            assert set(schema["paths"][endpoint]) == {"post"}

            llm_provider_mock.generate.reset_mock()
            blocked = client.post(
                endpoint, json={**payload, "logs": ["password=synthetic"]}
            )
            assert blocked.status_code == 422
            assert blocked.json() == {
                "code": "SENSITIVE_DATA_DETECTED",
                "message": "Potential sensitive data detected",
            }
            llm_provider_mock.generate.assert_not_awaited()

            llm_provider_mock.generate.side_effect = LLMTimeoutError("private detail")
            timeout = client.post(endpoint, json=payload)
            assert timeout.status_code == 504
            assert timeout.json() == {
                "code": "LLM_TIMEOUT",
                "message": "LLM provider request timed out",
            }
            llm_provider_mock.generate.assert_awaited_once()


def test_factory_isolates_overlapping_lifespans(
    app, app_factory, test_settings, sdk_client_factory, llm_provider_mock, monkeypatch
):
    other_settings = Settings(
        _env_file=None,
        app_name="Second app",
        app_version="2.0.0",
        environment=Environment.STAGING,
        debug=True,
        openai_api_key="second-test-key",
        openai_model="second-model",
        openai_reasoning_effort="high",
        openai_timeout_seconds=31,
        openai_max_retries=0,
        llm_max_output_tokens=768,
        llm_deadline_seconds=15,
    )
    other = app_factory(other_settings)
    first_sdk = sdk_client_factory.return_value
    second_sdk = MagicMock(spec=AsyncOpenAI)
    second_sdk.close = AsyncMock()
    sdk_client_factory.side_effect = [first_sdk, second_sdk]
    other_provider = AsyncMock(spec=LLMProvider)
    provider_factory = MagicMock(side_effect=[llm_provider_mock, other_provider])
    monkeypatch.setattr(lifespan_module, "OpenAIProvider", provider_factory)

    investigation = {
        "severity": "low",
        "summary": "Transient failure",
        "impact": "Checkout was briefly unavailable.",
        "evidence": [],
        "hypotheses": [],
        "proposed_actions": [],
        "limitations": [],
        "security_findings": [],
    }
    payload = {"service": "checkout", "environment": "production", "logs": ["Timeout"]}
    endpoint = "/api/v1/incidents/analyze"
    with TestClient(app) as first:
        with TestClient(other) as second:
            assert sdk_client_factory.call_args_list == [
                call(api_key="test-key", timeout=17, max_retries=2),
                call(api_key="second-test-key", timeout=31, max_retries=0),
            ]
            assert provider_factory.call_args_list == [
                call(client=first_sdk, model="test-model", reasoning_effort=None),
                call(client=second_sdk, model="second-model", reasoning_effort="high"),
            ]
            for client, settings, provider in [
                (first, test_settings, llm_provider_mock),
                (second, other_settings, other_provider),
            ]:
                assert client.app.state.settings is settings
                assert client.app.state.llm_provider is provider
                assert client.app.debug is settings.debug
                health = client.get("/health")
                assert health.status_code == 200
                assert health.json() == {
                    "status": "OK",
                    "environment": settings.environment.value,
                    "version": settings.app_version,
                }
                provider.generate.return_value = LLMResponse(
                    text=json.dumps(investigation),
                    provider="openai",
                    model=settings.openai_model,
                )
                response = client.post(endpoint, json=payload)
                assert response.status_code == 200
                assert response.json()["investigation"] == investigation
                provider.generate.assert_awaited_once()
                (request,) = provider.generate.await_args.args
                assert request.max_tokens == settings.llm_max_output_tokens

            first_sdk.close.assert_not_awaited()
            second_sdk.close.assert_not_awaited()

        second_sdk.close.assert_awaited_once_with()
        first_sdk.close.assert_not_awaited()
        assert first.post(endpoint, json=payload).status_code == 200
        assert llm_provider_mock.generate.await_count == 2
        assert other_provider.generate.await_count == 1

    first_sdk.close.assert_awaited_once_with()
    second_sdk.close.assert_awaited_once_with()
