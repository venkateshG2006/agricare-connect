// ⚠️ DEMONSTRATION DATA — illustrative only, not real agronomic, weather or market data.
// Replace by wiring the endpoints in lib/api.ts to the FastAPI backend.

export type Crop = {
  id: string; name: string; emoji: string; seasons: ("Kharif" | "Rabi" | "Zaid")[];
  score: number; waterNeed: "Low" | "Medium" | "High"; waterMm: number; durationDays: number;
  yieldQtlAcre: number; pricePerQtl: number; costPerAcre: number; soils: string[]; kc: number; note: string;
};

export const CROPS: Crop[] = [
  { id: "ragi", name: "Finger Millet (Ragi)", emoji: "🌾", seasons: ["Kharif"], score: 93, waterNeed: "Low", waterMm: 350, durationDays: 115, yieldQtlAcre: 9, pricePerQtl: 4290, costPerAcre: 21000, soils: ["Red", "Loamy"], kc: 0.85, note: "Drought-tolerant, strong demand under millet promotion." },
  { id: "tomato", name: "Tomato", emoji: "🍅", seasons: ["Rabi", "Zaid"], score: 84, waterNeed: "Medium", waterMm: 550, durationDays: 120, yieldQtlAcre: 90, pricePerQtl: 1800, costPerAcre: 82000, soils: ["Red", "Loamy", "Sandy"], kc: 1.1, note: "High returns but volatile prices; stagger planting." },
  { id: "maize", name: "Maize", emoji: "🌽", seasons: ["Kharif", "Rabi"], score: 88, waterNeed: "Medium", waterMm: 500, durationDays: 105, yieldQtlAcre: 28, pricePerQtl: 2225, costPerAcre: 32000, soils: ["Loamy", "Red", "Black"], kc: 1.15, note: "Reliable returns with good feed-industry demand." },
  { id: "chickpea", name: "Chickpea (Chana)", emoji: "🫘", seasons: ["Rabi"], score: 81, waterNeed: "Low", waterMm: 300, durationDays: 100, yieldQtlAcre: 7, pricePerQtl: 5440, costPerAcre: 18000, soils: ["Black", "Loamy"], kc: 1.0, note: "Fixes nitrogen and improves following-crop yield." },
  { id: "paddy", name: "Paddy (Rice)", emoji: "🌱", seasons: ["Kharif"], score: 64, waterNeed: "High", waterMm: 1200, durationDays: 130, yieldQtlAcre: 22, pricePerQtl: 2300, costPerAcre: 38000, soils: ["Black", "Clay"], kc: 1.2, note: "Water-intensive; consider direct-seeded rice (DSR)." },
  { id: "groundnut", name: "Groundnut", emoji: "🥜", seasons: ["Kharif", "Zaid"], score: 79, waterNeed: "Medium", waterMm: 450, durationDays: 110, yieldQtlAcre: 10, pricePerQtl: 6783, costPerAcre: 30000, soils: ["Sandy", "Red"], kc: 1.05, note: "Suits light soils; rotate to break pest cycles." },
  { id: "sunflower", name: "Sunflower", emoji: "🌻", seasons: ["Rabi", "Zaid"], score: 72, waterNeed: "Medium", waterMm: 480, durationDays: 95, yieldQtlAcre: 8, pricePerQtl: 7280, costPerAcre: 24000, soils: ["Black", "Red", "Loamy"], kc: 1.0, note: "Short duration; good for mixed-cropping systems." },
  { id: "banana", name: "Banana", emoji: "🍌", seasons: ["Kharif", "Rabi", "Zaid"], score: 58, waterNeed: "High", waterMm: 1800, durationDays: 300, yieldQtlAcre: 120, pricePerQtl: 1600, costPerAcre: 110000, soils: ["Loamy", "Clay"], kc: 1.1, note: "Needs reliable irrigation and higher upfront capital." },
];

export const SOILS = ["Red", "Black", "Loamy", "Sandy", "Clay"];

