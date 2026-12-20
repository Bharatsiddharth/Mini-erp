import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueries, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage, fieldErrors } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Spinner, ErrorBox, Field } from '../components/ui';
import { previewTotals } from '../utils/tax';
import { WHOLE_NUMBER_UNITS, SELLER_STATE } from '../utils/constants';
import { formatINR, formatNumber } from '../utils/format';
import useDebounce from '../utils/useDebounce';

const emptyLine = () => ({ key: Math.random(), productId: '', selectedProduct: null, quantity: '', rate: '' });

export default function OrderForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const [customerId, setCustomerId] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [lines, setLines] = useState([emptyLine()]);
  const [productSearch, setProductSearch] = useState({});
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const debouncedCustomerSearch = useDebounce(customerSearch);
  const debouncedProductSearch = useDebounce(productSearch);

  const customers = useQuery({
    queryKey: ['customers', 'picker', debouncedCustomerSearch],
    enabled: debouncedCustomerSearch.trim().length > 0,
    queryFn: async () => (await api.get('/customers', { params: { q: debouncedCustomerSearch.trim(), limit: 10 } })).data.data,
  });
  const productQueries = useQueries({
    queries: lines.map((line) => {
      const q = (debouncedProductSearch[line.key] || '').trim();
      return {
        queryKey: ['products', 'picker', q],
        enabled: q.length > 0,
        queryFn: async () => (await api.get('/products', { params: { q, limit: 10 } })).data.data,
      };
    }),
  });
  const existing = useQuery({ queryKey: ['order', id], enabled: isEdit, queryFn: async () => (await api.get(`/orders/${id}`)).data.data });

  useEffect(() => {
    const o = existing.data;
    if (!o) return;
    setCustomerId(o.customer);
    setSelectedCustomer({ _id: o.customer, ...o.customerSnapshot });
    setNotes(o.notes || '');
    setLines(o.items.map((i) => ({
      key: Math.random(),
      productId: i.product,
      selectedProduct: { _id: i.product, sku: i.sku, name: i.name, unit: i.unit, gstRate: i.gstRate },
      quantity: String(i.quantity),
      rate: String(i.rate),
    })));
  }, [existing.data]);

  const save = useMutation({
    mutationFn: (body) => (isEdit ? api.put(`/orders/${id}`, body) : api.post('/orders', body)),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['order', res.data.data._id] });
      toast(isEdit ? 'Order saved' : `Draft ${res.data.data.orderNumber} created`);
      navigate(`/orders/${res.data.data._id}`);
    },
    onError: (err) => { setErrors(fieldErrors(err)); setServerError(errorMessage(err)); },
  });

  if (isEdit && existing.isLoading) return <Spinner />;
  const failed = existing.error;
  if (failed) return <ErrorBox message={errorMessage(failed)} />;
  if (isEdit && existing.data.status !== 'Draft') {
    return <ErrorBox message={`Only Draft orders can be edited. This order is ${existing.data.status}.`} />;
  }

  const productResults = productQueries.flatMap((query) => query.data || []);
  const productById = Object.fromEntries([
    ...lines.map((line) => line.selectedProduct).filter(Boolean),
    ...productResults,
  ].map((p) => [p._id, p]));
  const customer = selectedCustomer;
  const priced = lines.map((l) => ({ ...l, gstRate: productById[l.productId]?.gstRate }));
  const preview = previewTotals(priced, customer?.state);

  const setLine = (key, patch) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const pickProduct = (key, product) => {
    setLine(key, { productId: product._id, selectedProduct: product, rate: String(product.price) });
    setProductSearch({ ...productSearch, [key]: '' });
  };
  const chosen = new Set(lines.map((l) => l.productId).filter(Boolean));

  const validate = () => {
    const e = {};
    if (!customerId) e.customerId = 'Select a customer';
    lines.forEach((l, i) => {
      const p = productById[l.productId];
      if (!p) e[`items.${i}.productId`] = 'Select a product';
      const qty = Number(l.quantity);
      if (!(qty > 0)) e[`items.${i}.quantity`] = 'Enter a quantity above 0';
      else if (p && WHOLE_NUMBER_UNITS.includes(p.unit) && !Number.isInteger(qty)) e[`items.${i}.quantity`] = `Whole numbers only for ${p.unit}`;
      if (l.rate === '' || Number(l.rate) < 0) e[`items.${i}.rate`] = 'Enter a rate';
    });
    return e;
  };

  const submit = (ev) => {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) return;
    save.mutate({
      customerId,
      notes,
      items: lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity), rate: Number(l.rate) })),
    });
  };

  return (
    <>
      <div className="page-head">
        <div>
          <Link to={isEdit ? `/orders/${id}` : '/orders'} className="back">Back</Link>
          <h1>{isEdit ? `Edit ${existing.data.orderNumber}` : 'New sales order'}</h1>
        </div>
      </div>

      <form onSubmit={submit} noValidate>
        {serverError && <div className="alert alert-error" role="alert">{serverError}</div>}

        <section className="panel">
          <div className="form-grid">
            <Field label="Customer" error={errors.customerId}>
              <input
                value={customerSearch}
                placeholder={selectedCustomer ? 'Search to change customer' : 'Search by customer name or phone'}
                onChange={(e) => {
                  setCustomerSearch(e.target.value);
                  setSelectedCustomer(null);
                  setCustomerId('');
                }}
                aria-label="Search customers"
              />
              {selectedCustomer && <div className="picker-selected">{selectedCustomer.name} ({selectedCustomer.state})</div>}
              {customers.isError && <div className="field-error">{errorMessage(customers.error)}</div>}
              {debouncedCustomerSearch.trim() && customers.isLoading && <div className="muted small">Searching customers...</div>}
              {customerSearch.trim() === debouncedCustomerSearch.trim() && customerSearch.trim() && customers.data && (
                <div className="picker-results">
                  {customers.data.length ? customers.data.map((c) => (
                    <button type="button" className="picker-option" key={c._id} onClick={() => {
                      setSelectedCustomer(c);
                      setCustomerId(c._id);
                      setCustomerSearch('');
                    }}>
                      {c.name} ({c.state}) · {c.phone}
                    </button>
                  )) : <span className="muted small">No matching customers</span>}
                </div>
              )}
            </Field>
            <div className="tax-note">
              {customer ? (
                customer.state === SELLER_STATE
                  ? <>Customer is in <strong>{SELLER_STATE}</strong>: GST is split into <strong>CGST + SGST</strong>.</>
                  : <>Customer is in <strong>{customer.state}</strong>: <strong>IGST</strong> applies.</>
              ) : 'Pick a customer to see which GST applies.'}
            </div>
          </div>
        </section>

        <section className="panel flush">
          <div className="table-wrap">
            <table className="table lines">
              <thead><tr><th style={{ width: '32%' }}>Product</th><th className="num">In stock</th><th>Quantity</th><th>Rate (before GST)</th><th className="num">GST</th><th className="num">Line total</th><th /></tr></thead>
              <tbody>
                {lines.map((l, i) => {
                  const p = productById[l.productId];
                  return (
                    <tr key={l.key}>
                      <td>
                        <input
                          value={productSearch[l.key] || ''}
                          placeholder={l.selectedProduct ? 'Search to change product' : 'Search by product name or SKU'}
                          onChange={(e) => {
                            setProductSearch({ ...productSearch, [l.key]: e.target.value });
                            setLine(l.key, { productId: '', selectedProduct: null });
                          }}
                          aria-label="Search products"
                        />
                        {p && <div className="picker-selected">{p.name} ({p.sku})</div>}
                        {productQueries[i].isError && <div className="field-error">{errorMessage(productQueries[i].error)}</div>}
                        {(debouncedProductSearch[l.key] || '').trim() && productQueries[i].isLoading && <div className="muted small">Searching products...</div>}
                        {(productSearch[l.key] || '').trim() === (debouncedProductSearch[l.key] || '').trim()
                          && (productSearch[l.key] || '').trim() && productQueries[i].data && (
                          <div className="picker-results">
                            {productQueries[i].data.filter((x) => !chosen.has(x._id) || x._id === l.productId).length
                              ? productQueries[i].data.filter((x) => !chosen.has(x._id) || x._id === l.productId).map((x) => (
                                <button type="button" className="picker-option" key={x._id} onClick={() => pickProduct(l.key, x)}>
                                  {x.name} ({x.sku}) · {formatNumber(x.stock)} {x.unit}
                                </button>
                              ))
                              : <span className="muted small">No matching products available</span>}
                          </div>
                        )}
                        {errors[`items.${i}.productId`] && <div className="field-error">{errors[`items.${i}.productId`]}</div>}
                      </td>
                      <td className="num">{p && Number.isFinite(p.stock) ? `${formatNumber(p.stock)} ${p.unit}` : '-'}</td>
                      <td>
                        <input type="number" min="0" step="any" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} aria-label="Quantity" />
                        {errors[`items.${i}.quantity`] && <div className="field-error">{errors[`items.${i}.quantity`]}</div>}
                      </td>
                      <td>
                        <input type="number" min="0" step="0.01" value={l.rate} onChange={(e) => setLine(l.key, { rate: e.target.value })} aria-label="Rate" />
                        {errors[`items.${i}.rate`] && <div className="field-error">{errors[`items.${i}.rate`]}</div>}
                      </td>
                      <td className="num">{p ? `${p.gstRate}%` : '-'}</td>
                      <td className="num">{formatINR(preview.rows[i].total)}</td>
                      <td>{lines.length > 1 && <button type="button" className="btn btn-link danger" onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>Remove</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {errors.items && <div className="field-error pad">{errors.items}</div>}
          <div className="pad"><button type="button" className="btn btn-ghost" onClick={() => setLines([...lines, emptyLine()])}>Add item</button></div>
        </section>

        <div className="grid-2">
          <section className="panel">
            <Field label="Notes (optional)"><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field>
          </section>
          <section className="panel totals">
            <div><span>Subtotal</span><span>{formatINR(preview.totals.subtotal)}</span></div>
            {preview.intra ? (
              <>
                <div><span>CGST</span><span>{formatINR(preview.totals.cgst)}</span></div>
                <div><span>SGST</span><span>{formatINR(preview.totals.sgst)}</span></div>
              </>
            ) : (
              <div><span>IGST</span><span>{formatINR(preview.totals.igst)}</span></div>
            )}
            <div className="grand"><span>Grand total</span><span>{formatINR(preview.totals.grandTotal)}</span></div>
            <p className="muted small">Preview only. The server recalculates the final amounts when you save.</p>
          </section>
        </div>

        <div className="form-actions">
          <Link className="btn btn-ghost" to={isEdit ? `/orders/${id}` : '/orders'}>Cancel</Link>
          <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving...' : isEdit ? 'Save changes' : 'Save as draft'}</button>
        </div>
      </form>
    </>
  );
}
