import type { Metadata } from "next";
import ResultsView from "@/components/ResultsView";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Your LLM savings estimate · FrugAI",
  description:
    "Current monthly cost, optimized monthly cost, annual savings and the five levers behind your LLM bill estimate.",
  // Results exist only in the visitor's browser, so there is nothing to index.
  robots: { index: false, follow: true },
};

export default function ResultsPage() {
  return (
    <>
      <SiteHeader active="results" />
      <main
        id="main-content"
        className="mx-auto min-h-[calc(100svh-12rem)] w-full max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12"
      >
        <ResultsView />
      </main>
      <SiteFooter />
    </>
  );
}
