import { decideRelease, matchProduction, requireThat, singleVersion } from './policy.mjs';

/** IO is injected. A promotion request is never retried, including after cancellation. */
export async function releaseFlow(io, context) {
  const evidence = await io.readEvidence();
  const candidate = context.candidate;
  const first = await io.readProvider();
  const decision = decideRelease({active: first, evidence, candidate, mainSha: await io.readMain(), lineage: await io.isAncestor(evidence.sourceSha, candidate.sourceSha), writerControlled: await io.writerControlled()});
  if (decision === 'NOOP') return {decision};
  const versionId = await io.uploadInactive(candidate);
  const intent = await io.persistIntent({candidate, evidence, versionId, before: first});
  requireThat(intent?.durable === true, 'HOLD_INTENT_NOT_DURABLE');
  // Anything after persistence but before promotion may fail. Leave the intent unresolved.
  // This deliberately sacrifices availability rather than guessing whether a POST was sent.
  requireThat(await io.readMain() === candidate.sourceSha, 'HOLD_STALE_CANDIDATE');
  requireThat(await io.writerControlled() === true, 'HOLD_UNCONTROLLED_WRITER');
  matchProduction(await io.readProvider(), evidence.expected);
  await io.confirmIntent(intent);
  const deploymentId = await io.promoteOnce(versionId);
  const after = await io.readProvider();
  requireThat(after.id === deploymentId && singleVersion(after) === versionId, 'HOLD_POSTFLIGHT_IDENTITY');
  await io.verifyPublic(candidate);
  matchProduction(await io.readProvider(), {deploymentId, versionId});
  requireThat((await io.persistReceipt({candidate, intent, deploymentId, versionId}))?.durable === true, 'HOLD_RECEIPT_NOT_DURABLE');
  return {decision: 'PROMOTED', deploymentId, versionId};
}
