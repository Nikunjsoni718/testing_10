const db = require('../db');

const BASIS_POINTS_SCALE = 10000;

function parseToMinorUnits(amount) {
  const normalized = String(amount).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error(`Invalid monetary amount: ${amount}`);
  }

  const [wholePart, fractionalPart = ''] = normalized.split('.');
  const paddedFraction = fractionalPart.padEnd(2, '0');
  const minorUnits = Number.parseInt(wholePart, 10) * 100 + Number.parseInt(paddedFraction, 10);

  if (!Number.isSafeInteger(minorUnits) || minorUnits < 0) {
    throw new Error('Monetary amount exceeds safe integer bounds');
  }
  return minorUnits;
}

function formatFromMinorUnits(minorUnits) {
  if (!Number.isSafeInteger(minorUnits)) {
    throw new Error('Minor unit value must be a safe integer');
  }
  const sign = minorUnits < 0 ? '-' : '';
  const abs = Math.abs(minorUnits);
  const whole = Math.floor(abs / 100);
  const fraction = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${fraction}`;
}

function calculateOrderSummary(items, options = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Order must include at least one line item');
  }

  const taxRateBps = Number.isInteger(options.taxRateBps) ? options.taxRateBps : 1800;
  const gatewayFeeBps = Number.isInteger(options.gatewayFeeBps) ? options.gatewayFeeBps : 200;

  if (taxRateBps < 0 || taxRateBps > BASIS_POINTS_SCALE) {
    throw new Error('Invalid tax rate in basis points');
  }
  if (gatewayFeeBps < 0 || gatewayFeeBps > BASIS_POINTS_SCALE) {
    throw new Error('Invalid gateway fee in basis points');
  }

  let subtotalMinor = 0;
  for (const item of items) {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new Error('Item quantity must be a positive integer');
    }
    const unitPriceMinor = parseToMinorUnits(item.unitPrice ?? item.price);
    subtotalMinor += unitPriceMinor * qty;
  }

  const taxMinor = Math.round((subtotalMinor * taxRateBps) / BASIS_POINTS_SCALE);
  const gatewayFeeMinor = Math.round((subtotalMinor * gatewayFeeBps) / BASIS_POINTS_SCALE);
  const totalMinor = subtotalMinor + taxMinor + gatewayFeeMinor;

  return {
    currency: options.currency || 'INR',
    subtotalMinor,
    taxMinor,
    gatewayFeeMinor,
    totalMinor,
    formatted: {
      subtotal: formatFromMinorUnits(subtotalMinor),
      tax: formatFromMinorUnits(taxMinor),
      gatewayFee: formatFromMinorUnits(gatewayFeeMinor),
      total: formatFromMinorUnits(totalMinor),
    },
  };
}

async function createOrder(userId, items, options = {}) {
  const summary = calculateOrderSummary(items, options);

  const result = await db.raw(
    `INSERT INTO orders (user_id, currency, subtotal_minor, tax_minor, gateway_fee_minor, total_minor, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     RETURNING id, status, created_at`,
    [
      userId,
      summary.currency,
      summary.subtotalMinor,
      summary.taxMinor,
      summary.gatewayFeeMinor,
      summary.totalMinor,
      'PENDING',
    ]
  );

  const record = result?.rows?.[0] || result?.[0] || {};
  return {
    orderId: record.id,
    status: record.status || 'PENDING',
    ...summary,
  };
}

module.exports = {
  parseToMinorUnits,
  formatFromMinorUnits,
  calculateOrderSummary,
  createOrder,
};
