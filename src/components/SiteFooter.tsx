import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-card/70">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="max-w-2xl leading-relaxed">
          <span className="font-semibold text-ink">FrugAI</span> · Free LLM
          cost estimator. Estimates use published list prices and stated
          assumptions; they are not a provider quote.
        </p>
        <nav aria-label="Footer" className="flex items-center gap-4">
          <Link
            href="/"
            className="rounded-md font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-leaf"
          >
            New estimate
          </Link>
          <Link
            href="/results"
            className="rounded-md font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-leaf"
          >
            Results
          </Link>
        </nav>
      </div>
    </footer>
  );
}
