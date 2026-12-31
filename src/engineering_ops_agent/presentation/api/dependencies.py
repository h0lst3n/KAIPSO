from typing import Annotated

from fastapi import Depends, Request

from engineering_ops_agent.bootstrap.config import Settings
from engineering_ops_agent.modules.investigations.application.incident_service import (
    IncidentService,
)
from engineering_ops_agent.shared.llm.protocols import LLMProvider


def get_app_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_llm_provider(request: Request) -> LLMProvider:
    return request.app.state.llm_provider


def get_incident_service(
    provider: Annotated[LLMProvider, Depends(get_llm_provider)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> IncidentService:
    return IncidentService(llm_provider=provider, settings=settings)
