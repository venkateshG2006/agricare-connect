"use client";
import { useMemo, useState } from "react";
import { Check, Leaf, Minus, Plus, Search, ShoppingBasket, Star, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState, Input, Notice, PageHeader, Select } from "@/components/ui";
import { PRODUCTS } from "@/lib/demo-data";
import { useApp } from "@/components/providers";
import { cn, inr } from "@/lib/utils";

const CATS = ["All", "Seeds", "Fertilisers", "Bio-inputs", "Irrigation", "Equipment"] as const;

export default function MarketplacePage() {
  const { cart, addToCart, setQty, clearCart } = useApp();
  const [cat, setCat] = useState<(typeof CATS)[number]>("All");
  const [q, setQ] = useState("");
  const [organic, setOrganic] = useState(false);
  const [sort, setSort] = useState("rating");
  const [ordered, setOrdered] = useState(false);

  const list = useMemo(() => PRODUCTS.filter((p) => (cat === "All" || p.category === cat) && (!organic || p.organic) && p.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => sort === "rating" ? b.rating - a.rating : sort === "low" ? a.price - b.price : b.price - a.price), [cat, q, organic, sort]);
  const lines = cart.map((l) => ({ ...l, p: PRODUCTS.find((p) => p.id === l.id)! })).filter((l) => l.p);
  const total = lines.reduce((s, l) => s + l.p.price * l.qty, 0);

  return (
    <>
      <PageHeader demo title="Marketplace" description="Seeds, inputs and equipment from verified sellers. Listings are sample products; checkout is a demonstration." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="space-y-3">
            <div className="flex flex-wrap gap-2">{CATS.map((c) => <button key={c} onClick={() => setCat(c)} className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium transition", cat === c ? "bg-forest-700 text-white" : "bg-cream-200/70 text-forest-800 hover:bg-cream-200")}>{c}</button>)}</div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-900/40" /><Input className="pl-9" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-forest-700" checked={organic} onChange={(e) => setOrganic(e.target.checked)} />Organic only</label>
              <Select className="!w-44" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="rating">Top rated</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></Select>
            </div>
          </Card>
          {list.length === 0 ? <EmptyState title="No products found" body="Try another category or clear the organic filter." action={<Button variant="secondary" onClick={() => { setCat("All"); setQ(""); setOrganic(false); }}>Reset filters</Button>} /> : (
            <div className="grid gap-4 sm:grid-cols-2">{list.map((p) => {
              const inCart = cart.find((l) => l.id === p.id);
              return (
                <Card key={p.id} className="flex flex-col">
                  <div className="mb-3 grid h-24 place-items-center rounded-xl bg-cream-100 text-5xl">{p.emoji}</div>
                  <div className="flex flex-wrap items-center gap-1.5"><Badge tone="gray">{p.category}</Badge>{p.organic && <Badge><Leaf className="h-3 w-3" />Organic</Badge>}</div>
                  <h3 className="mt-2 flex-1 font-semibold leading-snug">{p.name}</h3>
                  <p className="text-xs text-forest-900/55">{p.seller} · <Star className="inline h-3 w-3 fill-sun-400 text-sun-400" /> {p.rating}</p>
                  <div className="mt-3 flex items-center justify-between"><p><span className="text-lg font-semibold">{inr(p.price)}</span> <span className="text-xs text-forest-900/55">{p.unit}</span></p>
                    <Button variant={inCart ? "secondary" : "primary"} icon={inCart ? Check : Plus} onClick={() => { addToCart(p.id); setOrdered(false); }}>{inCart ? `In cart (${inCart.qty})` : "Add"}</Button></div>
                </Card>
              );
            })}</div>
          )}
        </div>

        <Card className="h-fit lg:sticky lg:top-24">
          <CardHeader title="Your cart" action={lines.length > 0 && <Button variant="ghost" icon={Trash2} onClick={clearCart}>Clear</Button>} />
          {ordered ? <Notice tone="success">Demo order placed. No payment was taken and nothing was shipped.</Notice> : lines.length === 0 ? <EmptyState icon={ShoppingBasket} title="Cart is empty" body="Add seeds or inputs to get started." /> : (
            <>
              <ul className="divide-y divide-cream-200">{lines.map(({ p, qty }) => (
                <li key={p.id} className="flex items-center gap-3 py-3 first:pt-0"><span className="text-2xl">{p.emoji}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-forest-900/55">{inr(p.price)} {p.unit}</p></div>
                  <div className="flex items-center gap-1"><button className="rounded-md border border-cream-300 p-1 hover:bg-cream-100" aria-label={`Decrease ${p.name}`} onClick={() => setQty(p.id, qty - 1)}><Minus className="h-3.5 w-3.5" /></button><span className="w-6 text-center text-sm">{qty}</span><button className="rounded-md border border-cream-300 p-1 hover:bg-cream-100" aria-label={`Increase ${p.name}`} onClick={() => setQty(p.id, qty + 1)}><Plus className="h-3.5 w-3.5" /></button></div>
                </li>))}</ul>
              <div className="mt-3 flex items-center justify-between border-t border-cream-200 pt-3"><span className="text-sm text-forest-900/65">Subtotal</span><span className="text-lg font-semibold">{inr(total)}</span></div>
              <Button className="mt-4 w-full" onClick={() => { clearCart(); setOrdered(true); }}>Place demo order</Button>
              <p className="mt-2 text-center text-xs text-forest-900/50">Demonstration only — no payment is processed.</p>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
