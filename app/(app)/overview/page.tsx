"use client";
import { useState } from "react";
import Link from "next/link";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Droplets, IndianRupee, Info, Ruler, Sprout, TrendingUp } from "lucide-react";
import { Badge, Button, Card, CardHeader, ErrorState, PageHeader, ScoreRing, Skeleton, StatCard, Tabs } from "@/components/ui";
import { useAsync } from "@/lib/hooks";
import { getCrops } from "@/lib/api";
import { ALERTS, SEASON_TREND, TASKS, WATER_WEEKLY } from "@/lib/demo-data";
import { useApp } from "@/components/providers";

const SEASONS = ["Kharif", "Rabi", "Zaid"] as const;
const tone = { warning: "sun", info: "green", danger: "clay" } as const;
const axis = { fontSize: 12, fill: "#173d29aa" };

export default function Overview() {
  const { profile } = useApp();
  const [season, setSeason] = useState<(typeof SEASONS)[number]>("Rabi");
  const [done, setDone] = useState<string[]>([]);
  const crops = useAsync(() => getCrops(profile.soil), [profile.soil]);
  const top = crops.data ? [...crops.data].sort((a, b) => b.score - a.score).slice(0, 3) : [];
  const trend = SEASON_TREND[season].map((d) => ({ ...d, net: d.income - d.cost }));
  const net = trend.reduce((s, d) => s + d.net, 0);

  return (
    <>
      <PageHeader demo title={`Namaste, ${profile.name.split(" ")[0]} 👋`} description="Here's how your farm is doing this season, with the actions that matter most today."
        actions={<><Button variant="secondary" href="/crops" icon={Sprout}>Plan next crop</Button><Button href="/irrigation" icon={Droplets}>Irrigation plan</Button></>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Ruler} label="Farm area" value={`${profile.areaAcres} acres`} hint={`${profile.soil} soil · ${profile.irrigation}`} />
        <StatCard icon={Droplets} label="Soil moisture (avg)" value="34%" hint="Optimal range 30–45%" tone="earth" />
        <StatCard icon={TrendingUp} label="Water saved (6 wks)" value="19%" hint="vs. flood-irrigation baseline" tone="sun" />
        <StatCard icon={IndianRupee} label={`${season} net (₹ thousand/acre)`} value={`₹${net}k`} hint="Projected, illustrative" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Income vs. cost" subtitle="₹ thousand per acre · demonstration figures" action={<Tabs label="Season" tabs={SEASONS} value={season} onChange={setSeason} />} />
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={trend}>
                <defs><linearGradient id="inc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3a7d52" stopOpacity={0.35} /><stop offset="100%" stopColor="#3a7d52" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3ecd9" vertical={false} />
                <XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} width={36} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #f3ecd9" }} />
                <Area type="monotone" dataKey="income" name="Income" stroke="#2b6342" strokeWidth={2.5} fill="url(#inc)" />
                <Area type="monotone" dataKey="cost" name="Cost" stroke="#b08968" strokeWidth={2} fill="none" strokeDasharray="5 4" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Alerts" subtitle="Demo alerts" />
          <ul className="space-y-3">
            {ALERTS.map((a) => (
              <li key={a.id} className="flex gap-3">
                <span className="mt-0.5">{a.level === "info" ? <Info className="h-4 w-4 text-forest-600" /> : <AlertTriangle className={a.level === "danger" ? "h-4 w-4 text-clay-500" : "h-4 w-4 text-sun-600"} />}</span>
                <div><p className="text-sm font-medium">{a.title} <Badge tone={tone[a.level as keyof typeof tone]}>{a.level}</Badge></p><p className="text-xs text-forest-900/60">{a.body}</p></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Top crop matches" subtitle={`For ${profile.soil.toLowerCase()} soil`} action={<Button variant="ghost" href="/crops">View all <ArrowRight className="h-4 w-4" /></Button>} />
          {crops.error ? <ErrorState message={crops.error} onRetry={crops.reload} /> :
            crops.loading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div> : (
              <ul className="divide-y divide-cream-200">
                {top.map((c) => (
                  <li key={c.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                    <ScoreRing score={c.score} size={52} />
                    <div className="min-w-0 flex-1"><p className="font-medium">{c.emoji} {c.name}</p><p className="truncate text-xs text-forest-900/60">{c.note}</p></div>
                    <Badge tone={c.waterNeed === "Low" ? "green" : c.waterNeed === "Medium" ? "sun" : "clay"}>{c.waterNeed} water</Badge>
                  </li>
                ))}
              </ul>
            )}
        </Card>

        <Card>
          <CardHeader title="Today's tasks" subtitle={`${done.length} of ${TASKS.length} done`} />
          <ul className="space-y-2">
            {TASKS.map((t) => {
              const d = done.includes(t.id);
              return (
                <li key={t.id}>
                  <button onClick={() => setDone((p) => d ? p.filter((x) => x !== t.id) : [...p, t.id])} className="flex w-full items-start gap-2.5 rounded-lg p-1.5 text-left hover:bg-cream-100" aria-pressed={d}>
                    {d ? <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] text-forest-600" /> : <Circle className="mt-0.5 h-[18px] w-[18px] text-forest-900/30" />}
                    <span className={d ? "text-sm text-forest-900/45 line-through" : "text-sm"}>{t.text}<span className="block text-xs text-forest-900/50">{t.due}</span></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Weekly water use" subtitle="kilolitres per acre · used vs. saved" action={<Link href="/irrigation" className="text-sm font-medium text-forest-700 hover:underline">Optimise →</Link>} />
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={WATER_WEEKLY}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3ecd9" vertical={false} />
              <XAxis dataKey="week" tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} width={30} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #f3ecd9" }} cursor={{ fill: "#faf6ec" }} />
              <Bar dataKey="used" name="Used" stackId="a" fill="#2b6342" /><Bar dataKey="saved" name="Saved" stackId="a" fill="#e6b34a" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </>
  );
}
