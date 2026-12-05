from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Soil = Literal["Red", "Black", "Loamy", "Sandy", "Clay"]
Season = Literal["Kharif", "Rabi", "Zaid"]
WaterAvailability = Literal["Year-round", "Seasonal", "Scarce"]
IrrigationMethod = Literal["Flood", "Sprinkler", "Drip"]


class CropRecommendationRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    soil: Soil = "Red"
    season: Season | None = None
    water_source: WaterAvailability = Field(default="Seasonal", alias="waterSource")
    area_acres: float | None = Field(default=None, gt=0, le=1000, alias="areaAcres")
    irrigation: str | None = None
    organic: bool = False


class CropRecommendation(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    emoji: str
    seasons: list[Season]
    score: int = Field(ge=0, le=100)
    water_need: Literal["Low", "Medium", "High"] = Field(alias="waterNeed")
    water_mm: float = Field(alias="waterMm")
    duration_days: int = Field(alias="durationDays")
    yield_qtl_acre: float = Field(alias="yieldQtlAcre")
    price_per_qtl: float = Field(alias="pricePerQtl")
    cost_per_acre: float = Field(alias="costPerAcre")
    soils: list[Soil]
    kc: float
    note: str


class CostBreakdown(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    seeds: float = Field(ge=0, le=10_000_000)
    fertiliser: float = Field(ge=0, le=10_000_000)
    labour: float = Field(ge=0, le=10_000_000)
    water: float = Field(ge=0, le=10_000_000)
    other: float = Field(ge=0, le=10_000_000)


class WaterCalculationRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    crop_id: str = Field(min_length=1, max_length=40)
    area_acres: float = Field(gt=0, le=1000, alias="areaAcres")
    reference_et0_mm_day: float = Field(gt=0, le=20, alias="referenceEt0MmDay")
    irrigation_method: IrrigationMethod = Field(alias="irrigationMethod")
    rainfall_mm_week: float = Field(default=0, ge=0, le=1000, alias="rainfallMmWeek")
    soil: Soil = "Loamy"

    @field_validator("crop_id")
    @classmethod
    def crop_must_exist(cls, value: str) -> str:
        from app.data.crops import CROPS_BY_ID

        if value not in CROPS_BY_ID:
            raise ValueError("crop_id must match a crop in the demo catalog")
        return value


class WaterMethodEstimate(BaseModel):
    method: IrrigationMethod
    efficiency: float
    water_kl_week: float


class WaterCalculationResponse(BaseModel):
    crop_id: str
    crop_name: str
    area_acres: float
    crop_water_need_mm_week: float
    effective_rainfall_mm_week: float
    net_irrigation_need_mm_week: float
    irrigation_efficiency: float
    water_kl_week: float
    sessions_per_week: int
    water_kl_per_session: float
    method_comparison: list[WaterMethodEstimate]
    assumptions: list[str]


class ProfitEstimateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    crop_name: str = Field(min_length=1, max_length=100, alias="cropName")
    area_acres: float = Field(gt=0, le=1000, alias="areaAcres")
    yield_qtl_per_acre: float = Field(ge=0, le=1_000_000, alias="yieldQtlPerAcre")
    selling_price_inr_per_qtl: float = Field(ge=0, le=100_000_000, alias="sellingPriceInrPerQtl")
    costs_per_acre: CostBreakdown = Field(alias="costsPerAcre")

    @field_validator("crop_name")
    @classmethod
    def crop_name_is_trimmed(cls, value: str) -> str:
        return value.strip()


class ProfitEstimateResponse(BaseModel):
    crop_name: str
    area_acres: float
    total_cost_per_acre_inr: float
    total_cost_inr: float
    total_yield_qtl: float
    estimated_revenue_inr: float
    estimated_profit_inr: float
    return_on_cost_percent: float | None
    break_even_price_inr_per_qtl: float | None
    assumptions: list[str]


class FarmContext(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    soil: Soil | None = None
    area_acres: float | None = Field(default=None, gt=0, le=1000, alias="areaAcres")
    location: str | None = Field(default=None, max_length=160)
    crop: str | None = Field(default=None, max_length=80)


class AssistantChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=500)
    farm_context: FarmContext | None = None

    @field_validator("message")
    @classmethod
    def message_is_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("message must not be blank")
        return value


class AssistantSource(BaseModel):
    id: str
    title: str
    organization: str
    url: str
    page: int | None = Field(default=None, ge=1)


class AssistantChatResponse(BaseModel):
    reply: str
    sources: list[AssistantSource] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: Literal["ok"]
