import {
  BadGatewayError,
  ConflictError,
  GatewayTimeoutError,
  NotFoundError,
  ValidationError,
} from '../lib/errors.js';
import { EVENT_CATEGORIES } from '../services/events.service.js';

function isApiRequest(req) {
  const url = req.originalUrl || '';
  return url === '/api' || url.startsWith('/api/') || url.startsWith('/api?');
}

function resolveErrorDetails(err, req) {
  if (err instanceof ValidationError || err?.code === 'ValidationError') {
    return {
      statusCode: 400,
      code: 'ValidationError',
      title: 'Validation Error',
      message: err.message || 'Validation failed.',
      errors: err.errors || {},
    };
  }

  if (err instanceof NotFoundError || err?.code === 'NotFound') {
    return {
      statusCode: 404,
      code: 'NotFound',
      title: 'Page Not Found',
      message: err.message || 'Resource not found.',
      errors: {},
    };
  }

  if (err instanceof ConflictError || err?.code === 'ConflictError') {
    return {
      statusCode: 409,
      code: 'ConflictError',
      title: 'Conflict',
      message: err.message || 'Resource conflict.',
      errors: err.errors || {},
    };
  }

  if (err instanceof BadGatewayError || err?.code === 'BadGateway') {
    return {
      statusCode: 502,
      code: 'BadGateway',
      title: 'Bad Gateway',
      message: err.message || 'Upstream service failed.',
      errors: {},
    };
  }

  if (err instanceof GatewayTimeoutError || err?.code === 'GatewayTimeout') {
    return {
      statusCode: 504,
      code: 'GatewayTimeout',
      title: 'Gateway Timeout',
      message: err.message || 'Upstream service timed out.',
      errors: {},
    };
  }

  if (err?.code === '23505') {
    return {
      statusCode: 409,
      code: 'ConflictError',
      title: 'Conflict',
      message: 'A record with the same unique value already exists.',
      errors: {},
      isDatabaseError: true,
    };
  }

  if (err?.code === '23001') {
    return {
      statusCode: 409,
      code: 'ConflictError',
      title: 'Conflict',
      message: 'Cannot delete this record because it is referenced by other records.',
      errors: {},
      isDatabaseError: true,
    };
  }

  if (err?.code === '23503') {
    if (req?.method === 'DELETE') {
      return {
        statusCode: 409,
        code: 'ConflictError',
        title: 'Conflict',
        message: 'Cannot delete this record because it is referenced by other records.',
        errors: {},
        isDatabaseError: true,
      };
    }

    return {
      statusCode: 400,
      code: 'ValidationError',
      title: 'Bad Request',
      message: 'Referenced record does not exist.',
      errors: {},
      isDatabaseError: true,
    };
  }

  if (err?.code === '23514') {
    return {
      statusCode: 400,
      code: 'ValidationError',
      title: 'Validation Error',
      message: 'One or more values violate database constraints.',
      errors: {},
      isDatabaseError: true,
    };
  }

  if (err?.code === '22P02') {
    return {
      statusCode: 400,
      code: 'ValidationError',
      title: 'Bad Request',
      message: 'Invalid input syntax or identifier format.',
      errors: {},
      isDatabaseError: true,
    };
  }

  if (err?.type === 'entity.parse.failed') {
    return {
      statusCode: 400,
      code: 'ValidationError',
      title: 'Bad Request',
      message: 'Malformed request body.',
      errors: {},
    };
  }

  return {
    statusCode: 500,
    code: 'InternalServerError',
    title: 'Server Error',
    message: 'Something went wrong on the server. Please try again later.',
    errors: {},
  };
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const details = resolveErrorDetails(err, req);

  if (details.isDatabaseError) {
    console.error(
      `[PostgreSQL ${err.code}] table=${err.table || 'n/a'} constraint=${err.constraint || 'n/a'} detail=${err.detail || 'n/a'} message=${err.message || 'n/a'}`,
    );
  } else if (details.statusCode === 502 || details.statusCode === 504) {
    console.error(`[${details.code}] ${err?.message || err}`);
  } else if (details.statusCode === 500) {
    console.error(err?.stack || err);
  }

  if (isApiRequest(req)) {
    const payload = {
      error: details.code,
      message: details.message,
    };

    if (details.statusCode < 500 && Object.keys(details.errors).length > 0) {
      payload.errors = details.errors;
    }

    return res.status(details.statusCode).json(payload);
  }

  if (
    (details.statusCode === 400 || details.statusCode === 409) &&
    res.locals?.formContext
  ) {
    const ctx = res.locals.formContext;
    return res.status(details.statusCode).render('events/form', {
      pageTitle: ctx.mode === 'edit' ? 'Edit Event' : 'Create Event',
      activeNav: ctx.mode === 'edit' ? 'events' : 'new-event',
      mode: ctx.mode,
      formAction: ctx.action,
      itemId: ctx.itemId || null,
      values: req.body || {},
      errors: details.errors,
      formMessage: details.message,
      categories: EVENT_CATEGORIES,
    });
  }

  return res.status(details.statusCode).render('error', {
    pageTitle: `${details.statusCode} - ${details.title}`,
    activeNav: '',
    statusCode: details.statusCode,
    errorTitle: details.title,
    message: details.message,
    errors: details.statusCode < 500 ? details.errors : {},
  });
}
