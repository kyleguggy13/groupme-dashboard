import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { RegisterServiceWorker } from "@/components/register-service-worker";
import { Analytics } from "@/components/analytics";

// Self-hosted at build time and preloaded, with size-adjusted fallbacks to avoid layout shift.
const inter = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: { default: "GroupMe DataBoard", template: "%s · DataBoard" },
  description: "A private, playful recap of your GroupMe history.",
  applicationName: "GroupMe DataBoard",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "DataBoard" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f8f4ea",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${bricolage.variable}`}>
      <body>
        {children}
        <RegisterServiceWorker />
        <Analytics measurementId={process.env.NEXT_PUBLIC_GA_ID} />
        <VercelAnalytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
