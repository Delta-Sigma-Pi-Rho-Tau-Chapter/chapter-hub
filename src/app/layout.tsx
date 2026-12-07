import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

// The live address, used to build full links for link previews. Vercel sets the production URL itself.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Rho Tau Chapter Hub", template: "%s · Rho Tau Chapter Hub" },
  description: "Delta Sigma Pi · Rho Tau at Rutgers. Calendar, attendance, volunteer hours, dues and chapter news.",
  applicationName: "Rho Tau",
  appleWebApp: { title: "Rho Tau", capable: true, statusBarStyle: "black-translucent" },
  openGraph: { title: "Rho Tau Chapter Hub", description: "Brothers only. Sign in with the chapter password.", siteName: "Rho Tau Chapter Hub" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#330066" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
