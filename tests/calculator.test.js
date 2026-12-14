import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateTicketPrice } from '../lib/calculator.js';
import { validateTicketInput } from '../lib/validate.js';

describe('calculateTicketPrice (Variant 5: Event Ticketing)', () => {
  it('1. calculates standard category with no discounts for regular buyer', () => {
    const result = calculateTicketPrice({
      basePrice: 5000,
      quantity: 2,
      buyerType: 'regular',
      daysBeforeEvent: 10,
    });

    assert.equal(result.discountedUnitPrice, 5000);
    assert.equal(result.subtotalBeforeFee, 10000);
    assert.equal(result.serviceFee, 500);
    assert.equal(result.totalDiscountPercent, 0);
    assert.deepEqual(result.discountsApplied, []);
    assert.equal(result.total, 10500);
    assert.equal(result.pricePerTicket, 5250);
    assert.equal(result.category, 'standard');
  });

  it('2. calculates discounted category for student buyer (-20%)', () => {
    const result = calculateTicketPrice({
      basePrice: 4000,
      quantity: 3,
      buyerType: 'student',
      daysBeforeEvent: 15,
    });

    assert.equal(result.discountedUnitPrice, 3200);
    assert.equal(result.subtotalBeforeFee, 9600);
    assert.equal(result.serviceFee, 480);
    assert.equal(result.totalDiscountPercent, 20);
    assert.deepEqual(result.discountsApplied, [
      { code: 'student', label: 'Student discount (-20%)', percent: 20 },
    ]);
    assert.equal(result.total, 10080);
    assert.equal(result.pricePerTicket, 3360);
    assert.equal(result.category, 'discounted');
  });

  it('3. calculates best-value category when senior, early bird, and group discounts stack (-55%)', () => {
    const result = calculateTicketPrice({
      basePrice: 2000,
      quantity: 12,
      buyerType: 'senior',
      daysBeforeEvent: 45,
    });

    assert.equal(result.discountedUnitPrice, 900);
    assert.equal(result.subtotalBeforeFee, 10800);
    assert.equal(result.serviceFee, 540);
    assert.equal(result.totalDiscountPercent, 55);
    assert.equal(result.discountsApplied.length, 3);
    assert.equal(result.total, 11340);
    assert.equal(result.pricePerTicket, 945);
    assert.equal(result.category, 'best-value');
  });

  it('4. respects early bird boundary at 29 vs 30 days before the event', () => {
    const at29Days = calculateTicketPrice({
      basePrice: 1000,
      quantity: 1,
      buyerType: 'regular',
      daysBeforeEvent: 29,
    });

    const at30Days = calculateTicketPrice({
      basePrice: 1000,
      quantity: 1,
      buyerType: 'regular',
      daysBeforeEvent: 30,
    });

    assert.equal(at29Days.totalDiscountPercent, 0);
    assert.equal(at29Days.total, 1050);
    assert.equal(at29Days.category, 'standard');

    assert.equal(at30Days.totalDiscountPercent, 15);
    assert.equal(at30Days.discountedUnitPrice, 850);
    assert.equal(at30Days.serviceFee, 42.5);
    assert.equal(at30Days.total, 892.5);
    assert.equal(at30Days.category, 'discounted');
  });

  it('5. respects group discount boundary at 9 vs 10 tickets', () => {
    const for9Tickets = calculateTicketPrice({
      basePrice: 1000,
      quantity: 9,
      buyerType: 'regular',
      daysBeforeEvent: 5,
    });

    const for10Tickets = calculateTicketPrice({
      basePrice: 1000,
      quantity: 10,
      buyerType: 'regular',
      daysBeforeEvent: 5,
    });

    assert.equal(for9Tickets.totalDiscountPercent, 0);
    assert.equal(for9Tickets.total, 9450);
    assert.equal(for9Tickets.category, 'standard');

    assert.equal(for10Tickets.totalDiscountPercent, 10);
    assert.equal(for10Tickets.discountedUnitPrice, 900);
    assert.equal(for10Tickets.total, 9450);
    assert.equal(for10Tickets.category, 'discounted');
  });

  it('6. transitions category to best-value at exact 30% discount boundary (senior single ticket)', () => {
    const result = calculateTicketPrice({
      basePrice: 1000,
      quantity: 1,
      buyerType: 'senior',
      daysBeforeEvent: 0,
    });

    assert.equal(result.totalDiscountPercent, 30);
    assert.equal(result.discountedUnitPrice, 700);
    assert.equal(result.serviceFee, 35);
    assert.equal(result.total, 735);
    assert.equal(result.category, 'best-value');
  });

  it('7. preserves full floating-point precision before rounding final outputs', () => {
    // Raw unit: 10.06 * 0.85 = 8.551
    // Raw subtotal: 8.551 * 7 = 59.857 (would be 59.85 if unit price were rounded early)
    // Raw total: 59.857 * 1.05 = 62.84985 -> rounds to 62.85 (early rounding would give 62.84)
    const result = calculateTicketPrice({
      basePrice: 10.06,
      quantity: 7,
      buyerType: 'regular',
      daysBeforeEvent: 30,
    });

    assert.equal(result.discountedUnitPrice, 8.55);
    assert.equal(result.subtotalBeforeFee, 59.86);
    assert.equal(result.serviceFee, 2.99);
    assert.equal(result.total, 62.85);
    assert.equal(result.pricePerTicket, 8.98);
  });
});

describe('validateTicketInput', () => {
  it('8. rejects blank strings instead of coercing them to 0 and collects all errors at once', () => {
    const validation = validateTicketInput({
      basePrice: '',
      quantity: '   ',
      buyerType: '',
      daysBeforeEvent: '',
    });

    assert.equal(validation.ok, false);
    assert.equal(Object.keys(validation.errors).length, 4);
    assert.ok(validation.errors.basePrice);
    assert.ok(validation.errors.quantity);
    assert.ok(validation.errors.buyerType);
    assert.ok(validation.errors.daysBeforeEvent);
  });

  it('9. accepts valid boundary inputs including 0 days before event', () => {
    const validation = validateTicketInput({
      basePrice: '1500.5',
      quantity: '10',
      buyerType: 'STUDENT',
      daysBeforeEvent: '0',
    });

    assert.equal(validation.ok, true);
    assert.deepEqual(validation.errors, {});
    assert.deepEqual(validation.values, {
      basePrice: 1500.5,
      quantity: 10,
      buyerType: 'student',
      daysBeforeEvent: 0,
    });
  });
});