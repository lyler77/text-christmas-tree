import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { hashOwnerToken } from '../src/security.js';

async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const address = server.address();
  try {
    await run('http://127.0.0.1:' + address.port);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('create tree returns separate owner and reader credentials for gift mode', async () => {
  let received;
  const db = {
    async call(action, payload) {
      received = { action, payload };
      return {
        tree: {
          publicId: payload.publicId,
          title: payload.title,
          mode: payload.mode,
          recipientName: payload.recipientName,
          theme: payload.theme,
          acceptingWishes: true
        }
      };
    }
  };

  await withServer(createApp({ db, rateLimitSecret: 'test-secret' }), async (base) => {
    const response = await fetch(base + '/api/trees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '送给小林',
        mode: 'gift',
        recipientName: '小林',
        theme: 'forest'
      })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.ok, true);
    assert.ok(body.data.ownerToken);
    assert.ok(body.data.readerToken);
    assert.notEqual(body.data.ownerToken, body.data.readerToken);
    assert.equal(received.action, 'create_tree');
    assert.equal(received.payload.ownerTokenHash, hashOwnerToken(body.data.ownerToken));
    assert.equal(received.payload.readerTokenHash, hashOwnerToken(body.data.readerToken));
    assert.equal(received.payload.bucketKey.length, 64);
  });
});

test('management and reading endpoints require bearer credentials', async () => {
  let calls = 0;
  const db = {
    async call() {
      calls += 1;
      return {};
    }
  };

  await withServer(createApp({ db, rateLimitSecret: 'test-secret' }), async (base) => {
    const manage = await fetch(base + '/api/trees/tree123/manage');
    const read = await fetch(base + '/api/trees/tree123/read');

    assert.equal(manage.status, 401);
    assert.equal(read.status, 401);
    assert.equal(calls, 0);
  });
});

test('reader token hash is sent to the read RPC, not the plaintext token', async () => {
  const token = 'reader-secret-token';
  let received;
  const db = {
    async call(action, payload) {
      received = { action, payload };
      return { wishes: [{ id: 'wish-1', content: '祝你快乐' }] };
    }
  };

  await withServer(createApp({ db, rateLimitSecret: 'test-secret' }), async (base) => {
    const response = await fetch(base + '/api/trees/tree123/read', {
      headers: { Authorization: 'Bearer ' + token }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(received.action, 'read_tree');
    assert.equal(received.payload.tokenHash, hashOwnerToken(token));
    assert.notEqual(received.payload.tokenHash, token);
    assert.equal(body.data.wishes[0].content, '祝你快乐');
  });
});
