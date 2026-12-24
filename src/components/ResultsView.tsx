"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import Dialog from "@/components/Dialog";
import MeterlineForm from "@/components/MeterlineForm";
import Notice from "@/components/Notice";
import PriceDropSignup from "@/components/PriceDropSignup";
import SaveReportForm from "@/components/SaveReportForm";
import ShareReport from "@/components/ShareReport";
import { EditIcon, MailIcon, ShareIcon } from "@/components/icons";
import Assumptions from "@/components/report/Assumptions";
import BillWaterfall from "@/components/report/BillWaterfall";
import LineBreakdown from "@/components/report/LineBreakdown";
import ReportHeadline from "@/components/report/ReportHeadline";
import { primaryButton, quietButton, secondaryButton } from "@/components/ui";
import type { WorkloadLine } from "@/lib/types";
import { validateDraft } from "@/lib/workload/form";
import { formatUsd, formatUsdHeadline } from "@/lib/workload/labels";
import { buildWorkloadReport, savingsBand } from "@/lib/workload/report";
import {
  DRAFT_STORAGE_KEY,
  getBrowserStorage,
  parseStoredDraft,
} from "@/lib/workload/storage";

/**
 * Next keeps this page mounted but hidden after navigating away. Checking on
 * every (re)subscribe means an edited workload is never shown with old results.
 */
function subscribeToDraft(onChange: () => void) {
  onChange();
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readRawDraft(): string | null {
  try {
    return getBrowserStorage()?.getItem(DRAFT_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

const getServerDraft = () => undefined;

/**
 * Results read the saved workload only after hydration, so server markup and
 * the first client render match. Corrupted storage simply lands on the
 * friendly empty state.
 */
export default function ResultsView() {
  const raw = useSyncExternalStore<string | null | undefined>(
    subscribeToDraft,
    readRawDraft,
    getServerDraft,
  );
  if (raw === undefined) return <ResultsLoading />;

  const draft = parseStoredDraft(raw);
  if (!draft) {
    return (
      <Notice
        title="No estimate yet"
        body="Describe what you run, or open an example, to see your savings."
        action="Start an estimate"
      />
    );
  }
  const { workload } = validateDraft(draft);
  if (!workload) {
    return (
      <Notice
        title="Some numbers are missing"
        body="We don’t calculate from partial data. Fix the form and your savings will show here."
        href="/#numbers"
        action="Fix the form"
      />
    );
  }
  // Keyed by content, so a new workload never inherits an old share link.
  return <ResultsReport key={raw} workload={workload} />;
}

function ResultsLoading() {
  return (
    <div role="status" aria-live="polite" className="min-h-[60svh]">
      <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink-soft sm:text-6xl">
        Loading your estimate
      </h1>
    </div>
  );
}

type OpenDialog = "share" | "email" | "meterline" | null;

function ResultsReport({ workload }: { workload: { lines: WorkloadLine[] } }) {
  const [reportId, setReportId] = useState<string>();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const { optimization, lines } = useMemo(
    () => buildWorkloadReport(workload),
    [workload],
  );
  const band = savingsBand(
    optimization.baselineMonthlyUsd,
    optimization.totalSavingsUsd,
  );
  const worthActing = band === "material" || band === "large";
  const committedUsd =
    optimization.levers.find((lever) => lever.lever === "committed")
      ?.savingsUsd ?? 0;
  const close = () => setDialog(null);

  return (
    <div className="space-y-14">
      <div className="space-y-10">
        <ReportHeadline optimization={optimization}>
          <button
            type="button"
            onClick={() => setDialog("share")}
            className={primaryButton}
          >
            <ShareIcon />
            Share
          </button>
          {worthActing ? (
            <button
              type="button"
              onClick={() => setDialog("email")}
              className={secondaryButton}
            >
              <MailIcon />
              Email
            </button>
          ) : null}
          <Link href="/#numbers" className={`${quietButton} px-3`}>
            <EditIcon />
            Edit
          </Link>
        </ReportHeadline>
        <BillWaterfall optimization={optimization} />
      </div>

      {optimization.showMeterlineCta ? (
        <section
          aria-labelledby="meterline-heading"
          className="flex flex-col gap-4 rounded-2xl bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div>
            <h2
              id="meterline-heading"
              className="text-lg font-semibold tracking-tight"
            >
              Get help capturing this{" "}
              {formatUsdHeadline(optimization.totalSavingsUsd)} a month
            </h2>
            <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">
              Meterline routes requests and sells committed capacity. We assume
              20% off, worth {formatUsd(committedUsd)} here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDialog("meterline")}
            className={primaryButton}
          >
            Talk to Meterline
          </button>
        </section>
      ) : null}

      <LineBreakdown lines={lines} />

      {!worthActing ? (
        <PriceDropSignup workload={workload} reportId={reportId} />
      ) : null}

      <Assumptions />

      <Dialog
        open={dialog === "share"}
        onClose={close}
        title="Share this estimate"
        description="Anyone with the link sees the workload and savings, never your contact details."
      >
        <ShareReport
          workload={workload}
          optimization={optimization}
          onReportCreated={setReportId}
        />
      </Dialog>
      <Dialog
        open={dialog === "email"}
        onClose={close}
        title="Email me this report"
        description="Get a link you can reopen or forward."
      >
        <SaveReportForm workload={workload} reportId={reportId} />
      </Dialog>
      <Dialog
        open={dialog === "meterline"}
        onClose={close}
        title="Talk to Meterline"
      >
        <MeterlineForm workload={workload} reportId={reportId} />
      </Dialog>
    </div>
  );
}
