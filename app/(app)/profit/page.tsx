"use client";
import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { BookmarkPlus, Check, IndianRupee, Percent, Scale, TrendingUp } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, Notice, PageHeader, Select, StatCard } from "@/components/ui";
import { CROPS } from "@/lib/demo-data";
import { useApp } from "@/components/providers";
import { estimateProfit, type ProfitEstimate } from "@/lib/api";
import { inr } from "@/lib/utils";

const COLORS = ["#2b6342", "#5a9a6f", "#e6b34a", "#b08968", "#c4623f"];
type Costs = { seeds: number; fertiliser: number; labour: number; water: number; other: number };

export default function ProfitPage() {
  const { profile, addPlan } = useApp();
  const [cropId, setCropId] = useState("maize");
  const seed = (id: string) => { const c = CROPS.find((x) => x.id === id)!; const t = c.costPerAcre; return { costs: { seeds: Math.round(t * 0.12), fertiliser: Math.round(t * 0.26), labour: Math.round(t * 0.38), water: Math.round(t * 0.1), other: Math.round(t * 0.14) } as Costs, yieldQ: c.yieldQtlAcre, price: c.pricePerQtl }; };
  const init = seed("maize");
  const [costs, setCosts] = useState<Costs>(init.costs);
  const [yieldQ, setYieldQ] = useState(init.yieldQ);
  const [price, setPrice] = useState(init.price);
  const [acres, setAcres] = useState(Number(profile.areaAcres) || 1);
  const [saved, setSaved] = useState(false);
  const [estimate, setEstimate] = useState<ProfitEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearEstimate = () => { setEstimate(null); setError(null); setSaved(false); };
  const pick = (id: string) => { const s = seed(id); clearEstimate(); setCropId(id); setCosts(s.costs); setYieldQ(s.yieldQ); setPrice(s.price); };
  const crop = CROPS.find((c) => c.id === cropId)!;
  const num = (v: string) => Math.max(0, Number(v) || 0);
  const pie = (Object.keys(costs) as (keyof Costs)[]).map((k) => ({ name: k[0].toUpperCase() + k.slice(1), value: costs[k] }));

  const calculate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    if (!Number.isFinite(acres) || acres <= 0 || acres > 1000) {
      setEstimate(null);
      setError("Enter an area greater than 0 and no more than 1000 acres.");
      return;
    }

    setLoading(true);
    setError(null);
    setEstimate(null);
    setSaved(false);
    try {
      const response = await estimateProfit({
        cropName: crop.name,
        areaAcres: acres,
        yieldQtlPerAcre: yieldQ,
        sellingPriceInrPerQtl: price,
        costsPerAcre: costs,
      });
      setEstimate(response);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unexpected profit-estimation error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeader demo title="Profit & Cultivation Cost Calculator" description="Edit the illustrative per-acre assumptions, then ask the backend to estimate costs, revenue, and profit." />
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader title="Assumptions" />
          <form className="space-y-4" onSubmit={calculate}>
            <Field label="Crop (loads demo defaults)"><Select value={cropId} disabled={loading} onChange={(e) => pick(e.target.value)}>{CROPS.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</Select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Area (acres)"><Input type="number" min={0} max={1000} step="0.1" value={acres} disabled={loading} onChange={(e) => { setAcres(num(e.target.value)); clearEstimate(); }} /></Field>
              <Field label="Yield (qtl/acre)"><Input type="number" min={0} max={1000000} value={yieldQ} disabled={loading} onChange={(e) => { setYieldQ(num(e.target.value)); clearEstimate(); }} /></Field>
              <div className="col-span-2"><Field label="Selling price (₹/quintal)"><Input type="number" min={0} max={100000000} value={price} disabled={loading} onChange={(e) => { setPrice(num(e.target.value)); clearEstimate(); }} /></Field></div>
            </div>
            <p className="label !mb-0 pt-2">Cost per acre (₹)</p>
            <div className="grid grid-cols-2 gap-3">
              {(Object.keys(costs) as (keyof Costs)[]).map((k) => <Field key={k} label={k}><Input type="number" min={0} max={10000000} value={costs[k]} disabled={loading} onChange={(e) => { setCosts({ ...costs, [k]: num(e.target.value) }); clearEstimate(); }} /></Field>)}
            </div>
            <Button type="submit" icon={TrendingUp} loading={loading} disabled={loading}>Estimate profit</Button>
          </form>
        </Card>
        <div className="space-y-4 lg:col-span-3">
          {error && <Notice tone="error">{error}</Notice>}
          {estimate && <Notice tone="success">Profit estimate received from the FastAPI backend for {estimate.area_acres} acres.</Notice>}
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard icon={IndianRupee} label="Net profit" value={estimate ? inr(estimate.estimated_profit_inr) : "—"} hint={estimate ? estimate.crop_name : "Submit assumptions to calculate"} tone={estimate && estimate.estimated_profit_inr < 0 ? "clay" : "green"} />
            <StatCard icon={IndianRupee} label="Estimated revenue" value={estimate ? inr(estimate.estimated_revenue_inr) : "—"} hint={estimate ? `${estimate.total_yield_qtl} qtl total yield` : "Backend result"} tone="sun" />
            <StatCard icon={TrendingUp} label="Total cultivation cost" value={estimate ? inr(estimate.total_cost_inr) : "—"} hint={estimate ? `${inr(estimate.total_cost_per_acre_inr)} per acre` : "Backend result"} tone="earth" />
            <StatCard icon={Percent} label="Return on cost" value={estimate?.return_on_cost_percent == null ? "—" : `${estimate.return_on_cost_percent.toFixed(0)}%`} hint={estimate ? "Net profit ÷ total cultivation cost" : "Backend result"} tone="sun" />
            <StatCard icon={Scale} label="Break-even price" value={estimate?.break_even_price_inr_per_qtl == null ? "—" : `${inr(estimate.break_even_price_inr_per_qtl)}/qtl`} hint="Backend result" />
          </div>
          <Card>
            <CardHeader title="Cost inputs per acre" subtitle="Illustrative values supplied to the backend (₹/acre)" />
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-48 w-48"><ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={2}>{pie.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</Pie><Tooltip formatter={(v: number) => inr(v)} /></PieChart></ResponsiveContainer></div>
              <ul className="flex-1 space-y-1.5 text-sm">{pie.map((p, i) => <li key={p.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i] }} />{p.name}<span className="ml-auto font-medium">{inr(p.value)}</span></li>)}</ul>
            </div>
          </Card>
          {estimate && estimate.estimated_profit_inr < 0 && <Notice tone="warn">At these assumptions this crop loses money. Review the supplied yield, price, and costs.</Notice>}
          {estimate && <details className="rounded-xl border border-cream-200 bg-white px-4 py-3 text-xs text-forest-900/55"><summary className="cursor-pointer font-medium">Calculation assumptions</summary><ul className="mt-2 list-disc space-y-1 pl-5">{estimate.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul></details>}
          <Button icon={saved ? Check : BookmarkPlus} disabled={saved || !estimate || loading} onClick={() => { if (!estimate) return; addPlan({ title: `${estimate.crop_name} profit model`, kind: "Profit", summary: `${estimate.area_acres} acres at ${yieldQ} qtl/acre, ₹${price}/qtl.`, metrics: [{ label: "Net profit", value: inr(estimate.estimated_profit_inr) }, { label: "Revenue", value: inr(estimate.estimated_revenue_inr) }, { label: "Cost", value: inr(estimate.total_cost_inr) }] }); setSaved(true); }}>{saved ? "Saved to plans" : "Save this plan"}</Button>
        </div>
      </div>
    </>
  );
}
