/**
 * API layer ready for a Python FastAPI backend.
 * - Set NEXT_PUBLIC_API_URL (e.g. http://localhost:8000) to call real endpoints.
 * - When unset, every call resolves with clearly-labelled DEMO data (source: "demo").
 * - When set but the request fails, the error is thrown so the UI shows its error state — we never silently fake data.
 *
 * Expected FastAPI routes (suggested):
 *   GET  /api/v1/crops/recommendations?soil=&season=
 *   GET  /api/v1/weather/forecast
 *   GET  /api/v1/market/prices
 *   POST /api/v1/assistant/chat        { message }            -> { reply }
 *   POST /api/v1/disease/detect        multipart: file        -> DiseaseResult
 */
import { ASSISTANT_DEMO, CROPS, DISEASE_DEMO, FORECAST, MANDI, type Crop } from "./demo-data";

export type Source = "api" | "demo";
export type Result<T> = { data: T; source: Source };
export type DiseaseResult = typeof DISEASE_DEMO;
export type IrrigationMethod = "Flood" | "Sprinkler" | "Drip";
export type AssistantSource = {
  id: string;
  title: string;
  organization: string;
  url: string;
  page: number | null;
};
export type AssistantChatResponse = {
  reply: string;
  sources?: AssistantSource[];
};

export type WaterCalculationRequest = {
  crop_id: string;
  areaAcres: number;
  referenceEt0MmDay: number;
  irrigationMethod: IrrigationMethod;
  rainfallMmWeek: number;
  soil: string;
};

export type WaterMethodEstimate = {
  method: IrrigationMethod;
  efficiency: number;
  water_kl_week: number;
};

export type WaterCalculation = {
  crop_id: string;
  crop_name: string;
  area_acres: number;
  crop_water_need_mm_week: number;
  effective_rainfall_mm_week: number;
  net_irrigation_need_mm_week: number;
  irrigation_efficiency: number;
  water_kl_week: number;
  sessions_per_week: number;
  water_kl_per_session: number;
  method_comparison: WaterMethodEstimate[];
  assumptions: string[];
};

export type ProfitEstimateRequest = {
  cropName: string;
  areaAcres: number;
  yieldQtlPerAcre: number;
  sellingPriceInrPerQtl: number;
  costsPerAcre: {
    seeds: number;
    fertiliser: number;
    labour: number;
    water: number;
    other: number;
  };
};

export type ProfitEstimate = {
  crop_name: string;
  area_acres: number;
  total_cost_per_acre_inr: number;
  total_cost_inr: number;
  total_yield_qtl: number;
  estimated_revenue_inr: number;
  estimated_profit_inr: number;
  return_on_cost_percent: number | null;
  break_even_price_inr_per_qtl: number | null;
  assumptions: string[];
};

const BASE = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
export const isBackendConnected = Boolean(BASE);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const detail = body && typeof body === "object" && "detail" in body ? body.detail : null;
    if (Array.isArray(detail)) {
      const messages = detail.map((item) => {
        if (!item || typeof item !== "object") return "";
        const field = "loc" in item && Array.isArray(item.loc) ? item.loc.slice(1).join(".") : "";
        const message = "msg" in item && typeof item.msg === "string" ? item.msg : "";
        return [field, message].filter(Boolean).join(": ");
      }).filter(Boolean);
      if (messages.length) throw new Error(messages.join("; "));
    }
    if (typeof detail === "string") throw new Error(detail);
    throw new Error(`Request failed (${res.status}) for ${path}`);
  }
  return res.json() as Promise<T>;
}

async function backendRequest<T>(path: string, body: unknown): Promise<T> {
  if (!BASE) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured. Set it in .env.local and restart Next.js.");
  }
  try {
    return await request<T>(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Unable to reach the AgriCare backend. Check the API URL and that FastAPI is running.");
    }
    throw error;
  }
}

async function call<T>(path: string, demo: () => T, init?: RequestInit, demoDelay = 450): Promise<Result<T>> {
  if (!BASE) { await wait(demoDelay); return { data: demo(), source: "demo" }; }
  return { data: await request<T>(path, init), source: "api" };
}

export const calculateWater = (input: WaterCalculationRequest) =>
  backendRequest<WaterCalculation>("/api/water/calculate", input);

export const estimateProfit = (input: ProfitEstimateRequest) =>
  backendRequest<ProfitEstimate>("/api/profit/estimate", input);

export const getCrops = (soil?: string) => call<Crop[]>(`/api/v1/crops/recommendations?soil=${soil ?? ""}`, () => CROPS);
export const getForecast = () => call(`/api/v1/weather/forecast`, () => FORECAST);
export const getMandiPrices = () => call(`/api/v1/market/prices`, () => MANDI);

export const sendChat = (message: string) =>
  call<AssistantChatResponse>(
    `/api/v1/assistant/chat`,
    () => ({ reply: ASSISTANT_DEMO.find((d) => d.match.test(message))?.reply ?? "I can help with crops, irrigation, disease and market questions. Try asking about one of those." }),
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) },
    900,
  ).catch((error: unknown) => {
    if (error instanceof TypeError) {
      throw new Error("Unable to reach the AgriCare backend. Check that FastAPI is running, then try again.");
    }
    throw error;
  });

export const detectDisease = (file: File) => {
  const form = new FormData(); form.append("file", file);
  return call<DiseaseResult>(`/api/v1/disease/detect`, () => DISEASE_DEMO, { method: "POST", body: form }, 1600);
};
