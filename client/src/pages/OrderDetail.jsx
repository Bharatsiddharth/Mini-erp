import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { QueryState, StatusBadge, ConfirmDialog, Modal, Field } from '../components/ui';
import { formatDateTime, formatINR, formatNumber } from '../utils/format';

const ACTION_LABEL = { CREATED: 'Created', UPDATED: 'Edited', CONFIRMED: 'Confirmed', CANCELLED: 'Cancelled', INVOICED: 'Invoice generated' };

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [dialog, setDialog] = useState(null); // 'confirm' | 'cancel' | 'invoice'
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState(null); // { message, items }

  const order = useQuery({ queryKey: ['order', id], queryFn: async () => (await api.get(`/orders/${id}`)).data.data });
  const audit = useQuery({ queryKey: ['order', id, 'audit'], queryFn: async () => (await api.get(`/orders/${id}/audit`)).data.data });

  const refresh = () => {
    ['order', 'orders', 'dashboard', 'products', 'invoices', 'ledger'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  };

  const run = useMutation({
    mutationFn: ({ action, body }) => api.post(`/orders/${id}/${action}`, body),
    onSuccess: (res, { action }) => {
      refresh();
      setDialog(null);
      setProblem(null);
      if (action === 'invoice') {
        toast('Invoice generated');
        navigate(`/invoices/${res.data.data._id}`);
      } else {
        toast(action === 'confirm' ? 'Order confirmed and stock reduced' : 'Order cancelled');
      }
    },
    onError: (err) => {
      setDialog(null);
      setProblem({ message: errorMessage(err), items: err.response?.data?.errors?.filter((e) => e.requested !== undefined) || [] });
    },
  });

  const o = order.data;
  const canCancel = o && (o.status === 'Draft' || (o.status === 'Confirmed' && isAdmin));

  return (
    <QueryState query={order} errorText={errorMessage} isEmpty={false}>
      {o && (
        <>
          <div className="page-head">
            <div>
              <Link to="/orders" className="back">Back to orders</Link>
              <h1 className="mono">{o.orderNumber} <StatusBadge status={o.status} /></h1>
              <p className="muted">Created {formatDateTime(o.createdAt)} by {o.createdBy?.name}</p>
            </div>
            <div className="head-actions">
              {o.status === 'Draft' && <Link className="btn btn-ghost" to={`/orders/${id}/edit`}>Edit</Link>}
              {canCancel && <button className="btn btn-ghost danger" onClick={() => setDialog('cancel')}>Cancel order</button>}
              {o.status === 'Draft' && <button className="btn btn-primary" onClick={() => setDialog('confirm')}>Confirm order</button>}
              {o.status === 'Confirmed' && <button className="btn btn-primary" onClick={() => setDialog('invoice')}>Generate invoice</button>}
              {o.status === 'Invoiced' && o.invoice && <Link className="btn btn-primary" to={`/invoices/${o.invoice}`}>View invoice {o.invoiceNumber}</Link>}
            </div>
          </div>

          {problem && (
            <div className="alert alert-error" role="alert">
              <strong>{problem.message}</strong>
              {problem.items.length > 0 && (
                <ul>
                  {problem.items.map((s) => (
                    <li key={s.sku}>{s.name} ({s.sku}): requested {formatNumber(s.requested)}, available {formatNumber(s.available)}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="grid-2">
            <section className="panel">
              <h2>Customer</h2>
              <p><strong>{o.customerSnapshot.name}</strong><br />{o.customerSnapshot.billingAddress}<br />{o.customerSnapshot.state} · {o.customerSnapshot.phone}</p>
              <p className="muted">GSTIN: <span className="mono">{o.customerSnapshot.gstin || 'Unregistered'}</span></p>
            </section>
            <section className="panel">
              <h2>Tax</h2>
              <p>{o.taxType === 'INTRA' ? 'Same state as seller: CGST + SGST' : 'Different state: IGST'}</p>
              {o.notes && <p className="muted">Notes: {o.notes}</p>}
              {o.cancelReason && <p className="muted">Cancel reason: {o.cancelReason}</p>}
            </section>
          </div>

          <section className="panel flush">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Item</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Taxable</th><th className="num">GST</th>
                    {o.taxType === 'INTRA' ? <><th className="num">CGST</th><th className="num">SGST</th></> : <th className="num">IGST</th>}
                    <th className="num">Total</th></tr>
                </thead>
                <tbody>
                  {o.items.map((i) => (
                    <tr key={i.product}>
                      <td>{i.name}<div className="muted small mono">{i.sku}</div></td>
                      <td className="num">{formatNumber(i.quantity)} {i.unit}</td>
                      <td className="num">{formatINR(i.rate)}</td>
                      <td className="num">{formatINR(i.taxableValue)}</td>
                      <td className="num">{i.gstRate}%</td>
                      {o.taxType === 'INTRA' ? <><td className="num">{formatINR(i.cgst)}</td><td className="num">{formatINR(i.sgst)}</td></> : <td className="num">{formatINR(i.igst)}</td>}
                      <td className="num">{formatINR(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pad totals-inline">
              <div><span>Subtotal</span><span>{formatINR(o.totals.subtotal)}</span></div>
              {o.taxType === 'INTRA' ? (
                <><div><span>CGST</span><span>{formatINR(o.totals.cgst)}</span></div><div><span>SGST</span><span>{formatINR(o.totals.sgst)}</span></div></>
              ) : <div><span>IGST</span><span>{formatINR(o.totals.igst)}</span></div>}
              <div className="grand"><span>Grand total</span><span>{formatINR(o.totals.grandTotal)}</span></div>
            </div>
          </section>

          <section className="panel">
            <h2>History</h2>
            {audit.isLoading ? <p className="muted">Loading history...</p> : audit.isError ? <p className="muted">{errorMessage(audit.error)}</p> : (
              <ul className="timeline">
                {audit.data.map((a) => (
                  <li key={a._id}><strong>{ACTION_LABEL[a.action]}</strong> by {a.user?.name} <span className="muted">· {formatDateTime(a.createdAt)}{a.note ? ` · ${a.note}` : ''}</span></li>
                ))}
              </ul>
            )}
          </section>

          {dialog === 'confirm' && (
            <ConfirmDialog title="Confirm order" confirmText="Confirm order" busy={run.isPending}
              message="Confirming reduces stock for every item and locks the item list. Continue?"
              onConfirm={() => run.mutate({ action: 'confirm' })} onClose={() => setDialog(null)} />
          )}
          {dialog === 'invoice' && (
            <ConfirmDialog title="Generate invoice" confirmText="Generate invoice" busy={run.isPending}
              message="Once invoiced, this order can no longer be edited or cancelled. Continue?"
              onConfirm={() => run.mutate({ action: 'invoice' })} onClose={() => setDialog(null)} />
          )}
          {dialog === 'cancel' && (
            <Modal title="Cancel order" onClose={() => setDialog(null)}>
              <p>{o.status === 'Confirmed' ? 'Stock for every item will be put back and recorded as a reversal.' : 'This draft will be marked as cancelled.'}</p>
              <Field label="Reason (optional)"><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} /></Field>
              <div className="form-actions">
                <button className="btn btn-ghost" onClick={() => setDialog(null)} disabled={run.isPending}>Keep order</button>
                <button className="btn btn-danger" disabled={run.isPending} onClick={() => run.mutate({ action: 'cancel', body: { reason } })}>{run.isPending ? 'Working...' : 'Cancel order'}</button>
              </div>
            </Modal>
          )}
        </>
      )}
    </QueryState>
  );
}
