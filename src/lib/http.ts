/**
 * Lớp gọi API của novel-platform (cùng origin với SPA).
 * Phiên đăng nhập là cookie; mọi request ghi gửi kèm X-XSRF-TOKEN đọc từ cookie
 * XSRF-TOKEN mà Laravel đặt cho các response có session.
 */

/** Lỗi có mã HTTP để UI phân biệt 401 / 403 / 404 / 409 / 429. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function xsrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-XSRF-TOKEN'] = xsrfToken();

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const message =
      (data as { message?: string } | null)?.message ?? defaultMessage(res.status);
    throw new ApiError(res.status, message);
  }
  return data as T;
}

/** GET trả null khi 404 (tiện cho "maybeSingle"). */
export async function apiMaybe<T>(path: string): Promise<T | null> {
  try {
    return await api<T>('GET', path);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') out.set(k, String(v));
  }
  const s = out.toString();
  return s ? `?${s}` : '';
}

function defaultMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Cần đăng nhập.';
    case 403:
      return 'Không có quyền thực hiện thao tác này.';
    case 404:
      return 'Không tìm thấy.';
    case 419:
      return 'Phiên làm việc đã hết hạn. Tải lại trang rồi thử lại.';
    case 429:
      return 'Bạn thao tác quá nhanh. Nghỉ một chút rồi thử lại nhé.';
    default:
      return 'Có lỗi xảy ra. Vui lòng thử lại.';
  }
}
