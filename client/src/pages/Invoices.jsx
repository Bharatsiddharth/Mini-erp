import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import useDebounce from '../utils/useDebounce';
import { QueryState, Empty, Pagination } from '../components/ui';
import { formatDate, formatINR } from '../utils/format';

export default function Invoices() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const list = useQuery({
    queryKey: ['invoices', q, page],
    queryFn: async () => (await api.get('/invoices', { params: { q, page, limit: 10 } })).data,
    placeholderData: (prev) => prev,
  });

  return (
    <>
      <div className="page-head"><h1>Invoices</h1></div>
      <div className="toolbar">
        <input className="search" placeholder="Search by invoice, order or customer" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>
      <div className="panel flush">
        <QueryState query={list} errorText={errorMessage} isEmpty={list.data?.data.length === 0}
          empty={<Empty title={q ? 'No invoices match' : 'No invoices yet'} hint={q ? 'Try another search.' : 'Open a confirmed order and choose Generate invoice.'} />}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Invoice</th><th>Date</th><th>Order</th><th>Customer</th><th className="num">Total</th></tr></thead>
              <tbody>
                {list.data?.data.map((i) => (
                  <tr key={i._id}>
                    <td><Link className="mono" to={`/invoices/${i._id}`}>{i.invoiceNumber}</Link></td>
                    <td>{formatDate(i.invoiceDate)}</td>
                    <td className="mono"><Link to={`/orders/${i.order}`}>{i.orderNumber}</Link></td>
                    <td>{i.buyer?.name}</td>
                    <td className="num">{formatINR(i.totals.grandTotal)}</td>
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
