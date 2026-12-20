import Link from "next/link";

export default function SiteHeader({
  active,
}: {
  active?: "home" | "results";
}) {
  const linkBase =
    "inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold transition-colors";
  return (
    <header className="border-b border-line/80 bg-paper/90">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2.5 rounded-lg font-display text-2xl font-bold tracking-tight text-forest-deep"
        >
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-xl bg-forest font-sans text-base font-black text-lime shadow-[3px_3px_0_var(--color-lime)]"
          >
            F
          </span>
          FrugAI
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            aria-current={active === "home" ? "page" : undefined}
            className={`${linkBase} ${
              active === "home"
                ? "bg-mint text-forest-deep"
                : "text-ink-soft hover:bg-paper-deep hover:text-ink"
            }`}
          >
            Estimate
          </Link>
          <Link
            href="/results"
            aria-current={active === "results" ? "page" : undefined}
            className={`${linkBase} ${
              active === "results"
                ? "bg-mint text-forest-deep"
                : "text-ink-soft hover:bg-paper-deep hover:text-ink"
            }`}
          >
            Results
          </Link>
          <span className="hidden sm:inline-flex">
            <Link
              href="/#how-it-works"
              className={`${linkBase} text-ink-soft hover:bg-paper-deep hover:text-ink`}
            >
              How it works
            </Link>
          </span>
        </nav>
      </div>
    </header>
  );
}
