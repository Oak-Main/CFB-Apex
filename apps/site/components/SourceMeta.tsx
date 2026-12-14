import type { Provenance } from "@/lib/types";
import { recordedDateLabel, sourceHref, sourceUseLabels, verificationLabels } from "@/lib/source-display";

export function SourceMeta({ provenance, compact = false }: { provenance: Provenance; compact?: boolean }) {
  const href = sourceHref(provenance.sourceUrl);
  return <details className="source-details">
    <summary><span className="data-dot" aria-hidden="true" />{compact ? "Source" : "Source & freshness"}</summary>
    <div className="source-details__body">
      <div><span>Provider</span><strong>{provenance.provider}</strong></div>
      <div><span>Record as of</span><strong>{recordedDateLabel(provenance.sourceAsOf)}</strong></div>
      <div><span>Check recorded</span><strong>{recordedDateLabel(provenance.verifiedAt)}</strong></div>
      <div><span>Verification</span><strong>{verificationLabels[provenance.verificationStatus] ?? "Not published"}</strong></div>
      <div><span>Source use</span><strong>{sourceUseLabels[provenance.licenseClass] ?? "Not published"}</strong></div>
      {href && <div><span>Cited source</span><a href={href}>Open source</a></div>}
      {provenance.modelVersion && <div><span>Model</span><strong>{provenance.modelVersion}</strong></div>}
    </div>
    <p className="fine-print"><a href="/methodology#dates">How to read these dates</a></p>
  </details>;
}
