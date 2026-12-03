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
  hashRateLimitKey,
  verifyOwnerToken
} from './security.js';

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function sendError(res, status, code, message) {
  return res.status(status).json({ ok: false, error: { code, message } });
}

async function consumeRateLimit(pool, bucketKey, limit, windowSeconds) {
  const sql = [
    'INSERT INTO rate_limit_buckets (bucket_key, window_started_at, request_count)',
    'VALUES ($1, NOW(), 1)',
    'ON CONFLICT (bucket_key) DO UPDATE SET',
    'request_count = CASE WHEN rate_limit_buckets.window_started_at <= NOW() - ($2 * INTERVAL \'1 second\') THEN 1 ELSE rate_limit_buckets.request_count + 1 END,',
    'window_started_at = CASE WHEN rate_limit_buckets.window_started_at <= NOW() - ($2 * INTERVAL \'1 second\') THEN NOW() ELSE rate_limit_buckets.window_started_at END',
    'RETURNING request_count'
  ].join(' ');
  const result = await pool.query(sql, [bucketKey, windowSeconds]);
  return result.rows[0].request_count <= limit;
}

function getClientKey(req, secret) {
  return hashRateLimitKey(req.ip || req.socket.remoteAddress || 'unknown', secret);
}

export function createApp({ pool, allowedOrigins = [], rateLimitSecret }) {
  if (!pool) throw new Error('A PostgreSQL pool is required');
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
    await pool.query('SELECT 1');
    res.json({ ok: true, data: { status: 'healthy', database: 'connected' } });
  }));

  app.post('/api/trees', asyncRoute(async (req, res) => {
    const ipKey = getClientKey(req, rateLimitSecret);
    const allowed = await consumeRateLimit(pool, 'create:' + ipKey, 5, 3600);
    if (!allowed) return sendError(res, 429, 'RATE_LIMITED', '创建太频繁，请稍后再试');

    const input = validateCreateTree(req.body);
    const ownerToken = createOwnerToken();
    // In collect mode the creator is also the reader. Gift trees use a separate
    // read-only token for the recipient so the organizer cannot spoil the surprise.
    const readerToken = input.mode === 'collect' ? ownerToken : createOwnerToken();
    const ownerTokenHash = hashOwnerToken(ownerToken);
    const readerTokenHash = hashOwnerToken(readerToken);
    const publicId = createPublicId();
    const result = await pool.query(
      'INSERT INTO trees (public_id, title, mode, recipient_name, theme, owner_token_hash, reader_token_hash) ' +
      'VALUES ($1, $2, $3, $4, $5, $6, $7) ' +
      'RETURNING id, public_id, title, mode, recipient_name, theme, accepting_wishes, created_at',
      [publicId, input.title, input.mode, input.recipientName, input.theme, ownerTokenHash, readerTokenHash]
    );
    const tree = result.rows[0];

    return res.status(201).json({
      ok: true,
      data: {
        tree: {
          id: tree.id,
          publicId: tree.public_id,
          title: tree.title,
          mode: tree.mode,
          recipientName: tree.recipient_name,
          theme: tree.theme,
          acceptingWishes: tree.accepting_wishes,
          createdAt: tree.created_at
        },
        ownerToken,
        readerToken
      }
    });
  }));

  app.get('/api/trees/:publicId', asyncRoute(async (req, res) => {
    const sql = [
      'SELECT t.id, t.public_id, t.title, t.mode, t.recipient_name, t.theme,',
      't.accepting_wishes, t.created_at, COUNT(w.id)::int AS wish_count,',
      'COALESCE(JSON_AGG(JSON_BUILD_OBJECT(',
      "'id', w.id, 'branchSlot', w.branch_slot, 'envelopeStyle', w.envelope_style",
      ') ORDER BY w.branch_slot) FILTER (WHERE w.id IS NOT NULL),',
      "'[]'::json) AS wishes",
      'FROM trees t LEFT JOIN wishes w ON w.tree_id = t.id AND w.status = \'active\'',
      'WHERE t.public_id = $1 GROUP BY t.id'
    ].join(' ');
    const result = await pool.query(sql, [req.params.publicId]);
    if (!result.rowCount) return sendError(res, 404, 'TREE_NOT_FOUND', '没有找到这棵圣诞树');

    const tree = result.rows[0];
    return res.json({
      ok: true,
      data: {
        tree: {
          id: tree.id,
          publicId: tree.public_id,
          title: tree.title,
          mode: tree.mode,
          recipientName: tree.recipient_name,
          theme: tree.theme,
          acceptingWishes: tree.accepting_wishes,
          wishCount: tree.wish_count,
          wishes: tree.wishes,
          createdAt: tree.created_at
        }
      }
    });
  }));

  app.post('/api/trees/:publicId/wishes', asyncRoute(async (req, res) => {
    const ipKey = getClientKey(req, rateLimitSecret);
    const allowed = await consumeRateLimit(
      pool, 'wish:' + req.params.publicId + ':' + ipKey, 5, 600
    );
    if (!allowed) return sendError(res, 429, 'RATE_LIMITED', '提交太频繁，请稍后再试');

    const input = validateCreateWish(req.body);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const treeResult = await client.query(
        'SELECT id, accepting_wishes, next_branch_slot FROM trees WHERE public_id = $1 FOR UPDATE',
        [req.params.publicId]
      );
      if (!treeResult.rowCount) {
        await client.query('ROLLBACK');
        return sendError(res, 404, 'TREE_NOT_FOUND', '没有找到这棵圣诞树');
      }
      const tree = treeResult.rows[0];
      if (!tree.accepting_wishes) {
        await client.query('ROLLBACK');
        return sendError(res, 403, 'WISHES_CLOSED', '这棵树暂时不收信了');
      }
      if (tree.next_branch_slot >= MAX_WISHES_PER_TREE) {
        await client.query('ROLLBACK');
        return sendError(res, 409, 'TREE_FULL', '这棵树暂时挂满了祝福');
      }

      const branchSlot = tree.next_branch_slot;
      await client.query(
        'UPDATE trees SET next_branch_slot = next_branch_slot + 1, updated_at = NOW() WHERE id = $1',
        [tree.id]
      );
      const wishResult = await client.query(
        'INSERT INTO wishes (tree_id, sender_name, content, envelope_style, branch_slot) ' +
        'VALUES ($1, $2, $3, $4, $5) ' +
        'RETURNING id, sender_name, envelope_style, branch_slot, created_at',
        [tree.id, input.senderName, input.content, input.envelopeStyle, branchSlot]
      );
      await client.query('COMMIT');

      return res.status(201).json({
        ok: true,
        data: {
          wish: {
            id: wishResult.rows[0].id,
            senderName: wishResult.rows[0].sender_name,
            envelopeStyle: wishResult.rows[0].envelope_style,
            branchSlot: wishResult.rows[0].branch_slot,
            createdAt: wishResult.rows[0].created_at
          }
        }
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }));

  const requireOwner = asyncRoute(async (req, res, next) => {
    const match = req.get('authorization')?.match(/^Bearer\s+(.+)$/i);
    if (!match) return sendError(res, 401, 'MANAGER_AUTH_REQUIRED', '需要创建者管理凭证');
    const result = await pool.query(
      'SELECT id, owner_token_hash FROM trees WHERE public_id = $1',
      [req.params.publicId]
    );
    if (!result.rowCount) return sendError(res, 404, 'TREE_NOT_FOUND', '没有找到这棵圣诞树');
    if (!verifyOwnerToken(match[1], result.rows[0].owner_token_hash)) {
      return sendError(res, 403, 'MANAGER_AUTH_FAILED', '管理凭证无效');
    }
    req.treeId = result.rows[0].id;
    next();
  });

  const requireReader = asyncRoute(async (req, res, next) => {
    const match = req.get('authorization')?.match(/^Bearer\s+(.+)$/i);
    if (!match) return sendError(res, 401, 'READER_AUTH_REQUIRED', '需要收件人阅读凭证');
    const result = await pool.query(
      'SELECT id, reader_token_hash FROM trees WHERE public_id = $1',
      [req.params.publicId]
    );
    if (!result.rowCount) return sendError(res, 404, 'TREE_NOT_FOUND', '没有找到这棵圣诞树');
    if (!verifyOwnerToken(match[1], result.rows[0].reader_token_hash)) {
      return sendError(res, 403, 'READER_AUTH_FAILED', '阅读凭证无效');
    }
    req.treeId = result.rows[0].id;
    next();
  });

  app.get('/api/trees/:publicId/manage', requireOwner, asyncRoute(async (req, res) => {
    const results = await Promise.all([
      pool.query(
        'SELECT id, public_id, title, mode, recipient_name, theme, accepting_wishes, created_at ' +
        'FROM trees WHERE id = $1',
        [req.treeId]
      ),
      pool.query(
        'SELECT id, sender_name, envelope_style, branch_slot, is_read, created_at ' +
        'FROM wishes WHERE tree_id = $1 AND status = \'active\' ORDER BY created_at DESC',
        [req.treeId]
      )
    ]);
    const tree = results[0].rows[0];
    return res.json({
      ok: true,
      data: {
        tree: {
          id: tree.id,
          publicId: tree.public_id,
          title: tree.title,
          mode: tree.mode,
          recipientName: tree.recipient_name,
          theme: tree.theme,
          acceptingWishes: tree.accepting_wishes,
          createdAt: tree.created_at
        },
        wishes: results[1].rows.map((wish) => ({
          id: wish.id,
          senderName: wish.sender_name,
          envelopeStyle: wish.envelope_style,
          branchSlot: wish.branch_slot,
          isRead: wish.is_read,
          createdAt: wish.created_at
        }))
      }
    });
  }));

  app.get('/api/trees/:publicId/read', requireReader, asyncRoute(async (req, res) => {
    const result = await pool.query(
      'SELECT id, sender_name, content, envelope_style, branch_slot, is_read, created_at ' +
      'FROM wishes WHERE tree_id = $1 AND status = \'active\' ORDER BY branch_slot',
      [req.treeId]
    );
    return res.json({
      ok: true,
      data: {
        wishes: result.rows.map((wish) => ({
          id: wish.id,
          senderName: wish.sender_name,
          content: wish.content,
          envelopeStyle: wish.envelope_style,
          branchSlot: wish.branch_slot,
          isRead: wish.is_read,
          createdAt: wish.created_at
        }))
      }
    });
  }));

  app.patch('/api/trees/:publicId/read/:wishId', requireReader, asyncRoute(async (req, res) => {
    const result = await pool.query(
      'UPDATE wishes SET is_read = TRUE WHERE id = $1 AND tree_id = $2 AND status = \'active\' RETURNING id',
      [req.params.wishId, req.treeId]
    );
    if (!result.rowCount) return sendError(res, 404, 'WISH_NOT_FOUND', '没有找到这封信');
    return res.json({ ok: true, data: { wishId: result.rows[0].id, isRead: true } });
  }));

  app.delete('/api/trees/:publicId/wishes/:wishId', requireOwner, asyncRoute(async (req, res) => {
    const result = await pool.query(
      'UPDATE wishes SET status = \'deleted\' WHERE id = $1 AND tree_id = $2 AND status = \'active\' RETURNING id',
      [req.params.wishId, req.treeId]
    );
    if (!result.rowCount) return sendError(res, 404, 'WISH_NOT_FOUND', '没有找到这封信');
    return res.json({ ok: true, data: { wishId: result.rows[0].id, deleted: true } });
  }));

  app.patch('/api/trees/:publicId/settings', requireOwner, asyncRoute(async (req, res) => {
    const input = validateTreeSettings(req.body);
    const result = await pool.query(
      'UPDATE trees SET accepting_wishes = $1, updated_at = NOW() WHERE id = $2 RETURNING accepting_wishes',
      [input.acceptingWishes, req.treeId]
    );
    return res.json({ ok: true, data: { acceptingWishes: result.rows[0].accepting_wishes } });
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
