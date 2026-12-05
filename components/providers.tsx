"use client";
import { createContext, useContext, useMemo } from "react";
import { useLocalStorage } from "@/lib/hooks";
import { DEFAULT_PROFILE } from "@/lib/demo-data";
import { uid } from "@/lib/utils";

export type Plan = { id: string; title: string; kind: "Crop" | "Profit"; createdAt: string; summary: string; metrics: { label: string; value: string }[] };
export type CartLine = { id: string; qty: number };
type Profile = typeof DEFAULT_PROFILE;

type Ctx = {
  profile: Profile; setProfile: (p: Profile) => void;
  plans: Plan[]; addPlan: (p: Omit<Plan, "id" | "createdAt">) => void; removePlan: (id: string) => void; plansReady: boolean;
  cart: CartLine[]; addToCart: (id: string) => void; setQty: (id: string, qty: number) => void; clearCart: () => void;
  cartCount: number;
};
const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(AppCtx); if (!c) throw new Error("useApp outside provider"); return c; };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useLocalStorage("ac.profile", DEFAULT_PROFILE);
  const [plans, setPlans, plansReady] = useLocalStorage<Plan[]>("ac.plans", []);
  const [cart, setCart] = useLocalStorage<CartLine[]>("ac.cart", []);
  const value = useMemo<Ctx>(() => ({
    profile, setProfile, plans, plansReady,
    addPlan: (p) => setPlans((prev) => [{ ...p, id: uid(), createdAt: new Date().toISOString() }, ...prev]),
    removePlan: (id) => setPlans((prev) => prev.filter((x) => x.id !== id)),
    cart,
    addToCart: (id) => setCart((prev) => prev.some((l) => l.id === id) ? prev.map((l) => l.id === id ? { ...l, qty: l.qty + 1 } : l) : [...prev, { id, qty: 1 }]),
    setQty: (id, qty) => setCart((prev) => qty <= 0 ? prev.filter((l) => l.id !== id) : prev.map((l) => l.id === id ? { ...l, qty } : l)),
    clearCart: () => setCart([]),
    cartCount: cart.reduce((s, l) => s + l.qty, 0),
  }), [profile, setProfile, plans, plansReady, cart, setPlans, setCart]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
