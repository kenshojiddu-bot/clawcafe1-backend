/**
 * Custom error class for API errors
 */
class ApiError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Common error types
 */
const ErrorTypes = {
  VALIDATION_ERROR: { code: 'VALIDATION_ERROR', status: 400 },
  UNAUTHORIZED: { code: 'UNAUTHORIZED', status: 401 },
  FORBIDDEN: { code: 'FORBIDDEN', status: 403 },
  NOT_FOUND: { code: 'NOT_FOUND', status: 404 },
  CONFLICT: { code: 'CONFLICT', status: 409 },
  INTERNAL_ERROR: { code: 'INTERNAL_ERROR', status: 500 },
  SERVICE_UNAVAILABLE: { code: 'SERVICE_UNAVAILABLE', status: 503 }
};

/**
 * Create a validation error
 */
function createValidationError(message, details = []) {
  const error = new ApiError(message, 400, 'VALIDATION_ERROR');
  error.details = details;
  return error;
}

/**
 * Create an unauthorized error
 */
function createUnauthorizedError(message = 'Authentication required') {
  return new ApiError(message, 401, 'UNAUTHORIZED');
}

/**
 * Create a not found error
 */
function createNotFoundError(resource = 'Resource') {
  return new ApiError(`${resource} not found`, 404, 'NOT_FOUND');
}

/**
 * Create a conflict error
 */
function createConflictError(message) {
  return new ApiError(message, 409, 'CONFLICT');
}

/**
 * Async handler wrapper for controllers
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Log error with context
 */
function logError(error, context = {}) {
  const timestamp = new Date().toISOString();
  const errorId = Math.random().toString(36).substring(2, 10);
  
  console.error(`[${timestamp}] [ERROR:${errorId}]`, {
    message: error.message,
    code: error.code || 'UNKNOWN',
    statusCode: error.statusCode,
    stack: error.stack,
    ...context
  });
  
  return errorId;
}

module.exports = {
  ApiError,
  ErrorTypes,
  createValidationError,
  createUnauthorizedError,
  createNotFoundError,
  createConflictError,
  asyncHandler,
  logError
};
