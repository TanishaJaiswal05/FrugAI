import type { WorkloadOptimization } from "@/lib/engine";
import { shareLinks } from "@/lib/workload/share";

const linkClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-forest/30 bg-card px-4 py-2.5 text-sm font-bold text-forest-deep transition-colors hover:bg-mint";

/** Plain links, so sharing needs no third-party scripts or trackers. */
export default function ShareButtons({
  url,
  optimization,
}: {
  url: string;
  optimization: WorkloadOptimization;
}) {
  const links = shareLinks(url, optimization);
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <a href={links.x} target="_blank" rel="noopener noreferrer" className={linkClass}>
        Post on X
      </a>
      <a
        href={links.linkedIn}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        Share on LinkedIn
      </a>
    </div>
  );
}
