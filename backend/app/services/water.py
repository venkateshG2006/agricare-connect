from app.data.crops import CROPS_BY_ID
from app.schemas import IrrigationMethod, Soil, WaterCalculationRequest, WaterCalculationResponse, WaterMethodEstimate

IRRIGATION_EFFICIENCY: dict[IrrigationMethod, float] = {
    "Flood": 0.50,
    "Sprinkler": 0.75,
    "Drip": 0.90,
}
SESSIONS_PER_WEEK: dict[Soil, int] = {
    "Sandy": 4,
    "Red": 3,
    "Loamy": 3,
    "Black": 2,
    "Clay": 2,
}
KILOLITRES_PER_MM_ACRE = 4.04686
EFFECTIVE_RAINFALL_FRACTION = 0.80


def calculate_water(request: WaterCalculationRequest) -> WaterCalculationResponse:
    crop = CROPS_BY_ID[request.crop_id]
    crop_need = request.reference_et0_mm_day * crop.kc * 7
    effective_rainfall = request.rainfall_mm_week * EFFECTIVE_RAINFALL_FRACTION
    net_need = max(0.0, crop_need - effective_rainfall)

    def water_for(method: IrrigationMethod) -> float:
        gross_depth_mm = net_need / IRRIGATION_EFFICIENCY[method]
        return gross_depth_mm * request.area_acres * KILOLITRES_PER_MM_ACRE

    selected_water = water_for(request.irrigation_method)
    sessions = SESSIONS_PER_WEEK[request.soil]

    return WaterCalculationResponse(
        crop_id=crop.id,
        crop_name=crop.name,
        area_acres=request.area_acres,
        crop_water_need_mm_week=round(crop_need, 2),
        effective_rainfall_mm_week=round(effective_rainfall, 2),
        net_irrigation_need_mm_week=round(net_need, 2),
        irrigation_efficiency=IRRIGATION_EFFICIENCY[request.irrigation_method],
        water_kl_week=round(selected_water, 2),
        sessions_per_week=sessions,
        water_kl_per_session=round(selected_water / sessions, 2),
        method_comparison=[
            WaterMethodEstimate(
                method=method,
                efficiency=efficiency,
                water_kl_week=round(water_for(method), 2),
            )
            for method, efficiency in IRRIGATION_EFFICIENCY.items()
        ],
        assumptions=[
            "Weekly crop water need = reference ET0 (mm/day) × demo crop coefficient (Kc) × 7 days.",
            "Effective rainfall is assumed to be 80% of the rainfall entered; no weather service is queried.",
            "Gross irrigation = net irrigation need ÷ assumed method efficiency; 1 mm over 1 acre = 4.04686 kL.",
            "Irrigation efficiencies and soil-based session counts are illustrative planning assumptions, not local measurements.",
            "Crop Kc values are illustrative demo data and should be replaced with locally validated values.",
        ],
    )
