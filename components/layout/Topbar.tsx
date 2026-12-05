"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, Menu, Search, ShoppingBasket } from "lucide-react";
import { NAV } from "./nav";
import { ALERTS } from "@/lib/demo-data";
import { useApp } from "@/components/providers";
import { Badge } from "@/components/ui";
import { isBackendConnected } from "@/lib/api";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const { profile, cartCount } = useApp();
  const [q, setQ] = useState("");
  const [bell, setBell] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const matches = q.trim() ? NAV.filter((n) => n.label.toLowerCase().includes(q.toLowerCase())) : [];

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setBell(false); };
    document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h);
  }, []);

  const go = (href: string) => { router.push(href); setQ(""); };
  const initials = profile.name.split(" ").map((s) => s[0]).slice(0, 2).join("");

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-cream-200 bg-cream-50/90 px-4 backdrop-blur sm:px-6">
      <button className="rounded-lg p-2 hover:bg-cream-200 lg:hidden" onClick={onMenu} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
      <div className="relative max-w-md flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-900/40" />
        <input className="input pl-9" placeholder="Jump to a page…" value={q} aria-label="Search pages" onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) go(matches[0].href); if (e.key === "Escape") setQ(""); }} />
        {q.trim() && (
          <ul className="absolute left-0 right-0 top-11 rounded-xl border border-cream-200 bg-white p-1 shadow-card">
            {matches.length ? matches.map((m) => <li key={m.href}><button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-forest-50" onClick={() => go(m.href)}><m.icon className="h-4 w-4 text-forest-600" />{m.label}</button></li>)
              : <li className="px-3 py-2 text-sm text-forest-900/55">No pages match “{q}”</li>}
          </ul>
        )}
      </div>
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <span className="hidden md:block">{isBackendConnected ? <Badge tone="green">Backend connected</Badge> : <Badge tone="sun">Demo mode</Badge>}</span>
        <Link href="/marketplace" className="relative rounded-lg p-2 hover:bg-cream-200" aria-label={`Cart, ${cartCount} items`}>
          <ShoppingBasket className="h-5 w-5" />
          {cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-forest-700 px-1 text-[10px] font-semibold text-white">{cartCount}</span>}
        </Link>
        <div className="relative" ref={ref}>
          <button className="relative rounded-lg p-2 hover:bg-cream-200" onClick={() => setBell((b) => !b)} aria-label="Notifications" aria-expanded={bell}>
            <Bell className="h-5 w-5" /><span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-clay-500" />
          </button>
          {bell && (
            <div className="absolute right-0 top-11 w-80 max-w-[85vw] rounded-xl border border-cream-200 bg-white p-2 shadow-card">
              <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-forest-900/50">Alerts · demo data</p>
              {ALERTS.map((a) => <div key={a.id} className="rounded-lg px-3 py-2 hover:bg-cream-100"><p className="text-sm font-medium">{a.title}</p><p className="text-xs text-forest-900/60">{a.body}</p></div>)}
            </div>
          )}
        </div>
        <Link href="/profile" className="ml-1 flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-cream-200">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-forest-700 text-xs font-semibold text-white">{initials}</span>
          <span className="hidden text-sm font-medium sm:block">{profile.name.split(" ")[0]}</span>
        </Link>
      </div>
    </header>
  );
}
