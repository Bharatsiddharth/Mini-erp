import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import useDebounce from '../utils/useDebounce';
import { QueryState, Empty, Pagination, StatusBadge } from '../components/ui';
import { ORDER_STATUSES } from '../utils/constants';
import { formatDate, formatINR } from '../utils/format';

export default function Orders() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounce(search);

  const list = useQuery({
    queryKey: ['orders', q, status, page],
    queryFn: async () => (await api.get('/orders', { params: { q, status: status || undefined, page, limit: 10 } })).data,
    placeholderData: (prev) => prev,
  });

  const exportExcel = async () => {
    try {
      const res = await api.get('/orders/export', { params: { q, status: status || undefined }, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'orders.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Sales orders</h1>
        <div className="head-actions">
          <button className="btn btn-ghost" onClick={exportExcel}>Export to Excel</button>
          <Link className="btn btn-primary" to="/orders/new">New order</Link>
        </div>
      </div>
      <div className="toolbar">
        <input className="search" placeholder="Search by order number or customer" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <select value={status} onChange={(e) => { setPage(1); e.target.value ? setParams({ status: e.target.value }) : setParams({}); }}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="panel flush">
        <QueryState
          query={list} errorText={errorMessage} isEmpty={list.data?.data.length === 0}
          empty={<Empty title={q || status ? 'No orders match' : 'No orders yet'} hint={q || status ? 'Clear the search or status filter.' : 'Create your first sales order.'} action={!q && !status && <Link className="btn btn-primary" to="/orders/new">New order</Link>} />}
        >
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Status</th><th className="num">Total</th><th>Created by</th></tr></thead>
              <tbody>
                {list.data?.data.map((o) => (
                  <tr key={o._id}>
                    <td><Link className="mono" to={`/orders/${o._id}`}>{o.orderNumber}</Link></td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td>{o.customerSnapshot?.name}<div className="muted small">{o.customerSnapshot?.state}</div></td>
                    <td><StatusBadge status={o.status} /></td>
                    <td className="num">{formatINR(o.totals.grandTotal)}</td>
                    <td>{o.createdBy?.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={list.data?.meta} onChange={setPage} />
        </QueryState>
      </div>
    </>
  );
}
