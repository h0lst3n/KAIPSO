from collections.abc import Generator
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from openai import AsyncOpenAI

from engineering_ops_agent.bootstrap import lifespan as lifespan_module
from engineering_ops_agent.bootstrap.config import Settings
from engineering_ops_agent.modules.investigations.application.incident_service import (
    IncidentService,
)
from engineering_ops_agent.presentation.api.dependencies import get_incident_service
from engineering_ops_agent.schemas import Environment
from engineering_ops_agent.shared.llm.protocols import LLMProvider


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        _env_file=None,
        app_name="KAIPSO",
        app_version="1.0.0",
        environment=Environment.DEVELOPMENT,
        debug=False,
        openai_api_key="test-key",
        openai_model="test-model",
        openai_reasoning_effort=None,
        openai_timeout_seconds=17,
        openai_max_retries=2,
        llm_max_output_tokens=256,
        llm_deadline_seconds=7,
    )


@pytest.fixture(scope="session")
def app_factory():
    # Importing main also constructs the default ASGI app.
    with patch(
        "engineering_ops_agent.bootstrap.config.get_settings",
        return_value=Settings(_env_file=None),
    ):
        from engineering_ops_agent.main import create_app

    return create_app


@pytest.fixture
def app(test_settings: Settings, app_factory) -> FastAPI:
    return app_factory(test_settings)


@pytest.fixture
def sdk_client_factory(monkeypatch: pytest.MonkeyPatch) -> MagicMock:
    sdk_client = MagicMock(spec=AsyncOpenAI)
    sdk_client.close = AsyncMock()
    factory = MagicMock(return_value=sdk_client)
    monkeypatch.setattr(lifespan_module, "AsyncOpenAI", factory)
    return factory


@pytest.fixture
def incident_service_mock(app: FastAPI) -> Generator[AsyncMock, None, None]:
    mock = AsyncMock(spec=IncidentService)
    app.dependency_overrides[get_incident_service] = lambda: mock

    try:
        yield mock
    finally:
        app.dependency_overrides.pop(get_incident_service, None)


@pytest.fixture
def llm_provider_mock() -> AsyncMock:
    return AsyncMock(spec=LLMProvider)


@pytest.fixture
def client(
    app: FastAPI,
    sdk_client_factory: MagicMock,
    llm_provider_mock: AsyncMock,
    monkeypatch: pytest.MonkeyPatch,
) -> Generator[TestClient, None, None]:
    monkeypatch.setattr(
        lifespan_module, "OpenAIProvider", lambda **kwargs: llm_provider_mock
    )
    with TestClient(app) as client:
        yield client
