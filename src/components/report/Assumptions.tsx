import { ChevronIcon } from "@/components/icons";
import { assumptionLines } from "@/lib/workload/report";

export default function Assumptions() {
  const assumptions = assumptionLines();
  return (
    <details className="border-y border-line [&[open]>summary>svg]:rotate-180">
      <summary className="flex min-h-14 items-center justify-between gap-4 text-[15px] font-medium [&_svg]:transition-transform">
        {assumptions.length} assumptions behind these numbers
        <ChevronIcon />
      </summary>
      <ul className="max-w-prose space-y-3 pb-6 text-sm leading-relaxed text-ink-soft">
        {assumptions.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </details>
  );
}
