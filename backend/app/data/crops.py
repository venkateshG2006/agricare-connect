from dataclasses import dataclass


@dataclass(frozen=True)
class CropSpec:
    id: str
    name: str
    emoji: str
    seasons: tuple[str, ...]
    water_need: str
    water_mm: float
    duration_days: int
    yield_qtl_acre: float
    price_per_qtl: float
    cost_per_acre: float
    soils: tuple[str, ...]
    kc: float


# Prices, yields, costs, water totals, durations, and Kc values are illustrative
# demo inputs aligned with the existing frontend's demo catalog.
CROP_CATALOG: tuple[CropSpec, ...] = (
    CropSpec("ragi", "Finger Millet (Ragi)", "🌾", ("Kharif",), "Low", 350, 115, 9, 4290, 21000, ("Red", "Loamy"), 0.85),
    CropSpec("tomato", "Tomato", "🍅", ("Rabi", "Zaid"), "Medium", 550, 120, 90, 1800, 82000, ("Red", "Loamy", "Sandy"), 1.1),
    CropSpec("maize", "Maize", "🌽", ("Kharif", "Rabi"), "Medium", 500, 105, 28, 2225, 32000, ("Loamy", "Red", "Black"), 1.15),
    CropSpec("chickpea", "Chickpea (Chana)", "🫘", ("Rabi",), "Low", 300, 100, 7, 5440, 18000, ("Black", "Loamy"), 1.0),
    CropSpec("paddy", "Paddy (Rice)", "🌱", ("Kharif",), "High", 1200, 130, 22, 2300, 38000, ("Black", "Clay"), 1.2),
    CropSpec("groundnut", "Groundnut", "🥜", ("Kharif", "Zaid"), "Medium", 450, 110, 10, 6783, 30000, ("Sandy", "Red"), 1.05),
    CropSpec("sunflower", "Sunflower", "🌻", ("Rabi", "Zaid"), "Medium", 480, 95, 8, 7280, 24000, ("Black", "Red", "Loamy"), 1.0),
    CropSpec("banana", "Banana", "🍌", ("Kharif", "Rabi", "Zaid"), "High", 1800, 300, 120, 1600, 110000, ("Loamy", "Clay"), 1.1),
)

CROPS_BY_ID = {crop.id: crop for crop in CROP_CATALOG}