export const DEFAULT_PROFILE = {
  name: "Ramesh Gowda", phone: "+91 98450 00000", language: "Kannada", village: "Hosahalli", district: "Tumakuru", state: "Karnataka",
  farmName: "Gowda Family Farm", areaAcres: "6.5", soil: "Red", irrigation: "Borewell", waterSource: "Seasonal", experienceYears: "18", organic: false,
};

export const SEASON_TREND: Record<string, { month: string; income: number; cost: number }[]> = {
  Kharif: [{ month: "Jun", income: 0, cost: 42 }, { month: "Jul", income: 0, cost: 38 }, { month: "Aug", income: 12, cost: 22 }, { month: "Sep", income: 35, cost: 18 }, { month: "Oct", income: 118, cost: 20 }, { month: "Nov", income: 96, cost: 12 }],
  Rabi: [{ month: "Dec", income: 0, cost: 40 }, { month: "Jan", income: 8, cost: 31 }, { month: "Feb", income: 26, cost: 24 }, { month: "Mar", income: 104, cost: 18 }, { month: "Apr", income: 132, cost: 15 }, { month: "May", income: 40, cost: 9 }],
  Zaid: [{ month: "Mar", income: 0, cost: 24 }, { month: "Apr", income: 10, cost: 22 }, { month: "May", income: 44, cost: 16 }, { month: "Jun", income: 70, cost: 12 }],
};

export const WATER_WEEKLY = [
  { week: "W1", used: 42, saved: 6 }, { week: "W2", used: 38, saved: 9 }, { week: "W3", used: 35, saved: 12 }, { week: "W4", used: 31, saved: 15 },
  { week: "W5", used: 30, saved: 16 }, { week: "W6", used: 28, saved: 19 },
];

export const ALERTS = [
  { id: "a1", level: "warning", title: "Heavy rain expected Thursday", body: "Postpone fertiliser application and check field drainage." },
  { id: "a2", level: "info", title: "Ragi mandi price up 4.2%", body: "Tumakuru APMC modal price rose this week." },
  { id: "a3", level: "danger", title: "Leaf blight risk elevated", body: "Humid conditions favour fungal spread in tomato." },
];

export const TASKS = [
  { id: "t1", text: "Irrigate Plot A (drip, 45 min)", due: "Today" },
  { id: "t2", text: "Scout tomato rows for leaf spots", due: "Today" },
  { id: "t3", text: "Soil sample for lab testing", due: "Tomorrow" },
  { id: "t4", text: "Order neem-based bio-pesticide", due: "Fri" },
];

export const FORECAST = [
  { day: "Sat", icon: "sun", hi: 31, lo: 20, rain: 5, mm: 0 }, { day: "Sun", icon: "cloud", hi: 30, lo: 21, rain: 20, mm: 1 },
  { day: "Mon", icon: "rain", hi: 28, lo: 21, rain: 60, mm: 8 }, { day: "Tue", icon: "rain", hi: 27, lo: 20, rain: 75, mm: 16 },
  { day: "Wed", icon: "cloud", hi: 29, lo: 20, rain: 30, mm: 3 }, { day: "Thu", icon: "sun", hi: 31, lo: 19, rain: 10, mm: 0 },
  { day: "Fri", icon: "sun", hi: 32, lo: 20, rain: 5, mm: 0 },
];

export const MANDI = [
  { crop: "Tomato", market: "Kolar APMC", price: 1800, change: -6.2, trend: [2100, 2050, 1980, 1900, 1850, 1800] },
  { crop: "Maize", market: "Davangere APMC", price: 2225, change: 1.8, trend: [2150, 2160, 2180, 2190, 2210, 2225] },
  { crop: "Finger Millet (Ragi)", market: "Tumakuru APMC", price: 4290, change: 4.2, trend: [4000, 4050, 4100, 4150, 4220, 4290] },
  { crop: "Groundnut", market: "Chitradurga APMC", price: 6783, change: 0.6, trend: [6700, 6710, 6740, 6750, 6770, 6783] },
  { crop: "Chickpea (Chana)", market: "Gadag APMC", price: 5440, change: -1.1, trend: [5520, 5500, 5490, 5470, 5450, 5440] },
  { crop: "Sunflower", market: "Ballari APMC", price: 7280, change: 2.9, trend: [7000, 7050, 7120, 7180, 7230, 7280] },
  { crop: "Paddy (Rice)", market: "Mandya APMC", price: 2300, change: 0.0, trend: [2300, 2300, 2300, 2300, 2300, 2300] },
];

