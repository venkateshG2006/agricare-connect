"use client";
import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Cloud, CloudRain, Minus, Search, Sun, Wind } from "lucide-react";
import { Card, CardHeader, CardSkeleton, EmptyState, ErrorState, Input, PageHeader, Tabs } from "@/components/ui";
import { useAsync } from "@/lib/hooks";
import { getForecast, getMandiPrices } from "@/lib/api";
import { inr, cn } from "@/lib/utils";

const TABS = ["Weather", "Market"] as const;
const ICON = { sun: Sun, cloud: Cloud, rain: CloudRain } as const;

export default function InsightsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Weather");
  return (
    <>
      <PageHeader demo title="Weather & Market Insights" description="Plan field work around the forecast and time your sales using mandi price trends." actions={<Tabs label="Insights" tabs={TABS} value={tab} onChange={setTab} />} />
      {tab === "Weather" ? <Weather /> : <Market />}
    </>
  );
}

function Weather() {
  const { data, loading, error, reload } = useAsync(getForecast);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <div className="grid gap-4 md:grid-cols-2"><CardSkeleton rows={5} /><CardSkeleton rows={5} /></div>;
  const heavy = data.filter((d) => d.mm >= 8);
  return (
    <div className="space-y-4">
      {heavy.length > 0 && <div role="status" className="flex items-center gap-2 rounded-xl border border-sun-400/40 bg-sun-100 px-4 py-3 text-sm text-sun-600"><Wind className="h-4 w-4" />Heavy rain on {heavy.map((d) => d.day).join(" & ")}. Avoid spraying and fertiliser application on those days.</div>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {data.map((d) => { const I = ICON[d.icon as keyof typeof ICON]; return (
          <Card key={d.day} className="text-center !p-4"><p className="text-sm font-medium">{d.day}</p><I className={cn("mx-auto my-2 h-7 w-7", d.icon === "sun" ? "text-sun-400" : d.icon === "rain" ? "text-forest-500" : "text-earth-400")} /><p className="font-semibold">{d.hi}°<span className="text-forest-900/45"> / {d.lo}°</span></p><p className="mt-1 text-xs text-forest-900/60">{d.rain}% rain</p></Card>
        ); })}
      </div>
      <Card><CardHeader title="Expected rainfall" subtitle="mm per day" />
        <div className="h-56"><ResponsiveContainer><BarChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#f3ecd9" vertical={false} /><XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={30} /><Tooltip contentStyle={{ borderRadius: 12 }} /><Bar dataKey="mm" name="Rain (mm)" fill="#5a9a6f" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
      </Card>
    </div>
  );
}

function Market() {
  const { data, loading, error, reload } = useAsync(getMandiPrices);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"crop" | "price" | "change">("change");
  const [sel, setSel] = useState<string | null>(null);
  const rows = useMemo(() => (data ?? []).filter((r) => r.crop.toLowerCase().includes(q.toLowerCase())).sort((a, b) => sort === "crop" ? a.crop.localeCompare(b.crop) : sort === "price" ? b.price - a.price : b.change - a.change), [data, q, sort]);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <CardSkeleton rows={6} />;
  const chosen = data.find((r) => r.crop === sel) ?? rows[0];
  const series = chosen?.trend.map((p, i) => ({ w: `W${i + 1}`, price: p }));
  const th = (k: typeof sort, t: string) => <button onClick={() => setSort(k)} className={cn("uppercase tracking-wide", sort === k && "text-forest-700 underline")}>{t}</button>;
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <div className="relative mb-4"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-900/40" /><Input className="pl-9" placeholder="Search crops…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search crops" /></div>
        {rows.length === 0 ? <EmptyState title="No crops found" body={`Nothing matches “${q}”.`} /> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-cream-200 text-xs text-forest-900/55"><th className="py-2">{th("crop", "Crop")}</th><th>{th("price", "₹/quintal")}</th><th>{th("change", "Weekly Δ")}</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.crop} onClick={() => setSel(r.crop)} className={cn("cursor-pointer border-b border-cream-200 last:border-0 hover:bg-cream-100", chosen?.crop === r.crop && "bg-forest-50")}>
                <td className="py-3"><p className="font-medium">{r.crop}</p><p className="text-xs text-forest-900/55">{r.market}</p></td><td className="font-semibold">{inr(r.price)}</td>
                <td><span className={cn("inline-flex items-center gap-1 font-medium", r.change > 0 ? "text-forest-600" : r.change < 0 ? "text-clay-500" : "text-forest-900/50")}>{r.change > 0 ? <ArrowUpRight className="h-4 w-4" /> : r.change < 0 ? <ArrowDownRight className="h-4 w-4" /> : <Minus className="h-4 w-4" />}{Math.abs(r.change)}%</span></td></tr>))}</tbody></table></div>)}
      </Card>
      <Card className="lg:col-span-2">
        {chosen && <><CardHeader title={chosen.crop} subtitle={`${chosen.market} · 6-week trend (demo)`} />
          <div className="h-52"><ResponsiveContainer><LineChart data={series}><CartesianGrid strokeDasharray="3 3" stroke="#f3ecd9" vertical={false} /><XAxis dataKey="w" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} /><YAxis domain={["auto", "auto"]} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={44} /><Tooltip formatter={(v: number) => inr(v)} contentStyle={{ borderRadius: 12 }} /><Line type="monotone" dataKey="price" stroke="#2b6342" strokeWidth={2.5} dot={{ r: 3 }} /></LineChart></ResponsiveContainer></div>
          <p className="mt-3 text-xs text-forest-900/55">Prices are illustrative, not live mandi quotes. Select a row to change the chart.</p></>}
      </Card>
    </div>
  );
}
