import { BUYER_DISCOUNTS } from './calculator.js';

export const ALLOWED_BUYER_TYPES = Object.freeze(Object.keys(BUYER_DISCOUNTS));

export const VALIDATION_LIMITS = Object.freeze({
  basePrice: { min: 1, max: 1_000_000 },
  quantity: { min: 1, max: 100 },
  daysBeforeEvent: { min: 0, max: 365 },
});

function isBlank(raw) {
  return raw === undefined || raw === null || String(raw).trim() === '';
}

/**
 * Validates raw string/primitive inputs from HTML forms or query parameters.
 * Checks for blank values BEFORE calling Number() so empty strings never coerce to 0.
 * Collects and returns all field errors simultaneously.
 *
 * @param {Record<string, unknown>} rawInput
 * @returns {{ ok: boolean, values: { basePrice?: number, quantity?: number, buyerType?: string, daysBeforeEvent?: number }, errors: Record<string, string> }}
 */
export function validateTicketInput(rawInput = {}) {
  const errors = {};
  const values = {};

  // 1. Validate basePrice (required finite number within [1, 1_000_000])
  if (isBlank(rawInput.basePrice)) {
    errors.basePrice = 'Base price is required.';
  } else {
    const parsedBasePrice = Number(String(rawInput.basePrice).trim());
    if (!Number.isFinite(parsedBasePrice)) {
      errors.basePrice = 'Base price must be a valid number.';
    } else if (
      parsedBasePrice < VALIDATION_LIMITS.basePrice.min ||
      parsedBasePrice > VALIDATION_LIMITS.basePrice.max
    ) {
      errors.basePrice = `Base price must be between ${VALIDATION_LIMITS.basePrice.min} and ${VALIDATION_LIMITS.basePrice.max}.`;
    } else {
      values.basePrice = parsedBasePrice;
    }
  }

  // 2. Validate quantity (required integer within [1, 100])
  if (isBlank(rawInput.quantity)) {
    errors.quantity = 'Quantity is required.';
  } else {
    const parsedQuantity = Number(String(rawInput.quantity).trim());
    if (!Number.isInteger(parsedQuantity)) {
      errors.quantity = 'Quantity must be a whole number.';
    } else if (
      parsedQuantity < VALIDATION_LIMITS.quantity.min ||
      parsedQuantity > VALIDATION_LIMITS.quantity.max
    ) {
      errors.quantity = `Quantity must be between ${VALIDATION_LIMITS.quantity.min} and ${VALIDATION_LIMITS.quantity.max}.`;
    } else {
      values.quantity = parsedQuantity;
    }
  }

  // 3. Validate buyerType (required enum: regular | student | senior)
  if (isBlank(rawInput.buyerType)) {
    errors.buyerType = 'Buyer type is required.';
  } else {
    const normalizedBuyerType = String(rawInput.buyerType).trim().toLowerCase();
    if (!ALLOWED_BUYER_TYPES.includes(normalizedBuyerType)) {
      errors.buyerType = `Buyer type must be one of: ${ALLOWED_BUYER_TYPES.join(', ')}.`;
    } else {
      values.buyerType = normalizedBuyerType;
    }
  }

  // 4. Validate daysBeforeEvent (required integer within [0, 365])
  if (isBlank(rawInput.daysBeforeEvent)) {
    errors.daysBeforeEvent = 'Days before event is required.';
  } else {
    const parsedDays = Number(String(rawInput.daysBeforeEvent).trim());
    if (!Number.isInteger(parsedDays)) {
      errors.daysBeforeEvent = 'Days before event must be a whole number.';
    } else if (
      parsedDays < VALIDATION_LIMITS.daysBeforeEvent.min ||
      parsedDays > VALIDATION_LIMITS.daysBeforeEvent.max
    ) {
      errors.daysBeforeEvent = `Days before event must be between ${VALIDATION_LIMITS.daysBeforeEvent.min} and ${VALIDATION_LIMITS.daysBeforeEvent.max}.`;
    } else {
      values.daysBeforeEvent = parsedDays;
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    values,
    errors,
  };
}   