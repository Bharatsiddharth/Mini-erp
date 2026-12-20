import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { QueryState, Empty, Pagination } from '../components/ui';
import { formatDateTime, formatNumber } from '../utils/format';

const LABEL = { OPENING: 'Opening stock', SALE: 'Sale', REVERSAL: 'Reversal (cancel)' };

export default function ProductLedger() {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['ledger', id, page],
    queryFn: async () => (await api.get(`/products/${id}/ledger`, { params: { page, limit: 15 } })).data,
    placeholderData: (prev) => prev,
  });
  const product = q.data?.data.product;

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/products" className="back">Back to products</Link>
          <h1>Stock ledger{product ? `: ${product.name}` : ''}</h1>
          {product && <p className="muted">SKU {product.sku} · Current stock <strong>{formatNumber(product.stock)} {product.unit}</strong></p>}
        </div>
      </div>
      <div className="panel flush">
        <QueryState query={q} errorText={errorMessage} isEmpty={q.data?.data.entries.length === 0} empty={<Empty title="No stock movements yet" />}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Type</th><th>Reference</th><th className="num">In</th><th className="num">Out</th><th className="num">Balance</th><th>User</th></tr></thead>
              <tbody>
                {q.data?.data.entries.map((e) => (
                  <tr key={e._id}>
                    <td>{formatDateTime(e.createdAt)}</td>
                    <td>{LABEL[e.type]}</td>
                    <td className="mono">{e.reference}</td>
                    <td className="num in">{e.qtyIn ? `+${formatNumber(e.qtyIn)}` : ''}</td>
                    <td className="num out">{e.qtyOut ? `-${formatNumber(e.qtyOut)}` : ''}</td>
                    <td className="num"><strong>{formatNumber(e.runningBalance)}</strong></td>
                    <td>{e.user?.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={q.data?.meta} onChange={setPage} />
        </QueryState>
      </div>
    </>
  );
}
