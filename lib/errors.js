export class AppError extends Error {
  constructor(message, code = 'InternalError') {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed.', errors = {}) {
    super(message, 'ValidationError');
    this.errors = errors;
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found.') {
    super(message, 'NotFound');
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict.', errors = {}) {
    super(message, 'ConflictError');
    this.errors = errors;
  }
}