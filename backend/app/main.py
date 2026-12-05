import os

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import (
    AssistantChatRequest,
    AssistantChatResponse,
    CropRecommendation,
    CropRecommendationRequest,
    HealthResponse,
    ProfitEstimateRequest,
    ProfitEstimateResponse,
    Season,
    Soil,
    WaterAvailability,
    WaterCalculationRequest,
    WaterCalculationResponse,
)
from app.services.assistant import (
    AssistantConfigurationError,
    AssistantProviderError,
    AssistantQuotaError,
    AssistantTimeoutError,
    generate_reply,
)
from app.services.crops import recommend_crops
from app.services.profit import estimate_profit
from app.services.water import calculate_water

default_origins = "http://localhost:3000,http://127.0.0.1:3000"
cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", default_origins).split(",")
    if origin.strip()
]

app = FastAPI(
    title="AgriCare Connect API",
    description="Lightweight agriculture planning API. Demo catalog values are illustrative, not live data.",
    version="0.1.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health", response_model=HealthResponse, tags=["health"])
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.get(
    "/api/v1/crops/recommendations",
    response_model=list[CropRecommendation],
    tags=["crops"],
)
def get_crop_recommendations(
    soil: Soil = Query(default="Red"),
    season: Season | None = Query(default=None),
    water_source: WaterAvailability = Query(default="Seasonal", alias="waterSource"),
) -> list[CropRecommendation]:
    return recommend_crops(soil, season, water_source)


@app.post(
    "/api/crops/recommend",
    response_model=list[CropRecommendation],
    tags=["crops"],
)
def post_crop_recommendations(request: CropRecommendationRequest) -> list[CropRecommendation]:
    return recommend_crops(request.soil, request.season, request.water_source)


@app.post(
    "/api/water/calculate",
    response_model=WaterCalculationResponse,
    tags=["water"],
)
def post_water_calculation(request: WaterCalculationRequest) -> WaterCalculationResponse:
    return calculate_water(request)


@app.post(
    "/api/profit/estimate",
    response_model=ProfitEstimateResponse,
    tags=["profit"],
)
def post_profit_estimate(request: ProfitEstimateRequest) -> ProfitEstimateResponse:
    return estimate_profit(request)


@app.post(
    "/api/v1/assistant/chat",
    response_model=AssistantChatResponse,
    tags=["assistant"],
)
@app.post(
    "/api/assistant/chat",
    response_model=AssistantChatResponse,
    tags=["assistant"],
)
def post_assistant_chat(request: AssistantChatRequest) -> AssistantChatResponse:
    try:
        reply, sources = generate_reply(request.message, request.farm_context)
    except AssistantConfigurationError:
        raise HTTPException(
            status_code=503,
            detail="Assistant service is not configured.",
        ) from None
    except AssistantTimeoutError:
        raise HTTPException(
            status_code=504,
            detail="Assistant response timed out. Please try again.",
        ) from None
    except AssistantQuotaError:
        raise HTTPException(
            status_code=429,
            detail=(
                "AI assistant is temporarily unavailable because the AI service has "
                "reached its usage limit. Please try again later."
            ),
        ) from None
    except AssistantProviderError:
        raise HTTPException(
            status_code=502,
            detail="Assistant service is temporarily unavailable. Please try again later.",
        ) from None
    return AssistantChatResponse(reply=reply, sources=sources)
