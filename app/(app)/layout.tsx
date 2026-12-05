"use client";
import { useState } from "react";
import { AppProvider } from "@/components/providers";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <AppProvider>
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="lg:pl-72">
        <Topbar onMenu={() => setOpen(true)} />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
        <footer className="px-6 pb-8 text-center text-xs text-forest-900/45">AgriCare Connect · Sample figures are demonstration data, not agronomic advice.</footer>
      </div>
    </AppProvider>
  );
}
