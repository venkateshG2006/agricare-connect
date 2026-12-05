"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf, X } from "lucide-react";
import { NAV } from "./nav";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers";

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const path = usePathname();
  const { profile, plans } = useApp();
  return (
    <>
      <div className={cn("fixed inset-0 z-40 bg-forest-900/40 backdrop-blur-sm lg:hidden", open ? "block" : "hidden")} onClick={onClose} aria-hidden />
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-forest-800 text-forest-100 transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")} aria-label="Primary">
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/overview" className="flex items-center gap-2.5" onClick={onClose}>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-500 text-white"><Leaf className="h-5 w-5" /></span>
            <span className="font-display text-lg font-semibold text-white">AgriCare <span className="text-sun-400">Connect</span></span>
          </Link>
          <button className="rounded-lg p-1.5 hover:bg-forest-700 lg:hidden" onClick={onClose} aria-label="Close menu"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = path === href;
            return (
              <Link key={href} href={href} onClick={onClose} aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition", active ? "bg-forest-600 text-white" : "text-forest-200 hover:bg-forest-700/70 hover:text-white")}>
                <Icon className="h-[18px] w-[18px]" />{label}
                {href === "/plans" && plans.length > 0 && <span className="ml-auto rounded-full bg-sun-400 px-2 text-xs font-semibold text-forest-900">{plans.length}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="m-3 rounded-xl bg-forest-700/60 p-3.5">
          <p className="text-xs uppercase tracking-wide text-forest-300">Active farm</p>
          <p className="mt-0.5 text-sm font-semibold text-white">{profile.farmName}</p>
          <p className="text-xs text-forest-300">{profile.areaAcres} acres · {profile.district}, {profile.state}</p>
        </div>
      </aside>
    </>
  );
}
