"use client";
import { useState, type FormEvent } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BookmarkPlus, Check, CloudRain, Droplets, Leaf } from "lucide-react";
import { Badge, Button, Card, CardHeader, DemoBadge, Field, Input, Notice, PageHeader, Select, StatCard } from "@/components/ui";
import { CROPS } from "@/lib/demo-data";
import { useApp } from "@/components/providers";
import { calculateWater, type IrrigationMethod, type WaterCalculation } from "@/lib/api";

const METHODS: IrrigationMethod[] = ["Flood", "Sprinkler", "Drip"];

export default function IrrigationPage() {
  const { profile, addPlan, plans } = useApp();
  const [cropId, setCropId] = useState("ragi");
  const [area, setArea] = useState(profile.areaAcres);
  const [et0, setEt0] = useState(4.5);
  const [method, setMethod] = useState<IrrigationMethod>("Drip");
  const [saved, setSaved] = useState(false);
  const [result, setResult] = useState<WaterCalculation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const crop = CROPS.find((c) => c.id === cropId)!;
  const acres = Number(area);
  const areaError = !Number.isFinite(acres) || acres <= 0 || acres > 1000
    ? "Enter an area greater than 0 and no more than 1000 acres."
    : null;
  const isSaved = saved || plans.some((p) => p.title === `Irrigation: ${crop.name} (${method})`);

  const clearResult = () => {
    setResult(null);
    setError(null);
    setSaved(false);
  };

  const calculate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    if (areaError) {
      setError(areaError);
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setSaved(false);
    try {
      const response = await calculateWater({
        crop_id: cropId,
        areaAcres: acres,
        referenceEt0MmDay: et0,
        irrigationMethod: method,
        rainfallMmWeek: 0,
        soil: profile.soil,
      });
      setResult(response);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unexpected water-calculation error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeader title="Water Optimisation & Irrigation Planner" description="Calculate weekly water requirements using your inputs and the backend's illustrative crop assumptions. No live weather data is used; rainfall is set to 0 mm." demo />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Inputs" />
          <form className="space-y-4" onSubmit={calculate}>
            <Field label="Crop"><Select value={cropId} disabled={loading} onChange={(e) => { setCropId(e.target.value); clearResult(); }}>{CROPS.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</Select></Field>
            <Field label="Area (acres)"><Input type="number" min={0.1} max={1000} step="0.1" value={area} disabled={loading} aria-invalid={!!areaError} onChange={(e) => { setArea(e.target.value); clearResult(); }} />{areaError && <span className="mt-1 block text-xs text-clay-600">{areaError}</span>}</Field>
            <Field label={`Reference ET₀: ${et0.toFixed(1)} mm/day`} hint="Typical range 3–7 mm/day; use your local value when available."><input type="range" min={2} max={8} step={0.1} value={et0} disabled={loading} onChange={(e) => { setEt0(Number(e.target.value)); clearResult(); }} className="w-full accent-forest-700" /></Field>
            <Field label="Irrigation method"><div className="grid grid-cols-3 gap-1.5">{METHODS.map((m) => <button key={m} type="button" disabled={loading} onClick={() => { setMethod(m); clearResult(); }} className={`rounded-lg border px-2 py-2 text-sm font-medium transition disabled:opacity-50 ${method === m ? "border-forest-600 bg-forest-50 text-forest-800" : "border-cream-300 hover:bg-cream-100"}`}>{m}</button>)}</div></Field>
            <p className="text-xs text-forest-900/55">Soil: <b>{profile.soil}</b> (from your profile).</p>
            <Button type="submit" icon={Droplets} loading={loading} disabled={loading}>Calculate water</Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {error && <Notice tone="error">{error}</Notice>}
          {result && <Notice tone="success">Water estimate received from the FastAPI backend for {result.area_acres} acres.</Notice>}
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard icon={Droplets} label="Water this week" value={result ? `${result.water_kl_week} kL` : "—"} hint={result ? `${result.water_kl_per_session} kL × ${result.sessions_per_week} sessions` : "Submit inputs to calculate"} />
            <StatCard icon={Leaf} label="Net irrigation need" value={result ? `${result.net_irrigation_need_mm_week} mm` : "—"} hint={result ? `${result.crop_water_need_mm_week} mm crop water need` : "Backend result"} tone="sun" />
            <StatCard icon={CloudRain} label="Effective rainfall" value={result ? `${result.effective_rainfall_mm_week} mm` : "—"} hint="No live weather data; input is 0 mm" tone="earth" />
          </div>
          <Card>
            <CardHeader title="Water by irrigation method" subtitle="Backend comparison · kL per week" action={<DemoBadge label="Backend estimate" />} />
            <div className="h-56">
              {result ? <ResponsiveContainer><BarChart data={result.method_comparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3ecd9" vertical={false} /><XAxis dataKey="method" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
                <Tooltip contentStyle={{ borderRadius: 12 }} formatter={(v: number) => [`${v} kL`, "Water per week"]} />
                <Bar dataKey="water_kl_week" name="Water" radius={[6, 6, 0, 0]}>{result.method_comparison.map((entry) => <Cell key={entry.method} fill={entry.method === method ? "#2b6342" : "#b9d6c0"} />)}</Bar>
              </BarChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-sm text-forest-900/50">Calculate water to view backend results.</div>}
            </div>
            {result && <details className="mt-2 text-xs text-forest-900/55"><summary className="cursor-pointer">Calculation assumptions</summary><ul className="mt-2 list-disc space-y-1 pl-5">{result.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul></details>}
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader title="Method comparison" subtitle="Same crop, area, and backend calculation" action={<Button variant={isSaved ? "secondary" : "primary"} disabled={isSaved || !result || loading} icon={isSaved ? Check : BookmarkPlus}
          onClick={() => { if (!result) return; addPlan({ title: `Irrigation: ${crop.name} (${method})`, kind: "Crop", summary: `${result.area_acres} acres, ${method.toLowerCase()} irrigation, ${result.sessions_per_week} sessions/week.`, metrics: [{ label: "Weekly water", value: `${result.water_kl_week} kL` }, { label: "Net need", value: `${result.net_irrigation_need_mm_week} mm` }] }); setSaved(true); }}>{isSaved ? "Saved" : "Save plan"}</Button>} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-cream-200 text-xs uppercase tracking-wide text-forest-900/55"><th className="py-2 pr-4">Method</th><th className="pr-4">Efficiency</th><th>Weekly water (kL)</th></tr></thead>
            <tbody>{(result?.method_comparison ?? []).map((entry) => <tr key={entry.method} className={`border-b border-cream-200 last:border-0 ${entry.method === method ? "bg-forest-50/60" : ""}`}><td className="py-3 pr-4 font-medium">{entry.method} {entry.method === method && <Badge>Selected</Badge>}</td><td className="pr-4">{Math.round(entry.efficiency * 100)}%</td><td>{entry.water_kl_week}</td></tr>)}
              {!result && <tr><td colSpan={3} className="py-3 text-center text-sm text-forest-900/50">Submit inputs to see method comparison.</td></tr>}</tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-forest-900/55">Estimates use illustrative crop coefficients and method efficiencies; validate with local agronomy advice.</p>
      </Card>
    </>
  );
}
