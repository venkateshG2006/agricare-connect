from app.data.crops import CROP_CATALOG, CropSpec
from app.schemas import CropRecommendation, Season, Soil, WaterAvailability

WATER_POINTS: dict[WaterAvailability, dict[str, int]] = {
    "Scarce": {"Low": 25, "Medium": 15, "High": 5},
    "Seasonal": {"Low": 20, "Medium": 15, "High": 10},
    "Year-round": {"Low": 15, "Medium": 20, "High": 25},
}


def _recommendation(crop: CropSpec, soil: Soil, season: Season | None, availability: WaterAvailability) -> CropRecommendation:
    soil_points = 50 if soil in crop.soils else 20
    season_points = 15 if season is None else (25 if season in crop.seasons else 0)
    water_points = WATER_POINTS[availability][crop.water_need]
    score = soil_points + season_points + water_points

    soil_explanation = f"Soil fit {soil_points}/50 ({'listed as suitable' if soil_points == 50 else 'not listed as suitable'} for {soil} soil)"
    season_explanation = f"season fit {season_points}/25 ({'season not specified' if season is None else ('matches ' + season if season in crop.seasons else 'not listed for ' + season)})"
    water_explanation = f"water fit {water_points}/25 ({crop.water_need.lower()} water need; {availability.lower()} availability)"
    note = (
        f"Illustrative demo recommendation. Heuristic score: {soil_explanation}; "
        f"{season_explanation}; {water_explanation}. Total {score}/100. "
        "Crop yield, price, cost, duration and water figures are sample values, not live or locally verified data."
    )

    return CropRecommendation(
        id=crop.id,
        name=crop.name,
        emoji=crop.emoji,
        seasons=list(crop.seasons),
        score=score,
        waterNeed=crop.water_need,
        waterMm=crop.water_mm,
        durationDays=crop.duration_days,
        yieldQtlAcre=crop.yield_qtl_acre,
        pricePerQtl=crop.price_per_qtl,
        costPerAcre=crop.cost_per_acre,
        soils=list(crop.soils),
        kc=crop.kc,
        note=note,
    )


def recommend_crops(soil: Soil, season: Season | None, availability: WaterAvailability) -> list[CropRecommendation]:
    ranked = [_recommendation(crop, soil, season, availability) for crop in CROP_CATALOG]
    return sorted(ranked, key=lambda crop: (-crop.score, crop.id))[:3]