export type Product = { id: string; name: string; seller: string; category: "Seeds" | "Fertilisers" | "Bio-inputs" | "Equipment" | "Irrigation"; price: number; unit: string; rating: number; organic?: boolean; emoji: string };
export const PRODUCTS: Product[] = [
  { id: "p1", name: "Certified Ragi Seed (GPU-28)", seller: "Karnataka State Seeds", category: "Seeds", price: 120, unit: "per kg", rating: 4.6, emoji: "🌾" },
  { id: "p2", name: "Hybrid Maize Seed", seller: "GreenGrow Agro", category: "Seeds", price: 410, unit: "per kg", rating: 4.4, emoji: "🌽" },
  { id: "p3", name: "Vermicompost (Organic)", seller: "EarthCycle Farms", category: "Fertilisers", price: 380, unit: "per 50 kg", rating: 4.7, organic: true, emoji: "🪱" },
  { id: "p4", name: "NPK 19:19:19 Water-soluble", seller: "AgroNova", category: "Fertilisers", price: 165, unit: "per kg", rating: 4.3, emoji: "🧪" },
  { id: "p5", name: "Neem Oil Bio-pesticide", seller: "BioShield Labs", category: "Bio-inputs", price: 540, unit: "per litre", rating: 4.5, organic: true, emoji: "🌿" },
  { id: "p6", name: "Trichoderma Bio-fungicide", seller: "BioShield Labs", category: "Bio-inputs", price: 290, unit: "per kg", rating: 4.2, organic: true, emoji: "🍄" },
  { id: "p7", name: "Drip Irrigation Kit (1 acre)", seller: "AquaSmart", category: "Irrigation", price: 24500, unit: "per kit", rating: 4.5, emoji: "💧" },
  { id: "p8", name: "Soil Moisture Sensor", seller: "AquaSmart", category: "Irrigation", price: 1850, unit: "each", rating: 4.1, emoji: "📡" },
  { id: "p9", name: "Battery Knapsack Sprayer 16L", seller: "FarmTools India", category: "Equipment", price: 3200, unit: "each", rating: 4.4, emoji: "🧴" },
  { id: "p10", name: "Hand Weeder (Steel)", seller: "FarmTools India", category: "Equipment", price: 340, unit: "each", rating: 4.0, emoji: "🛠️" },
];

export const DISEASE_DEMO = {
  disease: "Early Blight (Alternaria solani)", crop: "Tomato", confidence: 0.87, severity: "Moderate",
  symptoms: ["Dark concentric rings on older leaves", "Yellowing around lesions"],
  treatment: ["Remove and destroy affected lower leaves", "Spray copper-based fungicide as per label dose", "Avoid overhead irrigation; improve air flow"],
  prevention: ["Rotate with non-solanaceous crops for 2–3 seasons", "Use mulch to limit soil splash"],
};

export const ASSISTANT_DEMO: { match: RegExp; reply: string }[] = [
  { match: /water|irrigat/i, reply: "For a 6.5-acre red-soil farm, drip irrigation typically cuts water use by 30–50% versus flood irrigation. Open the Irrigation Planner to estimate your weekly schedule." },
  { match: /crop|plant|grow|sow/i, reply: "Based on red soil and seasonal borewell water, low-to-medium water crops like ragi and maize score highest. See Crop Recommendations for the full ranking." },
  { match: /price|sell|market|mandi/i, reply: "Check Weather & Market for current mandi trends. Staggering harvest dates can reduce exposure to price dips." },
  { match: /disease|pest|leaf|spot/i, reply: "Upload a clear leaf photo in Disease Detection. Meanwhile, isolate affected plants and avoid overhead watering." },
];
