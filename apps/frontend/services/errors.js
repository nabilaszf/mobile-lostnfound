export class ApiException extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = 'ApiException';
    this.status = status;
    this.details = details;
  }
}

export class NetworkException extends ApiException {
  constructor(message = 'Koneksi internet tidak tersedia atau timeout.') {
    super(message, 0, null);
    this.name = 'NetworkException';
  }
}

export class ValidationException extends ApiException {
  constructor(message = 'Validasi input gagal.', status = 400, fieldErrors = {}) {
    super(message, status, fieldErrors);
    this.name = 'ValidationException';
    this.fieldErrors = fieldErrors || {};
  }
}

export class UnauthorizedException extends ApiException {
  constructor(message = 'Sesi berakhir. Silakan masuk kembali.') {
    super(message, 401, null);
    this.name = 'UnauthorizedException';
  }
}

export class ForbiddenException extends ApiException {
  constructor(message = 'Anda tidak memiliki izin untuk aksi ini.') {
    super(message, 403, null);
    this.name = 'ForbiddenException';
  }
}

export class NotFoundException extends ApiException {
  constructor(message = 'Data tidak ditemukan.') {
    super(message, 404, null);
    this.name = 'NotFoundException';
  }
}

export class ConflictException extends ApiException {
  constructor(message = 'Aksi tidak dapat diproses karena konflik status.') {
    super(message, 409, null);
    this.name = 'ConflictException';
  }
}

export class RateLimitException extends ApiException {
  constructor(message = 'Terlalu banyak permintaan. Coba lagi sebentar.') {
    super(message, 429, null);
    this.name = 'RateLimitException';
  }
}

export class ServerException extends ApiException {
  constructor(message = 'Terjadi kesalahan pada server.', status = 500) {
    super(message, status, null);
    this.name = 'ServerException';
  }
}

export function mapHttpError(status, parsedBody) {
  const msg = parsedBody?.error || parsedBody?.message || `Permintaan gagal (HTTP ${status})`;
  const details = parsedBody?.details || null;

  if (status === 401) return new UnauthorizedException(msg);
  if (status === 403) return new ForbiddenException(msg);
  if (status === 404) return new NotFoundException(msg);
  if (status === 409) return new ConflictException(msg);
  if (status === 429) return new RateLimitException(msg);
  if (status === 422 || (status === 400 && details && typeof details === 'object')) {
    return new ValidationException(msg, status, details || {});
  }
  if (status >= 500) return new ServerException(msg, status);
  return new ApiException(msg, status, details);
}
