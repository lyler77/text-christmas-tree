const DEFAULT_API_BASE_URL = 'https://1541904695-bzcnu7f3h8.ap-shanghai.tencentscf.com';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest(path, { method = 'GET', token, body, signal } = {}) {
  let response;
  try {
    response = await fetch(API_BASE_URL + path, {
      method,
      signal,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('暂时无法连接服务，请检查网络后重试', { code: 'NETWORK_ERROR' });
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError('服务返回了无法识别的数据', {
      status: response.status,
      code: 'INVALID_RESPONSE'
    });
  }

  if (!response.ok || payload?.ok !== true) {
    throw new ApiError(payload?.error?.message || '操作失败，请稍后重试', {
      status: response.status,
      code: payload?.error?.code || 'REQUEST_FAILED'
    });
  }
  return payload.data;
}

export const treeApi = {
  create: (input) => apiRequest('/api/trees', { method: 'POST', body: input }),
  getPublic: (publicId) => apiRequest('/api/trees/' + encodeURIComponent(publicId)),
  createWish: (publicId, input) => apiRequest('/api/trees/' + encodeURIComponent(publicId) + '/wishes', {
    method: 'POST',
    body: input
  }),
  manage: (publicId, token) => apiRequest('/api/trees/' + encodeURIComponent(publicId) + '/manage', { token }),
  read: (publicId, token) => apiRequest('/api/trees/' + encodeURIComponent(publicId) + '/read', { token }),
  markRead: (publicId, wishId, token) => apiRequest(
    '/api/trees/' + encodeURIComponent(publicId) + '/read/' + encodeURIComponent(wishId),
    { method: 'PATCH', token }
  ),
  deleteWish: (publicId, wishId, token) => apiRequest(
    '/api/trees/' + encodeURIComponent(publicId) + '/wishes/' + encodeURIComponent(wishId),
    { method: 'DELETE', token }
  ),
  updateSettings: (publicId, token, acceptingWishes) => apiRequest(
    '/api/trees/' + encodeURIComponent(publicId) + '/settings',
    { method: 'PATCH', token, body: { acceptingWishes } }
  )
};

export function readEntryContext() {
  const params = new URLSearchParams(window.location.search);
  const publicId = params.get('tree');
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const managerToken = fragment.get('manage');
  const readerToken = fragment.get('read');

  if (managerToken || readerToken) {
    const role = managerToken ? 'manage' : 'read';
    const token = managerToken || readerToken;
    if (publicId && token) {
      try {
        sessionStorage.setItem('tct:' + role + ':' + publicId, token);
      } catch {
        // The current page can still use the token even if session storage is unavailable.
      }
    }
    params.set('access', role);
    history.replaceState(null, '', window.location.pathname + '?' + params.toString());
    return { publicId, role, token };
  }

  const accessRole = params.get('access');
  if (publicId && (accessRole === 'manage' || accessRole === 'read')) {
    try {
      const token = sessionStorage.getItem('tct:' + accessRole + ':' + publicId);
      if (token) return { publicId, role: accessRole, token };
    } catch {
      // Private browsing or storage restrictions should not block public access.
    }
  }
  return { publicId, role: 'public', token: null };
}

export function buildTreeUrl(publicId) {
  const url = new URL(window.location.href);
  url.search = '?tree=' + encodeURIComponent(publicId);
  url.hash = '';
  return url.toString();
}

export function buildCredentialUrl(publicId, role, token) {
  const url = new URL(buildTreeUrl(publicId));
  url.searchParams.set('access', role);
  return url.toString() + '#' + role + '=' + encodeURIComponent(token);
}
