import { secondaryButton } from "@/components/ui";
import type { WorkloadOptimization } from "@/lib/engine";
import { shareLinks } from "@/lib/workload/share";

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
    <div className="flex flex-wrap gap-2">
      <a
        href={links.x}
        target="_blank"
        rel="noopener noreferrer"
        className={secondaryButton}
      >
        Post on X
      </a>
      <a
        href={links.linkedIn}
        target="_blank"
        rel="noopener noreferrer"
        className={secondaryButton}
      >
        Share on LinkedIn
      </a>
    </div>
  );
}
