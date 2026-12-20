import { SELLER_STATE } from './constants';

// Live preview only. The server recalculates and is the source of truth.
export function previewTotals(lines, customerState) {
  const intra = customerState === SELLER_STATE;
  const t = { subtotal: 0, cgst: 0, sgst: 0, igst: 0, grandTotal: 0 };
  const rows = lines.map((l) => {
    const taxable = Math.round((Number(l.quantity) || 0) * Math.round((Number(l.rate) || 0) * 100));
    const gstRate = l.gstRate || 0;
    const cgst = intra ? Math.round((taxable * gstRate) / 200) : 0;
    const igst = intra ? 0 : Math.round((taxable * gstRate) / 100);
    const total = taxable + cgst * 2 + igst;
    t.subtotal += taxable; t.cgst += cgst; t.sgst += cgst; t.igst += igst; t.grandTotal += total;
    return { taxable: taxable / 100, tax: (cgst * 2 + igst) / 100, total: total / 100 };
  });
  const r = (p) => p / 100;
  return {
    intra,
    rows,
    totals: { subtotal: r(t.subtotal), cgst: r(t.cgst), sgst: r(t.sgst), igst: r(t.igst), grandTotal: r(t.grandTotal) },
  };
}
