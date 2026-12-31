from fastapi.testclient import TestClient


def test_health(client: TestClient, test_settings, llm_provider_mock):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "OK",
        "environment": test_settings.environment.value,
        "version": test_settings.app_version,
    }
    llm_provider_mock.generate.assert_not_awaited()
