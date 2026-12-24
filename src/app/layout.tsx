import type { Metadata } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { readSiteUrl } from "@/lib/site";
import "./globals.css";

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
  display: "swap",
});

const siteUrl = readSiteUrl();
const title = "FrugAI: find out how much your LLM bill can shrink";
const description =
  "Describe your LLM workload and get an instant, sourced estimate of cheaper models, caching, batch and routing savings.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  applicationName: "FrugAI",
  openGraph: {
    type: "website",
    siteName: "FrugAI",
    title,
    description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={hanken.variable} data-scroll-behavior="smooth">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
