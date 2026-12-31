from contextlib import asynccontextmanager

from fastapi import FastAPI
from openai import AsyncOpenAI

from engineering_ops_agent.bootstrap.config import Settings
from engineering_ops_agent.infrastructure.llm.providers.openai_provider import (
    OpenAIProvider,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings: Settings = app.state.settings
    client = AsyncOpenAI(
        api_key=settings.get_openai_api_key().get_secret_value(),
        timeout=settings.openai_timeout_seconds,
        max_retries=settings.openai_max_retries,
    )

    try:
        app.state.llm_provider = OpenAIProvider(
            client=client,
            model=settings.openai_model,
            reasoning_effort=settings.openai_reasoning_effort,
        )
        print("Application started")

        yield
    finally:
        print("Cleanup")

        await client.close()

        print("Application stopped")
