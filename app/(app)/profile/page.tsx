"use client";
import { useEffect, useState } from "react";
import { Check, RotateCcw, Save } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, Notice, PageHeader, Select } from "@/components/ui";
import { useApp } from "@/components/providers";
import { DEFAULT_PROFILE, SOILS } from "@/lib/demo-data";

export default function ProfilePage() {
  const { profile, setProfile } = useApp();
  const [form, setForm] = useState(profile);
  const [saved, setSaved] = useState(false);
  useEffect(() => setForm(profile), [profile]);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => { setForm((f) => ({ ...f, [k]: v })); setSaved(false); };
  const area = Number(form.areaAcres);
  const errors = {
    name: !form.name.trim() ? "Name is required" : "",
    area: !(area > 0 && area <= 1000) ? "Enter an area between 0 and 1000 acres" : "",
  };
  const invalid = Object.values(errors).some(Boolean);
  const dirty = JSON.stringify(form) !== JSON.stringify(profile);

  return (
    <>
      <PageHeader title="Farmer & Farm Profile" description="Your details tune every recommendation. Saved on this device until the backend is connected." />
      <form className="grid gap-4 lg:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (!invalid) { setProfile(form); setSaved(true); } }}>
        <Card>
          <CardHeader title="Farmer" subtitle="Sample profile — replace with your own" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name"><Input value={form.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} />{errors.name && <p className="mt-1 text-xs text-clay-600">{errors.name}</p>}</Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
            <Field label="Preferred language"><Select value={form.language} onChange={(e) => set("language", e.target.value)}>{["English", "Kannada", "Hindi", "Telugu", "Tamil", "Marathi"].map((l) => <option key={l}>{l}</option>)}</Select></Field>
            <Field label="Years farming"><Input type="number" min={0} value={form.experienceYears} onChange={(e) => set("experienceYears", e.target.value)} /></Field>
            <Field label="Village"><Input value={form.village} onChange={(e) => set("village", e.target.value)} /></Field>
            <Field label="District"><Input value={form.district} onChange={(e) => set("district", e.target.value)} /></Field>
            <Field label="State"><Input value={form.state} onChange={(e) => set("state", e.target.value)} /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Farm details" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Farm name"><Input value={form.farmName} onChange={(e) => set("farmName", e.target.value)} /></Field></div>
            <Field label="Total area (acres)"><Input type="number" step="0.1" value={form.areaAcres} onChange={(e) => set("areaAcres", e.target.value)} aria-invalid={!!errors.area} />{errors.area && <p className="mt-1 text-xs text-clay-600">{errors.area}</p>}</Field>
            <Field label="Soil type"><Select value={form.soil} onChange={(e) => set("soil", e.target.value)}>{SOILS.map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <Field label="Irrigation source"><Select value={form.irrigation} onChange={(e) => set("irrigation", e.target.value)}>{["Borewell", "Canal", "Open well", "Farm pond", "Rain-fed"].map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <Field label="Water availability"><Select value={form.waterSource} onChange={(e) => set("waterSource", e.target.value)}>{["Year-round", "Seasonal", "Scarce"].map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <label className="flex items-center gap-2.5 sm:col-span-2"><input type="checkbox" className="h-4 w-4 accent-forest-700" checked={form.organic} onChange={(e) => set("organic", e.target.checked)} /><span className="text-sm">I farm organically / transitioning to organic</span></label>
          </div>
        </Card>
        <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
          <Button type="submit" icon={Save} disabled={invalid || !dirty}>Save changes</Button>
          <Button type="button" variant="secondary" icon={RotateCcw} onClick={() => { setForm(DEFAULT_PROFILE); setSaved(false); }}>Reset to sample</Button>
          {saved && <Notice tone="success"><span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4" />Profile saved — recommendations updated.</span></Notice>}
        </div>
      </form>
    </>
  );
}
