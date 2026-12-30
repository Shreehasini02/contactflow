export class AppError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function mapDatabaseError(error) {
  if (!error) return null;

  if (error.code === 'P2002') {
    const target = Array.isArray(error.meta?.target) ? error.meta.target.join(', ') : '';
    const message = target.includes('email')
      ? 'An account with this email already exists.'
      : 'A record with this value already exists.';
    return new AppError(409, 'CONFLICT', message);
  }

  if (error.code === 'P2025') {
    return new AppError(404, 'NOT_FOUND', 'The requested resource was not found.');
  }

  if (error.code === 'P2003') {
    return new AppError(400, 'INVALID_REFERENCE', 'A referenced record does not exist.');
  }

  // PostgreSQL invalid input syntax (for example, malformed UUID)
  if (error.code === '22P02' || error.meta?.driverAdapterError?.cause?.code === '22P02') {
    return new AppError(400, 'INVALID_ID', 'One or more identifiers are not valid.');
  }

  return null;
}

export function notFoundHandler(_request, response) {
  response.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'API endpoint not found.',
    },
  });
}

export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  if (error instanceof AppError) {
    const payload = { code: error.code, message: error.message };
    if (error.details) payload.details = error.details;
    return response.status(error.statusCode).json({ error: payload });
  }

  if (error?.type === 'entity.parse.failed' || (error instanceof SyntaxError && error.status === 400)) {
    return response.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains invalid JSON.',
      },
    });
  }

  if (error?.type === 'entity.too.large' || error?.status === 413) {
    return response.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds the allowed size limit.',
      },
    });
  }

  const mapped = mapDatabaseError(error);
  if (mapped) {
    return response.status(mapped.statusCode).json({
      error: { code: mapped.code, message: mapped.message },
    });
  }

  console.error('Unhandled API error:', error?.message || error);
  return response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on the server. Please try again later.',
    },
  });
}
