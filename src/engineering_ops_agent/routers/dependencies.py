from typing import Annotated

from fastapi import Depends

from engineering_ops_agent.config import Settings, get_settings
from engineering_ops_agent.llm.dependencies import get_llm_provider
from engineering_ops_agent.llm.protocols import LLMProvider
from engineering_ops_agent.services.incident_service import IncidentService


def get_incident_service(
    provider: Annotated[LLMProvider, Depends(get_llm_provider)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> IncidentService:
    return IncidentService(llm_provider=provider, settings=settings)
