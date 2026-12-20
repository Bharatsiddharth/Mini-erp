import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage, fieldErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useDebounce from '../utils/useDebounce';
import { QueryState, Empty, Pagination, Modal, Field, ConfirmDialog } from '../components/ui';
import { STATES, STATE_CODE_BY_NAME, GSTIN_REGEX } from '../utils/constants';

const blank = { name: '', phone: '', email: '', billingAddress: '', state: '', gstin: '' };

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Enter the customer name';
  if (!/^\d{10}$/.test(f.phone.trim())) e.phone = 'Phone must be exactly 10 digits';
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email address';
  if (f.billingAddress.trim().length < 5) e.billingAddress = 'Enter the billing address';
  if (!f.state) e.state = 'Select a state';
  const g = f.gstin.trim().toUpperCase();
  if (g) {
    if (g.length !== 15) e.gstin = 'GSTIN must be exactly 15 characters';
    else if (!GSTIN_REGEX.test(g)) e.gstin = 'GSTIN format is invalid (example: 23AABCU9603R1ZX)';
    else if (f.state && g.slice(0, 2) !== STATE_CODE_BY_NAME[f.state]) {
      e.gstin = `GSTIN must start with ${STATE_CODE_BY_NAME[f.state]} for ${f.state}`;
    }
  }
  return e;
}

function CustomerForm({ customer, onClose }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState(customer ? { ...blank, ...customer } : blank);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const save = useMutation({
    mutationFn: (body) => (customer ? api.put(`/customers/${customer._id}`, body) : api.post('/customers', body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      toast(customer ? 'Customer updated' : 'Customer added');
      onClose();
    },
    onError: (err) => {
      setErrors(fieldErrors(err));
      setServerError(errorMessage(err));
    },
  });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) return;
    save.mutate({
      name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(),
      billingAddress: form.billingAddress.trim(), state: form.state, gstin: form.gstin.trim().toUpperCase(),
    });
  };

  return (
    <Modal title={customer ? 'Edit customer' : 'Add customer'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {serverError && <div className="alert alert-error" role="alert">{serverError}</div>}
        <div className="form-grid">
          <Field label="Name" error={errors.name}><input value={form.name} onChange={set('name')} autoFocus /></Field>
          <Field label="Phone" error={errors.phone}><input value={form.phone} onChange={set('phone')} inputMode="numeric" maxLength={10} /></Field>
          <Field label="Email (optional)" error={errors.email}><input value={form.email || ''} onChange={set('email')} /></Field>
          <Field label="State" error={errors.state}>
            <select value={form.state} onChange={set('state')}>
              <option value="">Select state</option>
              {STATES.map(([, name]) => <option key={name}>{name}</option>)}
            </select>
          </Field>
          <Field label="GSTIN (optional)" error={errors.gstin} hint="15 characters. The first 2 digits are the state code.">
            <input value={form.gstin || ''} onChange={set('gstin')} maxLength={15} style={{ textTransform: 'uppercase' }} />
          </Field>
          <Field label="Billing address" error={errors.billingAddress}>
            <textarea rows={2} value={form.billingAddress} onChange={set('billingAddress')} />
          </Field>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving...' : 'Save customer'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Customers() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | 'new' | customer
  const [deleting, setDeleting] = useState(null);
  const q = useDebounce(search);

  const list = useQuery({
    queryKey: ['customers', q, page],
    queryFn: async () => (await api.get('/customers', { params: { q, page, limit: 10 } })).data,
    placeholderData: (prev) => prev,
  });

  const del = useMutation({
    mutationFn: (id) => api.delete(`/customers/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); toast('Customer deleted'); setDeleting(null); },
    onError: (err) => { toast(errorMessage(err), 'error'); setDeleting(null); },
  });

  return (
    <>
      <div className="page-head">
        <h1>Customers</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>Add customer</button>
      </div>
      <div className="toolbar">
        <input className="search" placeholder="Search by name or phone" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>
      <div className="panel flush">
        <QueryState
          query={list}
          errorText={errorMessage}
          isEmpty={list.data?.data.length === 0}
          empty={<Empty title={q ? 'No customers match your search' : 'No customers yet'} hint={q ? 'Try a different name or phone number.' : 'Add your first customer to start taking orders.'} />}
        >
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Phone</th><th>State</th><th>GSTIN</th><th>Billing address</th><th /></tr></thead>
              <tbody>
                {list.data?.data.map((c) => (
                  <tr key={c._id}>
                    <td>{c.name}<div className="muted small">{c.email}</div></td>
                    <td>{c.phone}</td>
                    <td>{c.state}</td>
                    <td className="mono">{c.gstin || <span className="muted">Unregistered</span>}</td>
                    <td>{c.billingAddress}</td>
                    <td className="actions">
                      <button className="btn btn-link" onClick={() => setEditing(c)}>Edit</button>
                      {isAdmin && <button className="btn btn-link danger" onClick={() => setDeleting(c)}>Delete</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={list.data?.meta} onChange={setPage} />
        </QueryState>
      </div>

      {editing && <CustomerForm customer={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          danger title="Delete customer" confirmText="Delete customer" busy={del.isPending}
          message={`Delete ${deleting.name}? This cannot be undone.`}
          onConfirm={() => del.mutate(deleting._id)} onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
