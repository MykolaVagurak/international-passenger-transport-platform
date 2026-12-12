const API_BASE = import.meta.env.VITE_API_URL || '/api';

let activeUserId: string = 'user-passenger-1';

export function setApiUserId(userId: string) {
  activeUserId = userId;
}

export function getApiUserId(): string {
  return activeUserId;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (activeUserId) {
    headers.set('X-User-Id', activeUserId);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const errObj = (data && typeof data === 'object' ? data : {}) as {
      error?: string;
      details?: unknown;
    };
    throw new ApiError(
      response.status,
      errObj.error || `Помилка запиту (${response.status})`,
      errObj.details
    );
  }

  return data as T;
}
