import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { resolveMediaUrl } from '../constants/lostNFound';
import {
  mapHttpError,
  NetworkException,
  UnauthorizedException,
  ValidationException,
} from './errors';
import { ReadCacheStorage } from './storage';

const RAW_BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL ||
  process.env.EXPO_PUBLIC_API_URL ||
  'https://api-lnf.vercel.app/api';

export const API_BASE_URL = RAW_BACKEND_URL.replace(/\/+$/, '');
export const BASE_ORIGIN = API_BASE_URL.replace(/\/api$/i, '');
export const WS_CHAT_URL =
  process.env.EXPO_PUBLIC_WS_URL ||
  `${BASE_ORIGIN.replace(/^http/i, 'ws')}/ws/chat`;

const REQUEST_TIMEOUT_MS = 15000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const TARGET_COMPRESSED_BYTES = 500 * 1024;

let onUnauthorizedHandler = null;
export function setUnauthorizedListener(fn) {
  onUnauthorizedHandler = fn;
}

function buildUrl(endpoint, isRoot = false) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${isRoot ? BASE_ORIGIN : API_BASE_URL}${path}`;
}

export async function apiRequest(endpoint, options = {}, token = null, config = {}) {
  const { isRoot = false, idempotencyKey = null, skipUnauthorizedHook = false } = config;
  const method = (options.method || 'GET').toUpperCase();
  const url = buildUrl(endpoint, isRoot);

  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {}),
    ...options.headers,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res;
  try {
    res = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'omit',
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err?.name === 'AbortError') {
      throw new NetworkException('Permintaan timeout (15s). Periksa koneksi Anda.');
    }
    throw new NetworkException('Tidak dapat terhubung ke server.');
  }
  clearTimeout(timer);

  const rawText = await res.text();
  let parsed = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok || (parsed && parsed.success === false)) {
    const mapped = mapHttpError(res.status, parsed);
    if (mapped instanceof UnauthorizedException && !skipUnauthorizedHook && onUnauthorizedHandler) {
      onUnauthorizedHandler(mapped);
    }
    throw mapped;
  }

  return parsed;
}

/**
 * Fallback cache HANYA saat NetworkException (design.md §4).
 * Error 401/403/404/409/422 TIDAK PERNAH ditutupi cache.
 */
export async function readWithCache(cacheKey, fetcher) {
  try {
    const data = await fetcher();
    await ReadCacheStorage.set(cacheKey, data).catch(() => {});
    return { data, isFromCache: false, savedAt: null };
  } catch (err) {
    if (err instanceof NetworkException) {
      const cached = await ReadCacheStorage.get(cacheKey);
      if (cached) {
        return { data: cached.data, isFromCache: true, savedAt: cached.saved_at };
      }
    }
    throw err;
  }
}

export async function compressImageUnder500KB(uri) {
  const attempts = [
    { width: 1280, compress: 0.75 },
    { width: 1280, compress: 0.55 },
    { width: 1024, compress: 0.45 },
    { width: 800, compress: 0.35 },
  ];

  let latest = { uri, size: 0 };
  for (const step of attempts) {
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: step.width } }],
      { compress: step.compress, format: ImageManipulator.SaveFormat.JPEG }
    );
    // Ukuran file dibaca langsung dari disk (getInfoAsync) — tanpa fetch Blob.
    const info = await FileSystem.getInfoAsync(manipulated.uri);
    latest = { uri: manipulated.uri, size: info?.size || 0 };
    if (latest.size > 0 && latest.size <= TARGET_COMPRESSED_BYTES) return latest;
  }

  if (latest.size > MAX_UPLOAD_BYTES) {
    throw new ValidationException('Ukuran foto melebihi batas 5 MB.', 400, {
      image: ['Ukuran maksimal 5 MB.'],
    });
  }
  return latest;
}

export async function uploadItemImage(localUri, token, precompressed = null) {
  const compressed = precompressed?.uri ? precompressed : await compressImageUnder500KB(localUri);

  if (compressed.size > MAX_UPLOAD_BYTES) {
    throw new ValidationException('Ukuran foto melebihi batas maksimal 5 MB.');
  }

  const contentType = 'image/jpeg';
  const fileName = `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;

  const presignRes = await apiRequest(
    '/items/presigned-upload',
    {
      method: 'POST',
      body: JSON.stringify({ fileName, contentType, fileSize: compressed.size }),
    },
    token
  );

  const presignData = presignRes?.data || presignRes;
  const uploadUrl = resolveMediaUrl(presignData?.uploadUrl, BASE_ORIGIN);
  const resolvedPublic = presignData?.publicUrl ?? presignData?.fileUrl ?? presignData?.key;
  const publicUrl = resolveMediaUrl(resolvedPublic, BASE_ORIGIN);

  if (!uploadUrl || !publicUrl) {
    throw new NetworkException('Server tidak mengembalikan URL unggah yang valid.');
  }

  // PUT biner via expo-file-system uploadAsync — jauh lebih andal di Android/iOS
  // dibanding fetch + Blob body (rawan "Network request failed").
  let putRes;
  try {
    putRes = await FileSystem.uploadAsync(uploadUrl, compressed.uri, {
      httpMethod: 'PUT',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: { 'Content-Type': contentType },
    });
  } catch {
    throw new NetworkException('Gagal mengunggah foto karena jaringan terputus.');
  }

  if (!putRes || putRes.status < 200 || putRes.status >= 300) {
    throw mapHttpError(putRes?.status || 500, {
      error: `Upload foto gagal (HTTP ${putRes?.status || '?'})`,
    });
  }

  return publicUrl;
}

