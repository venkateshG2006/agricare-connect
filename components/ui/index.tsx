"use client";
import Link from "next/link";
import { AlertTriangle, FlaskConical, Inbox, Loader2, RotateCw } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-2xl border border-cream-200 bg-white p-5 shadow-card", className)}>{children}</section>;
}
export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div><h3 className="font-semibold text-forest-900">{title}</h3>{subtitle && <p className="mt-0.5 text-sm text-forest-900/60">{subtitle}</p>}</div>
      {action}
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; loading?: boolean; icon?: LucideIcon; href?: string };
export function Button({ variant = "primary", loading, icon: Icon, href, className, children, disabled, ...rest }: BtnProps) {
  const cls = cn(
    "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
    variant === "primary" && "bg-forest-700 text-white hover:bg-forest-800 shadow-sm",
    variant === "secondary" && "border border-cream-300 bg-white text-forest-800 hover:bg-cream-100",
    variant === "ghost" && "text-forest-700 hover:bg-forest-50",
    variant === "danger" && "text-clay-600 hover:bg-clay-100",
    className,
  );
  const inner = <>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}{children}</>;
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return <button className={cls} disabled={disabled || loading} {...rest}>{inner}</button>;
}

export function Badge({ tone = "green", children }: { tone?: "green" | "sun" | "clay" | "earth" | "gray"; children: React.ReactNode }) {
  const t = { green: "bg-forest-100 text-forest-700", sun: "bg-sun-100 text-sun-600", clay: "bg-clay-100 text-clay-600", earth: "bg-earth-100 text-earth-600", gray: "bg-cream-200 text-forest-900/70" }[tone];
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", t)}>{children}</span>;
}

export function DemoBadge({ label = "Demo data" }: { label?: string }) {
  return <span title="Illustrative sample data — connect the FastAPI backend for live values" className="inline-flex items-center gap-1 rounded-full border border-sun-400/40 bg-sun-100 px-2.5 py-0.5 text-xs font-medium text-sun-600"><FlaskConical className="h-3 w-3" />{label}</span>;
}

export function PageHeader({ title, description, actions, demo }: { title: string; description: string; actions?: React.ReactNode; demo?: boolean }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2"><h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>{demo && <DemoBadge />}</div>
        <p className="mt-1 max-w-2xl text-sm text-forest-900/65">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly T[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl bg-cream-200/70 p-1">
      {tabs.map((t) => (
        <button key={t} role="tab" aria-selected={value === t} onClick={() => onChange(t)}
          className={cn("rounded-lg px-3.5 py-1.5 text-sm font-medium transition", value === t ? "bg-white text-forest-800 shadow-sm" : "text-forest-900/60 hover:text-forest-800")}>{t}</button>
      ))}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = "green" }: { label: string; value: string; hint?: string; icon: LucideIcon; tone?: "green" | "sun" | "earth" | "clay" }) {
  const bg = { green: "bg-forest-100 text-forest-700", sun: "bg-sun-100 text-sun-600", earth: "bg-earth-100 text-earth-600", clay: "bg-clay-100 text-clay-600" }[tone];
  return (
    <Card className="flex items-start gap-4">
      <div className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", bg)}><Icon className="h-5 w-5" /></div>
      <div className="min-w-0"><p className="text-sm text-forest-900/60">{label}</p><p className="mt-0.5 font-display text-2xl font-semibold">{value}</p>{hint && <p className="mt-0.5 text-xs text-forest-900/55">{hint}</p>}</div>
    </Card>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cn("skeleton", className)} aria-hidden />;
export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return <Card><Skeleton className="mb-4 h-5 w-1/3" />{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="mb-2 h-4 w-full" />)}</Card>;
}

export function EmptyState({ icon: Icon = Inbox, title, body, action }: { icon?: LucideIcon; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-cream-300 bg-cream-100/60 px-6 py-12 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-forest-100 text-forest-700"><Icon className="h-6 w-6" /></div>
      <h3 className="font-semibold">{title}</h3><p className="mt-1 max-w-sm text-sm text-forest-900/60">{body}</p>{action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-2xl border border-clay-500/30 bg-clay-100/60 px-6 py-10 text-center">
      <AlertTriangle className="mb-2 h-7 w-7 text-clay-600" />
      <h3 className="font-semibold text-clay-600">Something went wrong</h3>
      <p className="mt-1 max-w-md text-sm text-forest-900/70">{message}</p>
      {onRetry && <Button variant="secondary" icon={RotateCw} className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="block"><span className="label">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-forest-900/50">{hint}</span>}</label>;
}
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cn("input", p.className)} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cn("input", p.className)} />;

export function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r;
  const color = score >= 85 ? "#2b6342" : score >= 70 ? "#e6b34a" : "#c4623f";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Suitability score ${score} out of 100`}>
      <svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f3ecd9" strokeWidth="6" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} /></svg>
      <span className="absolute inset-0 grid place-items-center text-sm font-semibold">{score}</span>
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "success" | "warn" | "error"; children: React.ReactNode }) {
  const t = { info: "bg-forest-50 border-forest-200 text-forest-800", success: "bg-forest-100 border-forest-300 text-forest-800", warn: "bg-sun-100 border-sun-400/40 text-sun-600", error: "bg-clay-100 border-clay-500/30 text-clay-600" }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex items-start gap-2 rounded-xl border px-4 py-2.5 text-sm", t)}>
      {tone === "error" && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
