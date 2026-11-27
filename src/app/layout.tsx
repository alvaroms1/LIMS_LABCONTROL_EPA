import type { Metadata } from "next";
import {
  Inter,
  Plus_Jakarta_Sans,
  IBM_Plex_Sans,
  Roboto,
  Poppins,
  Montserrat,
} from "next/font/google";
import "./globals.css";
import { getBrandingConfig } from "@/utils/brandingServer";
import { buildBrandingStyleSheet } from "@/utils/brandingConfig";
import { BrandingProvider } from "@/contexts/BrandingContext";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter-var", display: "swap" });
const plusJakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta-var", display: "swap" });
const ibmPlex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-var",
  display: "swap",
});
const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto-var",
  display: "swap",
});
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins-var",
  display: "swap",
});
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-montserrat-var",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBrandingConfig();
  return {
    title: branding.app_name,
    description: branding.app_tagline || "LIMS Dashboard",
    ...(branding.favicon_url
      ? {
          icons: {
            icon: branding.favicon_url,
          },
        }
      : {}),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const branding = await getBrandingConfig();
  const brandingCss = buildBrandingStyleSheet(branding);
  const fontClasses = [
    inter.variable,
    plusJakarta.variable,
    ibmPlex.variable,
    roboto.variable,
    poppins.variable,
    montserrat.variable,
  ].join(" ");

  return (
    <html lang="es" data-theme={branding.color_mode} className={fontClasses}>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <style id="lims-branding-theme" dangerouslySetInnerHTML={{ __html: brandingCss }} />
      </head>
      <body className="bg-background text-on-background min-h-screen overflow-x-hidden">
        <BrandingProvider initialBranding={branding}>{children}</BrandingProvider>
      </body>
    </html>
  );
}
