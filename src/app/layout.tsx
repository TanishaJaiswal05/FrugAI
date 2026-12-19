import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FrugAI: find out how much your LLM bill can shrink",
  description:
    "Describe your LLM workload and get an instant, sourced estimate of cheaper models, caching, batch and routing savings.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
