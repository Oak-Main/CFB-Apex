import { ACCOUNT, currentDeployment, requireThat, targetFor, UUID, SHA } from './policy.mjs';

export function cloudflare(target, token, fetcher = fetch) {
  const worker = targetFor(target).worker;
  requireThat(typeof token === 'string' && token.length > 20, 'HOLD_PROVIDER_CREDENTIAL');
  const base = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/workers/scripts/${worker}`;
  async function request(path, init = {}) {
    const response = await fetcher(base + path, {...init, redirect: 'error', signal: AbortSignal.timeout(30000), headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'}});
    requireThat(response.ok, `HOLD_PROVIDER_HTTP_${response.status}`);
    const body = await response.json();
    requireThat(body.success === true && Array.isArray(body.errors) && body.errors.length === 0, 'HOLD_PROVIDER_ERROR');
    return body;
  }
  return {
    async current() { return currentDeployment(await request('/deployments?page=1&per_page=100'), {accountId: ACCOUNT, target, worker, page: 1, filtered: false}); },
    async promoteOnce(versionId, {intentCommit, operationId}) {
      requireThat(UUID.test(versionId) && SHA.test(intentCommit) && typeof operationId === 'string' && /^[1-9]\d*:[1-9]\d*:(site|data-api)$/.test(operationId) && operationId.endsWith(`:${target}`), 'HOLD_UPLOAD_IDENTITY');
      // No force flag and no network retry. A timeout leaves the durable intent open.
      const body = await request('/deployments', {method: 'POST', body: JSON.stringify({strategy: 'percentage', versions: [{version_id: versionId, percentage: 100}], annotations: {'workers/message': `CFB Apex ${operationId} intent:${intentCommit}`}})});
      requireThat(UUID.test(body.result?.id), 'HOLD_AMBIGUOUS_PROMOTION');
      return body.result.id;
    },
  };
}
