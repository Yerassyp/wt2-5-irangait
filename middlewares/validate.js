import { ValidationError } from '../lib/errors.js';

const ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isBlank(raw) {
  return raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
}

function formatLabel(field, rule) {
  return rule.label || field;
}

function isValidIsoOrLocalDate(value) {
  const match = ISO_DATE_RE.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;
  const second = match[6] !== undefined ? Number(match[6]) : 0;

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return false;
  }

  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return false;
  }

  return Number.isFinite(Date.parse(value));
}

export function validateInput(rawInput = {}, schema = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const values = {};
  const errors = {};

  for (const [field, rule] of Object.entries(schema)) {
    const label = formatLabel(field, rule);
    const raw = input[field];

    if (isBlank(raw)) {
      if (rule.required) {
        errors[field] = `${label} is required.`;
      }
      continue;
    }

    if (Array.isArray(raw) || typeof raw === 'object' || typeof raw === 'boolean') {
      errors[field] = `${label} must be a single valid value.`;
      continue;
    }

    switch (rule.type) {
      case 'string': {
        const trimmed = String(raw).trim();
        if (rule.min !== undefined && trimmed.length < rule.min) {
          errors[field] = `${label} must be at least ${rule.min} characters.`;
        } else if (rule.max !== undefined && trimmed.length > rule.max) {
          errors[field] = `${label} must be at most ${rule.max} characters.`;
        } else {
          values[field] = trimmed;
        }
        break;
      }

      case 'number': {
        const parsed = Number(String(raw).trim());
        if (!Number.isFinite(parsed)) {
          errors[field] = `${label} must be a valid number.`;
        } else if (rule.min !== undefined && parsed < rule.min) {
          errors[field] = `${label} must be at least ${rule.min}.`;
        } else if (rule.max !== undefined && parsed > rule.max) {
          errors[field] = `${label} must be at most ${rule.max}.`;
        } else {
          values[field] = parsed;
        }
        break;
      }

      case 'integer': {
        const parsed = Number(String(raw).trim());
        if (!Number.isInteger(parsed)) {
          errors[field] = `${label} must be a whole number.`;
        } else if (rule.min !== undefined && parsed < rule.min) {
          errors[field] = `${label} must be at least ${rule.min}.`;
        } else if (rule.max !== undefined && parsed > rule.max) {
          errors[field] = `${label} must be at most ${rule.max}.`;
        } else {
          values[field] = parsed;
        }
        break;
      }

      case 'enum': {
        const allowedValues = Array.isArray(rule.values) ? rule.values : [];
        const normalized = String(raw).trim().toLowerCase();
        const canonical = allowedValues.find(
          (candidate) => String(candidate).toLowerCase() === normalized,
        );
        if (canonical === undefined) {
          errors[field] = `${label} must be one of: ${allowedValues.join(', ')}.`;
        } else {
          values[field] = canonical;
        }
        break;
      }

      case 'date': {
        const trimmed = String(raw).trim();
        if (!isValidIsoOrLocalDate(trimmed)) {
          errors[field] = `${label} must be a valid date and time.`;
        } else {
          values[field] = trimmed;
        }
        break;
      }

      case 'uuid': {
        const trimmed = String(raw).trim();
        if (!UUID_RE.test(trimmed)) {
          errors[field] = `${label} must be a valid UUID.`;
        } else {
          values[field] = trimmed.toLowerCase();
        }
        break;
      }

      case 'email': {
        const trimmed = String(raw).trim();
        const maxLen = rule.max ?? 254;
        if (trimmed.length > maxLen) {
          errors[field] = `${label} must be at most ${maxLen} characters.`;
        } else if (!EMAIL_RE.test(trimmed)) {
          errors[field] = `${label} must be a valid email address.`;
        } else {
          values[field] = trimmed.toLowerCase();
        }
        break;
      }

      default: {
        errors[field] = `Unsupported validation rule for ${label}.`;
        break;
      }
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    values,
    errors,
  };
}

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = validateInput(req[source], schema);

    if (!result.ok) {
      return next(new ValidationError('Please fix the highlighted fields.', result.errors));
    }

    req.validated = result.values;
    return next();
  };
}
