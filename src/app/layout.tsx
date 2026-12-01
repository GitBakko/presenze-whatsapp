import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { getActiveTenantBranding } from "@/lib/tenant-branding";
import { accentThemeVariables } from "@/lib/tenant-brand-theme";
import { tenantIconMetadata } from "@/lib/tenant-icon-metadata";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-manrope",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getActiveTenantBranding();
  return {
    title: brand.appName,
    description: `${brand.name}, gestione presenze e risorse umane`,
    icons: tenantIconMetadata(brand),
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f8f9fa",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const brand = await getActiveTenantBranding();

  return (
    <html lang="it" className={manrope.variable}>
      <body className="bg-surface font-sans text-on-surface antialiased" style={accentThemeVariables(brand.accentColor)}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary focus-visible:ring-2 focus-visible:ring-primary-container"
        >
          Vai al contenuto
        </a>
        {children}
      </body>
    </html>
  );
}
