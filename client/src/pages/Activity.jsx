import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { QueryState, Empty, Pagination } from '../components/ui';
import { formatDateTime } from '../utils/format';

const LABEL = { CREATED: 'Created', UPDATED: 'Edited', CONFIRMED: 'Confirmed', CANCELLED: 'Cancelled', INVOICED: 'Invoice generated' };

export default function Activity() {
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ['audit', page],
    queryFn: async () => (await api.get('/audit', { params: { page, limit: 15 } })).data,
    placeholderData: (prev) => prev,
  });

  return (
    <>
      <div className="page-head"><h1>Activity log</h1></div>
      <div className="panel flush">
        <QueryState query={list} errorText={errorMessage} isEmpty={list.data?.data.length === 0} empty={<Empty title="No activity yet" hint="Order actions will be listed here." />}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>When</th><th>Order</th><th>Action</th><th>By</th><th>Note</th></tr></thead>
              <tbody>
                {list.data?.data.map((a) => (
                  <tr key={a._id}>
                    <td>{formatDateTime(a.createdAt)}</td>
                    <td><Link className="mono" to={`/orders/${a.order}`}>{a.orderNumber}</Link></td>
                    <td>{LABEL[a.action]}</td>
                    <td>{a.user?.name}</td>
                    <td className="muted">{a.note}</td>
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
