import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage, fieldErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useDebounce from '../utils/useDebounce';
import { QueryState, Empty, Pagination, Modal, Field, ConfirmDialog } from '../components/ui';
import { UNITS, GST_RATES, WHOLE_NUMBER_UNITS } from '../utils/constants';
import { formatINR, formatNumber } from '../utils/format';

const blank = { sku: '', name: '', unit: 'Pcs', price: '', gstRate: 18, openingStock: '', reorderLevel: '' };

function validate(f, isNew) {
  const e = {};
  const whole = WHOLE_NUMBER_UNITS.includes(f.unit);
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(f.sku.trim())) e.sku = 'Use 2-30 letters, numbers, - or _';
  if (f.name.trim().length < 2) e.name = 'Enter the product name';
  if (f.price === '' || Number(f.price) < 0) e.price = 'Enter a price of 0 or more';
  if (isNew) {
    if (f.openingStock === '' || Number(f.openingStock) < 0) e.openingStock = 'Enter opening stock (0 or more)';
    else if (whole && !Number.isInteger(Number(f.openingStock))) e.openingStock = `Whole numbers only for ${f.unit}`;
  }
  if (f.reorderLevel === '' || Number(f.reorderLevel) < 0) e.reorderLevel = 'Enter a reorder level (0 or more)';
  else if (whole && !Number.isInteger(Number(f.reorderLevel))) e.reorderLevel = `Whole numbers only for ${f.unit}`;
  return e;
}

function ProductForm({ product, onClose }) {
  const qc = useQueryClient();
  const toast = useToast();
  const isNew = !product;
  const [form, setForm] = useState(product ? { ...product } : blank);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const save = useMutation({
    mutationFn: (body) => (isNew ? api.post('/products', body) : api.put(`/products/${product._id}`, body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast(isNew ? 'Product added' : 'Product updated');
      onClose();
    },
    onError: (err) => { setErrors(fieldErrors(err)); setServerError(errorMessage(err)); },
  });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    const found = validate(form, isNew);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) return;
    const body = {
      sku: form.sku.trim().toUpperCase(), name: form.name.trim(), unit: form.unit,
      price: Number(form.price), gstRate: Number(form.gstRate), reorderLevel: Number(form.reorderLevel),
    };
    if (isNew) body.openingStock = Number(form.openingStock);
    save.mutate(body);
  };

  return (
    <Modal title={isNew ? 'Add product' : 'Edit product'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {serverError && <div className="alert alert-error" role="alert">{serverError}</div>}
        <div className="form-grid">
          <Field label="SKU" error={errors.sku} hint="Must be unique"><input value={form.sku} onChange={set('sku')} style={{ textTransform: 'uppercase' }} autoFocus /></Field>
          <Field label="Name" error={errors.name}><input value={form.name} onChange={set('name')} /></Field>
          <Field label="Unit" error={errors.unit}>
            <select value={form.unit} onChange={set('unit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
          </Field>
          <Field label="Selling price (before GST)" error={errors.price}><input type="number" step="0.01" min="0" value={form.price} onChange={set('price')} /></Field>
          <Field label="GST rate" error={errors.gstRate}>
            <select value={form.gstRate} onChange={set('gstRate')}>{GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}</select>
          </Field>
          <Field label="Reorder level" error={errors.reorderLevel}><input type="number" step="any" min="0" value={form.reorderLevel} onChange={set('reorderLevel')} /></Field>
          {isNew ? (
            <Field label="Opening stock" error={errors.openingStock} hint="Recorded as the first stock ledger entry"><input type="number" step="any" min="0" value={form.openingStock} onChange={set('openingStock')} /></Field>
          ) : (
            <Field label="Current stock" hint="Changes only through orders, so it cannot be edited here">
              <input value={`${formatNumber(product.stock)} ${product.unit}`} disabled />
            </Field>
          )}
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving...' : 'Save product'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Products() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const q = useDebounce(search);

  const list = useQuery({
    queryKey: ['products', q, lowOnly, page],
    queryFn: async () => (await api.get('/products', { params: { q, page, limit: 10, lowStock: lowOnly || undefined } })).data,
    placeholderData: (prev) => prev,
  });

  const del = useMutation({
    mutationFn: (id) => api.delete(`/products/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); toast('Product deleted'); setDeleting(null); },
    onError: (err) => { toast(errorMessage(err), 'error'); setDeleting(null); },
  });

  return (
    <>
      <div className="page-head">
        <h1>Products and stock</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>Add product</button>
      </div>
      <div className="toolbar">
        <input className="search" placeholder="Search by name or SKU" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <label className="check"><input type="checkbox" checked={lowOnly} onChange={(e) => { setLowOnly(e.target.checked); setPage(1); }} /> Low stock only</label>
      </div>
      <div className="panel flush">
        <QueryState
          query={list} errorText={errorMessage} isEmpty={list.data?.data.length === 0}
          empty={<Empty title={q || lowOnly ? 'No products match' : 'No products yet'} hint={q || lowOnly ? 'Clear the search or filter.' : 'Add a product to start tracking stock.'} />}
        >
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>SKU</th><th>Name</th><th>Unit</th><th className="num">Price</th><th className="num">GST</th><th className="num">Stock</th><th className="num">Reorder at</th><th /></tr></thead>
              <tbody>
                {list.data?.data.map((p) => {
                  const low = p.stock <= p.reorderLevel;
                  return (
                    <tr key={p._id}>
                      <td className="mono">{p.sku}</td>
                      <td>{p.name}</td>
                      <td>{p.unit}</td>
                      <td className="num">{formatINR(p.price)}</td>
                      <td className="num">{p.gstRate}%</td>
                      <td className={`num ${low ? 'low' : ''}`}>{formatNumber(p.stock)}{low && <span className="tag-low">Low</span>}</td>
                      <td className="num">{formatNumber(p.reorderLevel)}</td>
                      <td className="actions">
                        <Link className="btn btn-link" to={`/products/${p._id}/ledger`}>Ledger</Link>
                        <button className="btn btn-link" onClick={() => setEditing(p)}>Edit</button>
                        {isAdmin && <button className="btn btn-link danger" onClick={() => setDeleting(p)}>Delete</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination meta={list.data?.meta} onChange={setPage} />
        </QueryState>
      </div>

      {editing && <ProductForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          danger title="Delete product" confirmText="Delete product" busy={del.isPending}
          message={`Delete ${deleting.name}? Products used in orders cannot be deleted.`}
          onConfirm={() => del.mutate(deleting._id)} onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
