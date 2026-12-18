import {
  BUYER_DISCOUNTS,
  EARLY_BIRD_DISCOUNT,
  EARLY_BIRD_MIN_DAYS,
  GROUP_DISCOUNT,
  GROUP_MIN_QUANTITY,
  SERVICE_FEE_PERCENT,
  calculateTicketPrice,
} from '../lib/calculator.js';
import {
  ALLOWED_BUYER_TYPES,
  VALIDATION_LIMITS,
  validateTicketInput,
} from '../lib/validate.js';
import { ValidationError } from '../lib/errors.js';

const CATEGORY_LABELS = Object.freeze({
  standard: 'Standard Tier',
  discounted: 'Discounted Tier',
  'best-value': 'Best Value Tier',
});

const CALCULATOR_RULES = Object.freeze({
  buyerDiscounts: BUYER_DISCOUNTS,
  earlyBirdMinDays: EARLY_BIRD_MIN_DAYS,
  earlyBirdDiscount: EARLY_BIRD_DISCOUNT,
  groupMinQuantity: GROUP_MIN_QUANTITY,
  groupDiscount: GROUP_DISCOUNT,
  serviceFeePercent: SERVICE_FEE_PERCENT,
});

function pickFieldString(raw) {
  if (raw === undefined || raw === null || Array.isArray(raw) || typeof raw === 'object') {
    return '';
  }
  return String(raw);
}

function extractRawInput(query = {}) {
  return {
    basePrice: pickFieldString(query.basePrice),
    quantity: pickFieldString(query.quantity),
    buyerType: pickFieldString(query.buyerType),
    daysBeforeEvent: pickFieldString(query.daysBeforeEvent),
  };
}

function formatKzt(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return '0.00 KZT';
  }
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)} KZT`;
}

function evaluateCalculation(query) {
  const rawInput = extractRawInput(query);
  const validation = validateTicketInput(query);

  if (!validation.ok) {
    return { ok: false, rawInput, errors: validation.errors, result: null };
  }

  return {
    ok: true,
    rawInput,
    errors: {},
    result: calculateTicketPrice(validation.values),
  };
}

export function calculatorPage(req, res) {
  const hasQuery = Object.keys(req.query || {}).length > 0;
  const baseViewData = {
    pageTitle: 'Ticket Calculator',
    activeNav: 'calculator',
    buyerTypes: ALLOWED_BUYER_TYPES,
    limits: VALIDATION_LIMITS,
    rules: CALCULATOR_RULES,
    categoryLabels: CATEGORY_LABELS,
    formatKzt,
  };

  if (!hasQuery) {
    return res.status(200).render('calculator', {
      ...baseViewData,
      values: {
        basePrice: '',
        quantity: '',
        buyerType: 'regular',
        daysBeforeEvent: '',
      },
      errors: {},
      formMessage: '',
      result: null,
    });
  }

  const outcome = evaluateCalculation(req.query);

  if (!outcome.ok) {
    return res.status(400).render('calculator', {
      ...baseViewData,
      values: outcome.rawInput,
      errors: outcome.errors,
      formMessage: 'Please fix the highlighted fields.',
      result: null,
    });
  }

  return res.status(200).render('calculator', {
    ...baseViewData,
    values: outcome.rawInput,
    errors: {},
    formMessage: '',
    result: outcome.result,
  });
}

export function calculateApi(req, res) {
  const outcome = evaluateCalculation(req.query);

  if (!outcome.ok) {
    throw new ValidationError('Please fix the highlighted fields.', outcome.errors);
  }

  return res.status(200).json(outcome.result);
}