"use client";
import { useState } from "react";
import { Bookmark, Calculator, Sprout, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardSkeleton, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { useApp } from "@/components/providers";

const FILTERS = ["All", "Crop", "Profit"] as const;

export default function PlansPage() {
  const { plans, plansReady, removePlan } = useApp();
  const [f, setF] = useState<(typeof FILTERS)[number]>("All");
  const [confirm, setConfirm] = useState<string | null>(null);
  const list = plans.filter((p) => f === "All" || p.kind === f);

  return (
    <>
      <PageHeader title="Saved Farm Plans" description="Plans you save from crop, irrigation and profit tools. Stored on this device until sync is connected." actions={<Tabs label="Filter plans" tabs={FILTERS} value={f} onChange={setF} />} />
      {!plansReady ? <div className="grid gap-4 md:grid-cols-2"><CardSkeleton /><CardSkeleton /></div> :
        list.length === 0 ? <EmptyState icon={Bookmark} title={plans.length ? `No ${f.toLowerCase()} plans` : "No saved plans yet"} body="Save a crop recommendation, irrigation schedule or profit model to compare it later."
          action={<div className="flex gap-2"><Button href="/crops" icon={Sprout}>Browse crops</Button><Button href="/profit" variant="secondary" icon={Calculator}>Open calculator</Button></div>} /> : (
          <div className="grid gap-4 md:grid-cols-2">
            {list.map((p) => (
              <Card key={p.id}>
                <div className="flex items-start justify-between gap-3"><div><Badge tone={p.kind === "Crop" ? "green" : "sun"}>{p.kind}</Badge><h3 className="mt-2 font-semibold">{p.title}</h3><p className="text-sm text-forest-900/60">{p.summary}</p></div>
                  <time className="shrink-0 text-xs text-forest-900/45" dateTime={p.createdAt}>{new Date(p.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</time></div>
                <dl className="mt-4 grid grid-cols-3 gap-2">{p.metrics.map((m) => <div key={m.label} className="rounded-lg bg-cream-100 p-2.5"><dt className="text-[11px] text-forest-900/55">{m.label}</dt><dd className="text-sm font-semibold">{m.value}</dd></div>)}</dl>
                <div className="mt-4 flex justify-end">
                  {confirm === p.id ? <div className="flex items-center gap-2 text-sm">Delete this plan?<Button variant="danger" onClick={() => { removePlan(p.id); setConfirm(null); }}>Delete</Button><Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button></div>
                    : <Button variant="ghost" icon={Trash2} onClick={() => setConfirm(p.id)}>Remove</Button>}
                </div>
              </Card>
            ))}
          </div>
        )}
    </>
  );
}
