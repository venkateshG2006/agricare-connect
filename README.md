# AgriCare Connect (frontend)

Next.js 14 · TypeScript · Tailwind · Lucide · Recharts.

```bash
npm install
cp .env.example .env.local   # leave NEXT_PUBLIC_API_URL empty for demo mode
npm run dev                  # http://localhost:3000
```

**Demo mode:** with no `NEXT_PUBLIC_API_URL`, all data comes from `lib/demo-data.ts` and every screen is labelled "Demo data".
**FastAPI:** set `NEXT_PUBLIC_API_URL=http://localhost:8000`. Endpoints expected are listed at the top of `lib/api.ts`. If the backend is set but a request fails, pages show an error state instead of silently falling back to fake data.
Profile, saved plans and cart persist in `localStorage` until backend sync exists.
