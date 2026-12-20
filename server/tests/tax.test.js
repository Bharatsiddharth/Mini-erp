const { calculateOrder, calculateLine, getTaxType } = require('../src/services/taxService');
const { amountInWords } = require('../src/utils/numberToWords');
const { checkGstin } = require('../src/utils/gst');

describe('tax type', () => {
  test('same state as seller (Madhya Pradesh) is intra-state', () => expect(getTaxType('Madhya Pradesh')).toBe('INTRA'));
  test('other states are inter-state', () => expect(getTaxType('Gujarat')).toBe('INTER'));
});

describe('tax calculation', () => {
  test('intra-state splits GST into equal CGST and SGST', () => {
    const r = calculateOrder({ items: [{ quantity: 2, rate: 500, gstRate: 18 }], customerState: 'Madhya Pradesh' });
    expect(r.items[0]).toMatchObject({ taxableValue: 1000, cgst: 90, sgst: 90, igst: 0, lineTotal: 1180 });
    expect(r.totals).toMatchObject({ subtotal: 1000, cgst: 90, sgst: 90, igst: 0, totalTax: 180, grandTotal: 1180 });
  });

  test('inter-state charges IGST only', () => {
    const r = calculateOrder({ items: [{ quantity: 2, rate: 500, gstRate: 18 }], customerState: 'Maharashtra' });
    expect(r.items[0]).toMatchObject({ cgst: 0, sgst: 0, igst: 180, lineTotal: 1180 });
    expect(r.totals.grandTotal).toBe(1180);
  });

  test('multiple lines with different rates add up exactly', () => {
    const r = calculateOrder({
      items: [
        { quantity: 3, rate: 410, gstRate: 0 },
        { quantity: 10, rate: 99.99, gstRate: 12 },
        { quantity: 1.5, rate: 860, gstRate: 28 },
      ],
      customerState: 'Gujarat',
    });
    expect(r.totals.subtotal).toBe(1230 + 999.9 + 1290);
    expect(r.totals.igst).toBe(119.99 + 361.2);
    expect(r.totals.grandTotal).toBeCloseTo(r.totals.subtotal + r.totals.totalTax, 2);
  });

  test('0% GST produces no tax', () => {
    const c = calculateLine({ quantity: 4, rate: 100, gstRate: 0 }, 'INTRA');
    expect(c).toMatchObject({ taxable: 40000, cgst: 0, sgst: 0, igst: 0, total: 40000 });
  });

  test('no floating point drift (0.1 + 0.2 style rates)', () => {
    const r = calculateOrder({ items: [{ quantity: 3, rate: 0.1, gstRate: 0 }], customerState: 'Gujarat' });
    expect(r.totals.grandTotal).toBe(0.3);
  });
});

describe('amount in words', () => {
  test('uses the Indian numbering system', () => {
    expect(amountInWords(1180)).toBe('Rupees One Thousand One Hundred Eighty Only');
    expect(amountInWords(125000)).toBe('Rupees One Lakh Twenty Five Thousand Only');
    expect(amountInWords(12345678)).toBe('Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only');
  });
  test('includes paise', () => expect(amountInWords(1234.5)).toBe('Rupees One Thousand Two Hundred Thirty Four and Fifty Paise Only'));
});

describe('GSTIN check', () => {
  test('accepts a valid GSTIN for the matching state', () => expect(checkGstin('23AABCU9603R1ZX', 'Madhya Pradesh')).toBeNull());
  test('rejects wrong length', () => expect(checkGstin('23AABCU9603R1Z', 'Madhya Pradesh')).toMatch(/15/));
  test('rejects state code mismatch', () => expect(checkGstin('27AAACR5055K1Z7', 'Madhya Pradesh')).toMatch(/state code/));
  test('empty GSTIN is allowed', () => expect(checkGstin('', 'Gujarat')).toBeNull());
});
