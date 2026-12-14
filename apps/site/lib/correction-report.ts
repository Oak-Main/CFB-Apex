import { hasControlCharacters, sourceHref } from "./source-display.ts";

export const correctionCategories = ["Score or schedule", "Roster or transfer", "Contract or coach", "Stadium guide", "Source or rights", "Other"] as const;
export interface CorrectionFields { record: string; category: string; description: string; sourceUrl: string }
export interface CorrectionDraft { subject: string; body: string; href: string }
export type CorrectionErrors = Partial<Record<keyof CorrectionFields, string>>;

export function prepareCorrection(fields: CorrectionFields): { ok: true; draft: CorrectionDraft } | { ok: false; errors: CorrectionErrors } {
  const record = fields.record.trim(), category = fields.category.trim();
  const description = fields.description.replace(/\r\n?/g, "\n").trim();
  const inputSource = fields.sourceUrl.trim(), source = inputSource ? sourceHref(inputSource) : null;
  const errors: CorrectionErrors = {};
  if (!record || record.length > 120 || hasControlCharacters(record)) errors.record = "Enter a page URL or record ID of 1–120 characters.";
  if (!correctionCategories.some(value => value === category)) errors.category = "Choose an issue category.";
  if (description.length < 20 || description.length > 1200) errors.description = "Describe the issue in 20–1,200 characters.";
  if (inputSource && (!source || inputSource.length > 2048)) errors.sourceUrl = "Use a complete http or https source URL without login details.";
  if (Object.keys(errors).length) return {ok: false, errors};
  const subject = "CFB Apex correction: " + record;
  const body = [`Page or record: ${record}`, `Category: ${category}`, "", "What should be reviewed:", description, "", `Public source: ${source ?? "Not supplied"}`].join("\n");
  try {
    return {ok: true, draft: {subject, body, href: `mailto:admin@cfbapex.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}};
  } catch { return {ok: false, errors: {description: "Remove invalid text characters and try again."}}; }
}
