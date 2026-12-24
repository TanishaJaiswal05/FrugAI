"use client";

import { useState } from "react";
import ShareButtons from "@/components/ShareButtons";
import { inputClass, primaryButton } from "@/components/ui";
import type { WorkloadOptimization } from "@/lib/engine";
import { postJson } from "@/lib/leads/submit";
import type { WorkloadLine } from "@/lib/types";

/** Creates the public link on request, then offers copy and social links. */
export default function ShareReport({
  workload,
  optimization,
  onReportCreated,
}: {
  workload: { lines: WorkloadLine[] };
  optimization: WorkloadOptimization;
  onReportCreated: (id: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCreate() {
    setPending(true);
    setError(null);
    try {
      const result = await postJson<{
        ok?: boolean;
        id?: string;
        path?: string;
        message?: string;
      }>("/api/reports", { workload: { lines: workload.lines } });
      if (!result || result.ok !== true || !result.path || !result.id) {
        setError(
          result?.message ??
            "We couldn’t create the link just now. Please try again.",
        );
        return;
      }
      setUrl(new URL(result.path, window.location.origin).toString());
      onReportCreated(result.id);
    } catch {
      setError(
        "We couldn’t reach the server. Check your connection and try again.",
      );
    } finally {
      setPending(false);
    }
  }

  async function handleCopy() {
    if (!url) return;
    setError(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
      setError("Copying didn’t work. Select the link and copy it yourself.");
    }
  }

  return (
    <div>
      {url ? (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="url"
              readOnly
              aria-label="Report link"
              value={url}
              onFocus={(event) => event.currentTarget.select()}
              className={inputClass(false, "min-w-0 flex-1")}
            />
            <button type="button" onClick={handleCopy} className={primaryButton}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
          <ShareButtons url={url} optimization={optimization} />
          <p role="status" className="sr-only">
            {copied ? "Link copied to your clipboard." : ""}
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleCreate}
          disabled={pending}
          className={`${primaryButton} w-full`}
        >
          {pending ? "Creating link" : "Create link"}
        </button>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
