import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main
        id="main-content"
        className="mx-auto flex min-h-[calc(100svh-13.5rem)] w-full max-w-3xl items-center px-4 py-16 sm:px-6"
      >
        <section className="w-full rounded-3xl border border-line bg-card p-6 text-center shadow-[6px_6px_0_var(--color-line)] sm:p-10">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
            404 · Report not found
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold text-forest-deep sm:text-4xl">
            This shared link doesn’t match a report.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
            The link may be mistyped or the report may have been removed. You
            can build a fresh estimate in about a minute — no signup needed.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest-deep"
          >
            Build my estimate
            <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
