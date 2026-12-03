import test from 'node:test';
import assert from 'node:assert/strict';
import { CloudBaseDatabase, CloudBaseApiError } from '../src/cloudbase-db.js';

test('calls the CloudBase RPC endpoint with the service API key and action payload', async () => {
  let request;
  const db = new CloudBaseDatabase({
    envId: 'env-test',
    apiKey: 'server-only-key',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify({ status: 'healthy', database: 'connected' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  });

  const result = await db.call('health');

  assert.equal(
    request.url,
    'https://env-test.api.tcloudbasegateway.com/v1/rdb/rest/rpc/tree_api'
  );
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.Authorization, 'Bearer server-only-key');
  assert.deepEqual(JSON.parse(request.options.body), {
    p_action: 'health',
    p_payload: {}
  });
  assert.deepEqual(result, { status: 'healthy', database: 'connected' });
});

test('returns the single JSON value from a one-item PostgREST array', async () => {
  const db = new CloudBaseDatabase({
    envId: 'env-test',
    apiKey: 'key',
    fetchImpl: async () => new Response(JSON.stringify([{ ok: true }]), { status: 200 })
  });

  assert.deepEqual(await db.call('health'), { ok: true });
});

test('maps non-success HTTP responses to CloudBaseApiError', async () => {
  const db = new CloudBaseDatabase({
    envId: 'env-test',
    apiKey: 'key',
    fetchImpl: async () => new Response(JSON.stringify({ code: 'PERMISSION_DENIED' }), {
      status: 403
    })
  });

  await assert.rejects(
    db.call('health'),
    (error) => {
      assert.ok(error instanceof CloudBaseApiError);
      assert.equal(error.status, 403);
      assert.deepEqual(error.details, { code: 'PERMISSION_DENIED' });
      return true;
    }
  );
});

test('maps network failures to a service-unavailable error', async () => {
  const db = new CloudBaseDatabase({
    envId: 'env-test',
    apiKey: 'key',
    fetchImpl: async () => { throw new Error('offline'); }
  });

  await assert.rejects(
    db.call('health'),
    (error) => error instanceof CloudBaseApiError && error.status === 503
  );
});

test('requires both the environment id and server API key', () => {
  assert.throws(() => new CloudBaseDatabase({ apiKey: 'key' }), /CLOUDBASE_ENV_ID/);
  assert.throws(() => new CloudBaseDatabase({ envId: 'env-test' }), /CLOUDBASE_API_KEY/);
});
