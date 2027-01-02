from fastapi.testclient import TestClient
from pydantic import SecretStr


def test_health(client: TestClient, test_settings, llm_provider_mock):
    test_settings.database_url = SecretStr(
        "postgresql://kaipso_app:synthetic@localhost:5432/kaipso"
    )
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "OK",
        "environment": test_settings.environment.value,
        "version": test_settings.app_version,
    }
    llm_provider_mock.generate.assert_not_awaited()