export const api = {
  checkHealth: () => apiRequest('/health', { method: 'GET' }, null, { isRoot: true }),

  register: async (payload) => {
    const res = await apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
    return res?.data || res;
  },

  login: async (payload) => {
    const res = await apiRequest(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      null,
      { skipUnauthorizedHook: true }
    );
    return res?.data || res;
  },

  getMe: async (token, options = {}) => {
    const res = await apiRequest('/auth/me', { method: 'GET' }, token, options);
    return res?.data || res;
  },

  updateMe: async (payload, token) => {
    const res = await apiRequest('/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }, token);
    return res?.data || res;
  },

  getItems: async (params = {}) => {
    const qp = new URLSearchParams();
    if (params.type && params.type !== 'all') qp.append('type', params.type);
    if (params.status && params.status !== 'all') qp.append('status', params.status);
    if (params.category && params.category !== 'Semua') qp.append('category', params.category);
    if (params.location && params.location !== 'Semua') qp.append('location', params.location);
    if (params.securityPostId) qp.append('securityPostId', params.securityPostId);
    if (params.userId) qp.append('userId', String(params.userId));
    if (params.search && params.search.trim()) qp.append('search', params.search.trim());
    if (params.dateFrom) qp.append('dateFrom', params.dateFrom);
    if (params.dateTo) qp.append('dateTo', params.dateTo);
    if (params.page) qp.append('page', String(params.page));
    if (params.limit) qp.append('limit', String(params.limit));

    const qs = qp.toString();
    const res = await apiRequest(`/items${qs ? `?${qs}` : ''}`, { method: 'GET' });
    return {
      items: Array.isArray(res?.data) ? res.data : [],
      meta: res?.meta || { page: 1, limit: 12, total: 0, totalPages: 1 },
    };
  },

  getItemsCached: (params = {}) => {
    const key = `items_${params.type || 'all'}_${params.status || 'all'}_${params.category || 'all'}_${params.location || 'all'}_${params.userId || 'me'}_${params.search || ''}_p${params.page || 1}`;
    return readWithCache(key, () => api.getItems(params));
  },

  // Dipakai ItemReportForm lewat api.uploadItemImage — fungsi upload foto barang.
  uploadItemImage,

  getItemById: async (id) => {
    const res = await apiRequest(`/items/${id}`, { method: 'GET' });
    return res?.data || res;
  },

  getItemByIdCached: (id) => readWithCache(`item_${id}`, () => api.getItemById(id)),

  createItem: async (payload, token, idempotencyKey = null) => {
    const res = await apiRequest(
      '/items',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
      { idempotencyKey }
    );
    return res?.data || res;
  },

  updateItem: async (id, payload, token, idempotencyKey = null) => {
    const res = await apiRequest(
      `/items/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token,
      { idempotencyKey }
    );
    return res?.data || res;
  },

  cancelItem: async (id, token) => {
    const res = await apiRequest(`/items/${id}`, { method: 'DELETE' }, token);
    return res?.data || res;
  },

  getSecurityPosts: async () => {
    const res = await apiRequest('/security/posts', { method: 'GET' });
    return Array.isArray(res?.data) ? res.data : [];
  },

  getSecurityPostsCached: () => readWithCache('security_posts', () => api.getSecurityPosts()),

  getClaimById: async (claimId, token) => {
    const res = await apiRequest(`/claims/${claimId}`, { method: 'GET' }, token);
    return res?.data || res;
  },

  findOrCreateRoom: async (itemId, token) => {
    const res = await apiRequest(
      '/chat/rooms',
      { method: 'POST', body: JSON.stringify({ itemId }) },
      token
    );
    return res?.data || res?.room || res;
  },

  getChatRooms: async (token) => {
    const res = await apiRequest('/chat/rooms', { method: 'GET' }, token);
    return Array.isArray(res?.data) ? res.data : [];
  },

  getChatRoomsCached: (token) => readWithCache('chat_rooms', () => api.getChatRooms(token)),

  getRoomMessages: async (roomId, token) => {
    const res = await apiRequest(`/chat/rooms/${roomId}/messages`, { method: 'GET' }, token);
    const data = res?.data;
    if (Array.isArray(data)) {
      return { messages: data, room: res?.room || null };
    }
    return {
      messages: data?.messages || [],
      room: data?.room || res?.room || null,
    };
  },

  sendMessageHttp: async (roomId, message, token) => {
    const res = await apiRequest(
      `/chat/rooms/${roomId}/messages`,
      { method: 'POST', body: JSON.stringify({ message }) },
      token
    );
    return res?.data || res;
  },
};