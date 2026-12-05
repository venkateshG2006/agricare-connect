import type { Metadata, Viewport } from "next";
import { Inter, Fraunces } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "AgriCare Connect — Smarter farming for India",
  description: "AI-assisted crop planning, irrigation, disease detection and market insights for Indian farmers.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "AgriCare",
  },
  icons: {
    icon: [
      { url: "/icons/agricare-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/agricare-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/agricare-180.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#245a3a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
