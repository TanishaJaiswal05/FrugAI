import { ImageResponse } from "next/og";
import OgCard from "@/components/OgCard";
import { createDefaultDraft, validateDraft } from "@/lib/workload/form";
import { buildWorkloadReport } from "@/lib/workload/report";

export const alt =
  "FrugAI: find out how much your LLM bill can shrink with sourced list prices";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const { workload } = validateDraft(createDefaultDraft());
  const floor = workload
    ? 1 - buildWorkloadReport(workload).optimization.savingsPct
    : 1;
  return new ImageResponse(
    (
      <OgCard
        title="Your LLM bill has a floor. Find it."
        detail="Tell us what you run. See what it should cost."
        floor={floor}
      />
    ),
    { ...size },
  );
}
