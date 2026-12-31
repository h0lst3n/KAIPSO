from typing import Annotated

from fastapi import APIRouter, Depends

from engineering_ops_agent.modules.investigations.application.incident_service import (
    IncidentService,
)
from engineering_ops_agent.presentation.api.dependencies import get_incident_service
from engineering_ops_agent.schemas import IncidentRequest, IncidentResponse

router = APIRouter(
    prefix="/incidents",
    tags=["Incidents"],
)


@router.post("/analyze")
async def analyze_incident(
    incident: IncidentRequest,
    service: Annotated[IncidentService, Depends(get_incident_service)],
) -> IncidentResponse:
    return await service.analyze(incident)
