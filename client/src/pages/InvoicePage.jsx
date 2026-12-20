import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { QueryState } from '../components/ui';
import { formatDate, formatINR, formatNumber } from '../utils/format';

export default function InvoicePage() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ['invoice', id], queryFn: async () => (await api.get(`/invoices/${id}`)).data.data });
  const inv = q.data;
  const intra = inv?.taxType === 'INTRA';

  return (
    <QueryState query={q} errorText={errorMessage} isEmpty={false}>
      {inv && (
        <>
          <div className="page-head no-print">
            <div><Link to="/invoices" className="back">Back to invoices</Link><h1 className="mono">{inv.invoiceNumber}</h1></div>
            <div className="head-actions">
              <Link className="btn btn-ghost" to={`/orders/${inv.order}`}>View order</Link>
              <button className="btn btn-primary" onClick={() => window.print()}>Print or save as PDF</button>
            </div>
          </div>

          <article className="invoice">
            <header className="inv-head">
              <div>
                <h2>{inv.seller.name}</h2>
                <p>{inv.seller.address}</p>
                <p>{inv.seller.phone}{inv.seller.email ? ` · ${inv.seller.email}` : ''}</p>
                <p>GSTIN: <span className="mono">{inv.seller.gstin}</span> · State: {inv.seller.state} ({inv.seller.stateCode})</p>
              </div>
              <div className="inv-meta">
                <div className="inv-title">TAX INVOICE</div>
                <div>Invoice no: <strong className="mono">{inv.invoiceNumber}</strong></div>
                <div>Date: {formatDate(inv.invoiceDate)}</div>
                <div>Order no: <span className="mono">{inv.orderNumber}</span></div>
              </div>
            </header>

            <section className="inv-buyer">
              <h3>Bill to</h3>
              <strong>{inv.buyer.name}</strong>
              <p>{inv.buyer.billingAddress}</p>
              <p>{inv.buyer.state} · {inv.buyer.phone}</p>
              <p>GSTIN: <span className="mono">{inv.buyer.gstin || 'Unregistered'}</span></p>
              <p>Place of supply: {inv.buyer.state}</p>
            </section>

            <table className="table inv-table">
              <thead>
                <tr><th>#</th><th>Item</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Taxable</th><th className="num">GST %</th>
                  {intra ? <><th className="num">CGST</th><th className="num">SGST</th></> : <th className="num">IGST</th>}
                  <th className="num">Amount</th></tr>
              </thead>
              <tbody>
                {inv.items.map((i, n) => (
                  <tr key={i.sku}>
                    <td>{n + 1}</td>
                    <td>{i.name}<div className="small muted mono">{i.sku}</div></td>
                    <td className="num">{formatNumber(i.quantity)} {i.unit}</td>
                    <td className="num">{formatINR(i.rate)}</td>
                    <td className="num">{formatINR(i.taxableValue)}</td>
                    <td className="num">{i.gstRate}%</td>
                    {intra ? <><td className="num">{formatINR(i.cgst)}</td><td className="num">{formatINR(i.sgst)}</td></> : <td className="num">{formatINR(i.igst)}</td>}
                    <td className="num">{formatINR(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <section className="inv-bottom">
              <div className="inv-words">
                <div className="muted small">Amount in words</div>
                <strong>{inv.amountInWords}</strong>
              </div>
              <div className="totals-inline">
                <div><span>Taxable value</span><span>{formatINR(inv.totals.subtotal)}</span></div>
                {intra ? (
                  <><div><span>CGST</span><span>{formatINR(inv.totals.cgst)}</span></div><div><span>SGST</span><span>{formatINR(inv.totals.sgst)}</span></div></>
                ) : <div><span>IGST</span><span>{formatINR(inv.totals.igst)}</span></div>}
                <div><span>Total tax</span><span>{formatINR(inv.totals.totalTax)}</span></div>
                <div className="grand"><span>Grand total</span><span>{formatINR(inv.totals.grandTotal)}</span></div>
              </div>
            </section>

            <footer className="inv-foot">
              <p className="small muted">This is a computer generated invoice. Prices are before GST; tax is shown separately above.</p>
              <div className="sign">For {inv.seller.name}<br /><br />Authorised signatory</div>
            </footer>
          </article>
        </>
      )}
    </QueryState>
  );
}
