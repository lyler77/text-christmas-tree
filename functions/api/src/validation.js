export const MAX_WISHES_PER_TREE = 24;

const THEMES = new Set(['forest', 'cabin', 'square']);
const MODES = new Set(['collect', 'gift']);
export const ENVELOPE_STYLES = new Set([
  'classic-red', 'champagne', 'pine', 'plum', 'kraft'
]);

export class InputError extends Error {
  constructor(message, code = 'INVALID_INPUT') {
    super(message);
    this.name = 'InputError';
    this.code = code;
  }
}

function readText(value, field, maxLength, { required = false } = {}) {
  if (value == null) {
    if (required) throw new InputError(field + '不能为空');
    return null;
  }
  if (typeof value !== 'string') throw new InputError(field + '格式不正确');
  const normalized = value.trim();
  if (required && !normalized) throw new InputError(field + '不能为空');
  if (normalized.length > maxLength) {
    throw new InputError(field + '不能超过' + maxLength + '个字符');
  }
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(normalized)) {
    throw new InputError(field + '包含不支持的字符');
  }
  return normalized || null;
}

export function validateCreateTree(body = {}) {
  const title = readText(body.title, '树的名称', 80, { required: true });
  const mode = body.mode ?? 'collect';
  const theme = body.theme ?? 'forest';
  if (!MODES.has(mode)) throw new InputError('树的类型不正确');
  if (!THEMES.has(theme)) throw new InputError('主题不正确');
  const recipientName = readText(body.recipientName, '收件人称呼', 40);
  if (mode === 'gift' && !recipientName) {
    throw new InputError('赠送型圣诞树需要填写收件人称呼');
  }
  return { title, mode, theme, recipientName };
}

export function validateCreateWish(body = {}) {
  const senderName = readText(body.senderName, '署名', 40) || '一位朋友';
  const content = readText(body.content, '祝福内容', 1000, { required: true });
  const envelopeStyle = body.envelopeStyle ?? 'classic-red';
  if (!ENVELOPE_STYLES.has(envelopeStyle)) throw new InputError('信封样式不正确');
  return { senderName, content, envelopeStyle };
}

export function validateTreeSettings(body = {}) {
  if (typeof body.acceptingWishes !== 'boolean') {
    throw new InputError('收信状态必须是布尔值');
  }
  return { acceptingWishes: body.acceptingWishes };
}
