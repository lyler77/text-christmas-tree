import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
  MAX_WISHES_PER_TREE,
  InputError,
  validateCreateTree,
  validateCreateWish,
  validateTreeSettings
} from './validation.js';
import {
  createOwnerToken,
  createPublicId,
  hashOwnerToken,
  hashRateLimitKey
} from './security.js';

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function sendError(res, status, code, message) {
  return res.status(status).json({ ok: false, error: { code, message } });
}

function getBearerToken(req) {
  const match = req.get('authorization')?.match(/^Bearer\s+(.+)$/i);
  return match?.[1] || null;
}

const RPC_ERRORS = {
  TREE_NOT_FOUND: [404, '没有找到这棵圣诞树'],
  WISH_NOT_FOUND: [404, '没有找到这封信'],
  MANAGER_AUTH_FAILED: [403, '管理凭证无效'],
  READER_AUTH_FAILED: [403, '阅读凭证无效'],
  RATE_LIMITED: [429, '操作太频繁，请稍后再试'],
  WISHES_CLOSED: [403, '这棵树暂时不收信了'],
  TREE_FULL: [409, '这棵树暂时挂满了祝福'],
  INVALID_ID: [400, '请求标识格式不正确'],
  UNKNOWN_ACTION: [500, '服务暂时不可用，请稍后再试']
};

function respondRpcError(res, errorCode) {
  const [status, message] = RPC_ERRORS[errorCode] || RPC_ERRORS.UNKNOWN_ACTION;
  const code = errorCode === 'UNKNOWN_ACTION' ? 'INTERNAL_ERROR' : errorCode;
  return sendError(res, status, code, message);
}

export function createApp({ db, allowedOrigins = [], rateLimitSecret }) {
  if (!db || typeof db.call !== 'function') {
    throw new Error('A CloudBase database adapter is required');
  }
  if (!rateLimitSecret) throw new Error('RATE_LIMIT_SECRET is required');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const originSet = new Set(allowedOrigins);

  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || originSet.has(origin)) return callback(null, true);
      return callback(new Error('Origin not allowed'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400
  }));
  app.use(express.json({ limit: '12kb' }));

  app.get('/health', asyncRoute(async (_req, res) => {
    const result = await db.call('health');
    return res.json({ ok: true, data: result });
  }));

  app.post('/api/trees', asyncRoute(async (req, res) => {
    const input = validateCreateTree(req.body);
    const ownerToken = createOwnerToken();
    const readerToken = input.mode === 'collect' ? ownerToken : createOwnerToken();
    const publicId = createPublicId();
    const bucketKey = hashRateLimitKey(
      'create:' + (req.ip || req.socket.remoteAddress || 'unknown'),
      rateLimitSecret
    );

    const result = await db.call('create_tree', {
      bucketKey,
      publicId,
      title: input.title,
      mode: input.mode,
      recipientName: input.recipientName,
      theme: input.theme,
      ownerTokenHash: hashOwnerToken(ownerToken),
      readerTokenHash: hashOwnerToken(readerToken)
    });
    if (result?.error) return respondRpcError(res, result.error);

    return res.status(201).json({
      ok: true,
      data: {
        tree: result.tree,
        ownerToken,
        readerToken
      }
    });
  }));

  app.get('/api/trees/:publicId', asyncRoute(async (req, res) => {
    const result = await db.call('get_tree', { publicId: req.params.publicId });
    if (result?.error) return respondRpcError(res, result.error);
    return res.json({ ok: true, data: { tree: result.tree } });
  }));

  app.post('/api/trees/:publicId/wishes', asyncRoute(async (req, res) => {
    const input = validateCreateWish(req.body);
    const bucketKey = hashRateLimitKey(
      'wish:' + req.params.publicId + ':' + (req.ip || req.socket.remoteAddress || 'unknown'),
      rateLimitSecret
    );
    const result = await db.call('create_wish', {
      publicId: req.params.publicId,
      bucketKey,
      senderName: input.senderName,
      content: input.content,
      envelopeStyle: input.envelopeStyle
    });
    if (result?.error) return respondRpcError(res, result.error);
    return res.status(201).json({ ok: true, data: { wish: result.wish } });
  }));

  app.get('/api/trees/:publicId/manage', asyncRoute(async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return sendError(res, 401, 'MANAGER_AUTH_REQUIRED', '需要创建者管理凭证');

    const result = await db.call('manage_tree', {
      publicId: req.params.publicId,
      tokenHash: hashOwnerToken(token)
    });
    if (result?.error) return respondRpcError(res, result.error);
    return res.json({ ok: true, data: result });
  }));

  app.get('/api/trees/:publicId/read', asyncRoute(async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return sendError(res, 401, 'READER_AUTH_REQUIRED', '需要收件人阅读凭证');

    const result = await db.call('read_tree', {
      publicId: req.params.publicId,
      tokenHash: hashOwnerToken(token)
    });
    if (result?.error) return respondRpcError(res, result.error);
    return res.json({ ok: true, data: result });
  }));

  app.patch('/api/trees/:publicId/read/:wishId', asyncRoute(async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return sendError(res, 401, 'READER_AUTH_REQUIRED', '需要收件人阅读凭证');

    const result = await db.call('mark_read', {
      publicId: req.params.publicId,
      wishId: req.params.wishId,
      tokenHash: hashOwnerToken(token)
    });
    if (result?.error) return respondRpcError(res, result.error);
    return res.json({ ok: true, data: result });
  }));

  app.delete('/api/trees/:publicId/wishes/:wishId', asyncRoute(async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return sendError(res, 401, 'MANAGER_AUTH_REQUIRED', '需要创建者管理凭证');

    const result = await db.call('delete_wish', {
      publicId: req.params.publicId,
      wishId: req.params.wishId,
      tokenHash: hashOwnerToken(token)
    });
    if (result?.error) return respondRpcError(res, result.error);
    return res.json({ ok: true, data: result });
  }));

  app.patch('/api/trees/:publicId/settings', asyncRoute(async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return sendError(res, 401, 'MANAGER_AUTH_REQUIRED', '需要创建者管理凭证');

    const input = validateTreeSettings(req.body);
    const result = await db.call('update_settings', {
      publicId: req.params.publicId,
      tokenHash: hashOwnerToken(token),
      acceptingWishes: input.acceptingWishes
    });
    if (result?.error) return respondRpcError(res, result.error);
    return res.json({ ok: true, data: result });
  }));

  app.use((req, res) => sendError(res, 404, 'NOT_FOUND', '接口不存在'));

  app.use((error, _req, res, _next) => {
    if (error instanceof InputError) return sendError(res, 400, error.code, error.message);
    if (error?.type === 'entity.too.large') return sendError(res, 413, 'PAYLOAD_TOO_LARGE', '提交内容过大');
    if (error?.type === 'entity.parse.failed') return sendError(res, 400, 'INVALID_JSON', '请求内容不是有效 JSON');
    if (error.message === 'Origin not allowed') return sendError(res, 403, 'ORIGIN_NOT_ALLOWED', '当前来源不允许访问');
    console.error('API request failed:', error);
    return sendError(res, 500, 'INTERNAL_ERROR', '服务暂时不可用，请稍后再试');
  });

  return app;
}
