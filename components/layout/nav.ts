import { Bookmark, Bot, Calculator, CloudSun, Droplets, LayoutDashboard, ScanSearch, Sprout, Store, UserRound } from "lucide-react";
export const NAV = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/profile", label: "Farm Profile", icon: UserRound },
  { href: "/crops", label: "Crop Recommendations", icon: Sprout },
  { href: "/irrigation", label: "Irrigation Planner", icon: Droplets },
  { href: "/profit", label: "Profit Calculator", icon: Calculator },
  { href: "/assistant", label: "AI Assistant", icon: Bot },
  { href: "/disease", label: "Disease Detection", icon: ScanSearch },
  { href: "/insights", label: "Weather & Market", icon: CloudSun },
  { href: "/plans", label: "Saved Plans", icon: Bookmark },
  { href: "/marketplace", label: "Marketplace", icon: Store },
] as const;
