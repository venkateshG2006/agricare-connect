"use client";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BookmarkPlus, Check, Clock, Droplets, Sprout } from "lucide-react";
import { Badge, Button, Card, CardSkeleton, EmptyState, ErrorState, PageHeader, ScoreRing, Select, Tabs, Field } from "@/components/ui";
import { useAsync } from "@/lib/hooks";
import { getCrops } from "@/lib/api";
import { useApp } from "@/components/providers";
import { inr } from "@/lib/utils";

const VIEWS = ["Cards", "Compare"] as const;

export default function CropsPage() {
  const { profile, addPlan, plans } = useApp();
  const { data, loading, error, reload, source } = useAsync(() => getCrops(profile.soil), [profile.soil]);
  const [season, setSeason] = useState("All");
  const [water, setWater] = useState("Any");
  const [sort, setSort] = useState("score");
  const [view, setView] = useState<(typeof VIEWS)[number]>("Cards");

  const list = useMemo(() => {
    let l = (data ?? []).filter((c) => (season === "All" || c.seasons.includes(season as never)) && (water === "Any" || c.waterNeed === water));
    l = [...l].sort((a, b) => sort === "score" ? b.score - a.score : sort === "profit" ? (b.yieldQtlAcre * b.pricePerQtl - b.costPerAcre) - (a.yieldQtlAcre * a.pricePerQtl - a.costPerAcre) : a.waterMm - b.waterMm);
    return l;
  }, [data, season, water, sort]);

  return (
    <>
      <PageHeader demo={source === "demo"} title="Smart Crop Recommendations" description={`Suitability scores for ${profile.soil.toLowerCase()} soil with ${profile.waterSource.toLowerCase()} ${profile.irrigation.toLowerCase()} water. Change soil in your Farm Profile.`} />
      <Card className="mb-4 flex flex-wrap items-end gap-4">
        <div className="w-36"><Field label="Season"><Select value={season} onChange={(e) => setSeason(e.target.value)}>{["All", "Kharif", "Rabi", "Zaid"].map((s) => <option key={s}>{s}</option>)}</Select></Field></div>
        <div className="w-36"><Field label="Water need"><Select value={water} onChange={(e) => setWater(e.target.value)}>{["Any", "Low", "Medium", "High"].map((s) => <option key={s}>{s}</option>)}</Select></Field></div>
        <div className="w-44"><Field label="Sort by"><Select value={sort} onChange={(e) => setSort(e.target.value)}><option value="score">Suitability</option><option value="profit">Est. profit / acre</option><option value="water">Lowest water use</option></Select></Field></div>
        <div className="ml-auto"><Tabs label="View" tabs={VIEWS} value={view} onChange={setView} /></div>
      </Card>

      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <CardSkeleton key={i} rows={4} />)}</div> :
        !list.length ? <EmptyState icon={Sprout} title="No crops match these filters" body="Try a different season or relax the water-need filter." action={<Button variant="secondary" onClick={() => { setSeason("All"); setWater("Any"); }}>Clear filters</Button>} /> :
        view === "Compare" ? (
          <Card>
            <h3 className="mb-4 font-semibold">Suitability score by crop</h3>
            <div style={{ height: Math.max(240, list.length * 44) }}>
              <ResponsiveContainer><BarChart data={list} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3ecd9" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} /><YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ borderRadius: 12 }} />
                <Bar dataKey="score" name="Score" radius={[0, 6, 6, 0]}>{list.map((c) => <Cell key={c.id} fill={c.score >= 85 ? "#2b6342" : c.score >= 70 ? "#e6b34a" : "#c4623f"} />)}</Bar>
              </BarChart></ResponsiveContainer>
            </div>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((c) => {
              const profit = c.yieldQtlAcre * c.pricePerQtl - c.costPerAcre;
              const saved = plans.some((p) => p.title === `${c.name} plan`);
              return (
                <Card key={c.id} className="flex flex-col">
                  <div className="flex items-start gap-4">
                    <ScoreRing score={c.score} />
                    <div className="min-w-0"><h3 className="font-semibold">{c.emoji} {c.name}</h3><div className="mt-1 flex flex-wrap gap-1.5">{c.seasons.map((s) => <Badge key={s} tone="earth">{s}</Badge>)}</div></div>
                  </div>
                  <p className="mt-3 flex-1 text-sm text-forest-900/65">{c.note}</p>
                  <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-cream-100 p-3 text-center text-xs">
                    <div><Droplets className="mx-auto mb-1 h-4 w-4 text-forest-600" /><dt className="text-forest-900/55">Water</dt><dd className="font-semibold">{c.waterMm} mm</dd></div>
                    <div><Clock className="mx-auto mb-1 h-4 w-4 text-forest-600" /><dt className="text-forest-900/55">Duration</dt><dd className="font-semibold">{c.durationDays} d</dd></div>
                    <div><Sprout className="mx-auto mb-1 h-4 w-4 text-forest-600" /><dt className="text-forest-900/55">Profit/acre</dt><dd className="font-semibold">{inr(profit)}</dd></div>
                  </dl>
                  <div className="mt-4 flex gap-2">
                    <Button className="flex-1" variant={saved ? "secondary" : "primary"} disabled={saved} icon={saved ? Check : BookmarkPlus}
                      onClick={() => addPlan({ title: `${c.name} plan`, kind: "Crop", summary: `${c.name} on ${profile.soil.toLowerCase()} soil, ${profile.areaAcres} acres.`, metrics: [{ label: "Suitability", value: `${c.score}/100` }, { label: "Water", value: `${c.waterMm} mm` }, { label: "Profit/acre", value: inr(profit) }] })}>{saved ? "Saved" : "Save plan"}</Button>
                    <Button variant="secondary" href="/profit">Calculate</Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      <p className="mt-4 text-xs text-forest-900/50">
        {source === "api"
          ? "Scores are calculated by the AgriCare backend from an illustrative crop catalogue. Yield, price and cost figures are not live market data."
          : "Scores and profit figures are demonstration values until the recommendation model is connected."}
      </p>
    </>
  );
}
