"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { correctionCategories, prepareCorrection, type CorrectionDraft, type CorrectionErrors } from "@/lib/correction-report";

import { hasControlCharacters } from "@/lib/source-display";

export function CorrectionComposer() {
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<CorrectionDraft | null>(null);
  const [errors, setErrors] = useState<CorrectionErrors>({});
  const [copyState, setCopyState] = useState<"copied" | "unavailable" | null>(null);
  const preview = useRef<HTMLHeadingElement>(null);
  const recordInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const record = new URL(window.location.href).searchParams.get("record");
    if (record && record.length <= 120 && !hasControlCharacters(record) && recordInput.current) recordInput.current.value = record;
    setReady(true);
  }, []);
  useEffect(() => { if (draft) preview.current?.focus(); }, [draft]);

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, values = new FormData(form);
    const result = prepareCorrection({record: String(values.get("record") ?? ""), category: String(values.get("category") ?? ""), description: String(values.get("description") ?? ""), sourceUrl: String(values.get("sourceUrl") ?? "")});
    setCopyState(null);
    if (result.ok) { setErrors({}); setDraft(result.draft); }
    else {
      setDraft(null); setErrors(result.errors);
      const firstField = Object.keys(result.errors)[0];
      requestAnimationFrame(() => { const input = form.elements.namedItem(firstField); if (input instanceof HTMLElement) input.focus(); });
    }
  }
  const reportText = draft ? `To: admin@cfbapex.com\nSubject: ${draft.subject}\n\n${draft.body}` : "";
  async function copyReport() {
    try { if (!navigator.clipboard) throw new Error("Clipboard unavailable"); await navigator.clipboard.writeText(reportText); setCopyState("copied"); }
    catch { setCopyState("unavailable"); }
  }
  return <>
    <form className="correction-form content-section" noValidate onSubmit={prepare} onChange={() => {setDraft(null); setErrors({}); setCopyState(null);}}>
      <label htmlFor="correction-record">Page URL or record ID<input id="correction-record" ref={recordInput} name="record" required maxLength={120} placeholder="https://cfbapex.com/scores" aria-invalid={Boolean(errors.record)} aria-describedby={errors.record ? "correction-record-error" : undefined} /></label>
      {errors.record && <p id="correction-record-error" role="alert">{errors.record}</p>}
      <label htmlFor="correction-category">Issue category<select id="correction-category" name="category" aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? "correction-category-error" : undefined}>{correctionCategories.map(category => <option key={category}>{category}</option>)}</select></label>
      {errors.category && <p id="correction-category-error" role="alert">{errors.category}</p>}
      <label htmlFor="correction-description">What should we review?<textarea id="correction-description" name="description" required minLength={20} maxLength={1200} placeholder="Describe the discrepancy and include a public source when possible." aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "correction-description-error" : undefined} /></label>
      {errors.description && <p id="correction-description-error" role="alert">{errors.description}</p>}
      <label htmlFor="correction-source">Public source URL (optional)<input id="correction-source" name="sourceUrl" type="url" maxLength={2048} placeholder="https://..." aria-invalid={Boolean(errors.sourceUrl)} aria-describedby={errors.sourceUrl ? "correction-source-error" : undefined} /></label>
      {errors.sourceUrl && <p id="correction-source-error" role="alert">{errors.sourceUrl}</p>}
      <p>Use public sources and omit private personal information. You can also email <a href="mailto:admin@cfbapex.com">admin@cfbapex.com</a>.</p>
      <button className="button button--gold" type="submit" disabled={!ready}>Prepare correction email</button>
      <noscript><p>Email your correction to <a href="mailto:admin@cfbapex.com">admin@cfbapex.com</a>.</p></noscript>
    </form>
    {draft && <section className="content-section" aria-labelledby="correction-preview-title">
      <h2 id="correction-preview-title" ref={preview} tabIndex={-1}>Review your email draft</h2>
      <p>Your email app will open a draft. Send it there to deliver the report.</p>
      <label htmlFor="correction-preview">Report text<textarea id="correction-preview" className="w-full text-sm" readOnly rows={12} value={reportText} /></label>
      <div className="dialog-actions"><a className="button button--gold" href={draft.href}>Open email draft</a><button className="button button--ghost" type="button" onClick={copyReport}>Copy report text</button></div>
      <p role="status" aria-live="polite">{copyState === "copied" ? "Report text copied." : copyState === "unavailable" ? "Copy is unavailable. Select the report text above to copy it." : "The draft is ready for you to review."}</p>
    </section>}
  </>;
}
