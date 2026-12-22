import { z } from "zod";
import { StrictWorkloadSchema } from "../schemas";

export const LEAD_KINDS = ["meterline", "price_drop"] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Shared by the client forms and the server schemas. */
export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= 254 &&
    !/[\r\n]/.test(trimmed) &&
    EMAIL_PATTERN.test(trimmed)
  );
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

export const LeadRequestSchema = z.strictObject({
  kind: z.enum(LEAD_KINDS),
  email: z
    .string()
    .trim()
    .max(254)
    .refine(isValidEmail, "Enter a valid email address."),
  name: optionalText(100),
  company: optionalText(120),
  message: optionalText(1000),
  workload: StrictWorkloadSchema,
  // Optional link to a previously created public report. Public report data
  // never contains lead/contact fields, and leads never contain report data
  // beyond this id.
  reportId: z
    .string()
    .regex(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      "Invalid report id.",
    )
    .optional(),
});

export type LeadRequest = z.infer<typeof LeadRequestSchema>;

export const ReportRequestSchema = z.strictObject({
  workload: StrictWorkloadSchema,
});

export type ReportRequest = z.infer<typeof ReportRequestSchema>;

const REPORT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidReportId(value: string): boolean {
  return REPORT_ID_PATTERN.test(value);
}
