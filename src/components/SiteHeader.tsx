import Link from "next/link";
import { LogoMark } from "@/components/icons";

const linkClass =
  "inline-flex min-h-11 items-center rounded-lg px-3 text-[15px] transition-colors hover:text-ink";

export default function SiteHeader({
  active,
}: {
  active?: "home" | "results";
}) {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2.5 rounded-lg text-lg font-semibold tracking-tight"
      >
        <LogoMark />
        FrugAI
      </Link>
      <nav aria-label="Primary" className="-mr-3 flex items-center">
        <Link href="/#how-it-works" className={`${linkClass} text-ink-soft`}>
          How it works
        </Link>
        <Link
          href="/results"
          aria-current={active === "results" ? "page" : undefined}
          className={`${linkClass} ${
            active === "results" ? "font-medium text-ink" : "text-ink-soft"
          }`}
        >
          Results
        </Link>
      </nav>
    </header>
  );
}
