import { annualSavingsUsd } from "./report";
import { formatUsd } from "./labels";

interface ShareNumbers {
  baselineMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  totalSavingsUsd: number;
}

/** Post text for a shared report. Below $50/month it does not claim a win. */
export function shareText(numbers: ShareNumbers): string {
  if (numbers.totalSavingsUsd < 50) {
    return `I checked our LLM bill with FrugAI: ${formatUsd(numbers.baselineMonthlyUsd)}/month, and there is little left to cut.`;
  }
  return `Our LLM bill could go from ${formatUsd(numbers.baselineMonthlyUsd)} to ${formatUsd(numbers.optimizedMonthlyUsd)} a month, about ${formatUsd(annualSavingsUsd(numbers.totalSavingsUsd))} a year. Full breakdown:`;
}

export function shareLinks(url: string, numbers: ShareNumbers) {
  const x = new URLSearchParams({ text: shareText(numbers), url });
  const linkedIn = new URLSearchParams({ url });
  return {
    x: `https://x.com/intent/post?${x}`,
    linkedIn: `https://www.linkedin.com/sharing/share-offsite/?${linkedIn}`,
  };
}
