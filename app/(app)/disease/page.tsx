"use client";
import { useEffect, useRef, useState } from "react";
import { FlaskConical, ImagePlus, ScanSearch, ShieldCheck, Stethoscope, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState, ErrorState, PageHeader } from "@/components/ui";
import { detectDisease, type DiseaseResult } from "@/lib/api";
import { cn } from "@/lib/utils";

const MAX_MB = 5, TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function DiseasePage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [fileErr, setFileErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<{ data: DiseaseResult; demo: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!file) { setPreview(null); return; } const u = URL.createObjectURL(file); setPreview(u); return () => URL.revokeObjectURL(u); }, [file]);

  const choose = (f?: File) => {
    setResult(null); setErr("");
    if (!f) return;
    if (!TYPES.includes(f.type)) return setFileErr("Please upload a JPG, PNG or WebP image.");
    if (f.size > MAX_MB * 1024 * 1024) return setFileErr(`Image is larger than ${MAX_MB} MB. Please upload a smaller photo.`);
    setFileErr(""); setFile(f);
  };
  const reset = () => { setFile(null); setResult(null); setErr(""); setFileErr(""); if (input.current) input.current.value = ""; };
  const analyse = async () => {
    if (!file) return; setBusy(true); setErr(""); setResult(null);
    try { const r = await detectDisease(file); setResult({ data: r.data, demo: r.source === "demo" }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Disease Detection" description="Upload a clear, well-lit photo of an affected leaf. Close-ups of a single leaf work best." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="1. Upload photo" />
          {!preview ? (
            <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files[0]); }}
              className={cn("flex h-64 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition", drag ? "border-forest-500 bg-forest-50" : "border-cream-300 bg-cream-100/60 hover:bg-cream-100")}>
              <ImagePlus className="mb-2 h-8 w-8 text-forest-600" /><span className="font-medium">Drop an image or click to browse</span><span className="mt-1 text-xs text-forest-900/55">JPG, PNG or WebP · up to {MAX_MB} MB</span>
            </button>
          ) : (
            <div className="relative overflow-hidden rounded-xl bg-cream-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Uploaded crop leaf preview" className="h-64 w-full object-cover" />
              <button onClick={reset} aria-label="Remove image" className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 shadow hover:bg-white"><X className="h-4 w-4" /></button>
            </div>
          )}
          <input ref={input} type="file" accept={TYPES.join(",")} hidden onChange={(e) => choose(e.target.files?.[0])} />
          {fileErr && <p role="alert" className="mt-2 text-sm text-clay-600">{fileErr}</p>}
          <Button className="mt-4 w-full" icon={ScanSearch} loading={busy} disabled={!file} onClick={analyse}>{busy ? "Analysing…" : "Analyse image"}</Button>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-forest-900/60"><li>Photograph in daylight, avoiding harsh shadows</li><li>Fill the frame with the affected leaf</li><li>Include both healthy and affected areas</li></ul>
        </Card>

        <div>
          {err ? <ErrorState message={err} onRetry={analyse} /> : busy ? (
            <Card><div className="space-y-3"><div className="skeleton h-6 w-2/3" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-5/6" /><div className="skeleton h-24 w-full" /></div></Card>
          ) : result ? (
            <Card>
              {result.demo && <div className="mb-4 flex items-start gap-2 rounded-lg bg-sun-100 px-3 py-2 text-xs text-sun-600"><FlaskConical className="mt-0.5 h-4 w-4 shrink-0" /><span><b>Demo result.</b> Your image was <b>not</b> analysed — this is a fixed sample output shown until the detection model is connected.</span></div>}
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-forest-900/50">Detected on {result.data.crop}</p><h3 className="font-display text-xl font-semibold">{result.data.disease}</h3></div><Badge tone="sun">{result.data.severity}</Badge></div>
              <div className="mt-4"><div className="mb-1 flex justify-between text-xs"><span>Model confidence</span><span className="font-semibold">{Math.round(result.data.confidence * 100)}%</span></div><div className="h-2 rounded-full bg-cream-200"><div className="h-2 rounded-full bg-forest-600" style={{ width: `${result.data.confidence * 100}%` }} /></div></div>
              {([["Symptoms", ScanSearch, result.data.symptoms], ["Treatment", Stethoscope, result.data.treatment], ["Prevention", ShieldCheck, result.data.prevention]] as const).map(([t, Icon, items]) => (
                <div key={t} className="mt-5"><h4 className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-forest-600" />{t}</h4><ul className="mt-1.5 list-disc space-y-1 pl-9 text-sm text-forest-900/75">{items.map((i) => <li key={i}>{i}</li>)}</ul></div>
              ))}
              <p className="mt-5 border-t border-cream-200 pt-3 text-xs text-forest-900/50">Always confirm with a local agriculture officer before applying chemicals. Follow label doses.</p>
            </Card>
          ) : <EmptyState icon={ScanSearch} title="No analysis yet" body="Upload a leaf photo and choose “Analyse image” to see the likely issue and suggested treatment." />}
        </div>
      </div>
    </>
  );
}
