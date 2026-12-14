export const BUYER_DISCOUNTS = Object.freeze({
  regular: 0,
  student: 20,
  senior: 30,
});

export const EARLY_BIRD_MIN_DAYS = 30;
export const EARLY_BIRD_DISCOUNT = 15;

export const GROUP_MIN_QUANTITY = 10;
export const GROUP_DISCOUNT = 10;

export const SERVICE_FEE_PERCENT = 5;

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function classifyPricingCategory(totalDiscountPercent) {
  if (totalDiscountPercent === 0) {
    return 'standard';
  }
  if (totalDiscountPercent < 30) {
    return 'discounted';
  }
  return 'best-value';
}

/**
 * Pure function that calculates event ticket pricing.
 * Performs all intermediate arithmetic without rounding and rounds only final outputs.
 *
 * @param {{ basePrice: number, quantity: number, buyerType: 'regular'|'student'|'senior', daysBeforeEvent: number }} input
 */
export function calculateTicketPrice(input) {
  const { basePrice, quantity, buyerType, daysBeforeEvent } = input;

  const discountsApplied = [];
  let totalDiscountPercent = 0;

  const buyerDiscount = BUYER_DISCOUNTS[buyerType] ?? 0;
  if (buyerDiscount > 0) {
    totalDiscountPercent += buyerDiscount;
    discountsApplied.push({
      code: buyerType,
      label: `${buyerType.charAt(0).toUpperCase() + buyerType.slice(1)} discount (-${buyerDiscount}%)`,
      percent: buyerDiscount,
    });
  }

  if (daysBeforeEvent >= EARLY_BIRD_MIN_DAYS) {
    totalDiscountPercent += EARLY_BIRD_DISCOUNT;
    discountsApplied.push({
      code: 'early-bird',
      label: `Early bird discount (-${EARLY_BIRD_DISCOUNT}%)`,
      percent: EARLY_BIRD_DISCOUNT,
    });
  }

  if (quantity >= GROUP_MIN_QUANTITY) {
    totalDiscountPercent += GROUP_DISCOUNT;
    discountsApplied.push({
      code: 'group',
      label: `Group 10+ discount (-${GROUP_DISCOUNT}%)`,
      percent: GROUP_DISCOUNT,
    });
  }

  // Keep full floating-point precision for all intermediate steps
  const discountFactor = 1 - totalDiscountPercent / 100;
  const rawDiscountedUnitPrice = basePrice * discountFactor;
  const rawSubtotalBeforeFee = rawDiscountedUnitPrice * quantity;
  const rawServiceFee = rawSubtotalBeforeFee * (SERVICE_FEE_PERCENT / 100);
  const rawTotal = rawSubtotalBeforeFee + rawServiceFee;
  const rawPricePerTicket = rawTotal / quantity;

  return {
    basePrice: roundCurrency(basePrice),
    quantity,
    buyerType,
    daysBeforeEvent,
    discountedUnitPrice: roundCurrency(rawDiscountedUnitPrice),
    pricePerTicket: roundCurrency(rawPricePerTicket),
    subtotalBeforeFee: roundCurrency(rawSubtotalBeforeFee),
    serviceFee: roundCurrency(rawServiceFee),
    serviceFeePercent: SERVICE_FEE_PERCENT,
    totalDiscountPercent,
    discountsApplied,
    total: roundCurrency(rawTotal),
    category: classifyPricingCategory(totalDiscountPercent),
  };
}