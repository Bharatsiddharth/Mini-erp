const { SELLER_STATE, TAX_TYPES } = require('../config/constants');

// All maths is done in integer paise so totals never drift by floating-point noise.
const toPaise = (rupees) => Math.round(rupees * 100);
const toRupees = (paise) => paise / 100;

function getTaxType(customerState, sellerState = SELLER_STATE) {
  const same = String(customerState || '').trim().toLowerCase() === sellerState.toLowerCase();
  return same ? TAX_TYPES.INTRA : TAX_TYPES.INTER;
}

// Rates are treated as GST-exclusive: taxable value = qty x rate, GST is added on top.
function calculateLine({ quantity, rate, gstRate }, taxType) {
  const taxable = Math.round(quantity * toPaise(rate));
  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  if (taxType === TAX_TYPES.INTRA) {
    cgst = Math.round((taxable * gstRate) / 200); // half of the GST rate
    sgst = cgst;
  } else {
    igst = Math.round((taxable * gstRate) / 100);
  }
  return { taxable, cgst, sgst, igst, total: taxable + cgst + sgst + igst };
}

function calculateOrder({ items, customerState, sellerState = SELLER_STATE }) {
  const taxType = getTaxType(customerState, sellerState);
  const sum = { subtotal: 0, cgst: 0, sgst: 0, igst: 0, grandTotal: 0 };

  const lines = items.map((item) => {
    const c = calculateLine(item, taxType);
    sum.subtotal += c.taxable;
    sum.cgst += c.cgst;
    sum.sgst += c.sgst;
    sum.igst += c.igst;
    sum.grandTotal += c.total;
    return {
      ...item,
      taxableValue: toRupees(c.taxable),
      cgst: toRupees(c.cgst),
      sgst: toRupees(c.sgst),
      igst: toRupees(c.igst),
      lineTotal: toRupees(c.total),
    };
  });

  return {
    taxType,
    items: lines,
    totals: {
      subtotal: toRupees(sum.subtotal),
      cgst: toRupees(sum.cgst),
      sgst: toRupees(sum.sgst),
      igst: toRupees(sum.igst),
      totalTax: toRupees(sum.cgst + sum.sgst + sum.igst),
      grandTotal: toRupees(sum.grandTotal),
    },
  };
}

module.exports = { getTaxType, calculateLine, calculateOrder };
