export class CloudBaseApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'CloudBaseApiError';
    this.status = status;
    this.details = details;
  }
}

export class CloudBaseDatabase {
  constructor({ envId, apiKey, fetchImpl = globalThis.fetch }) {
    if (!envId) throw new Error('CLOUDBASE_ENV_ID is required');
    if (!apiKey) throw new Error('CLOUDBASE_API_KEY is required');
    if (typeof fetchImpl !== 'function') throw new Error('A Fetch API implementation is required');

    this.endpoint =
      'https://' + envId + '.api.tcloudbasegateway.com/v1/rdb/rest/rpc/tree_api';
    this.apiKey = apiKey;
    this.fetchImpl = fetchImpl;
  }

  async call(action, payload = {}) {
    let response;
    try {
      response = await this.fetchImpl(this.endpoint, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + this.apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ p_action: action, p_payload: payload })
      });
    } catch (error) {
      throw new CloudBaseApiError('CloudBase PostgreSQL network request failed', 503, {
        cause: error?.message
      });
    }

    const raw = await response.text();
    let body = null;
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        throw new CloudBaseApiError('CloudBase PostgreSQL returned invalid JSON', response.status);
      }
    }

    if (!response.ok) {
      throw new CloudBaseApiError(
        'CloudBase PostgreSQL request failed',
        response.status,
        body
      );
    }

    // PostgREST returns the JSON value produced by the function directly.
    if (Array.isArray(body) && body.length === 1) return body[0];
    return body;
  }
}
