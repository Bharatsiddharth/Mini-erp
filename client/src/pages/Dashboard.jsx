import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { QueryState, Empty, StatusBadge } from '../components/ui';
import { formatINR, formatNumber } from '../utils/format';
import { ORDER_STATUSES } from '../utils/constants';

export default function Dashboard() {
  const q = useQuery({ queryKey: ['dashboard'], queryFn: async () => (await api.get('/dashboard')).data.data });
  const d = q.data;

  return (
    <>
      <div className="page-head"><h1>Dashboard</h1></div>
      <QueryState query={q} errorText={errorMessage} isEmpty={false}>
        {d && (
          <>
            <section className="stat-row">
              <div className="stat stat-main">
                <div className="muted">Sales in {d.month.label}</div>
                <div className="stat-value">{formatINR(d.month.salesTotal)}</div>
                <div className="muted">{d.month.orders} confirmed or invoiced orders</div>
              </div>
              {ORDER_STATUSES.map((s) => (
                <Link key={s} to={`/orders?status=${s}`} className="stat">
                  <StatusBadge status={s} />
                  <div className="stat-value">{d.orderStatusCounts[s]}</div>
                  <div className="muted">orders</div>
                </Link>
              ))}
            </section>

            <div className="grid-2">
              <section className="panel">
                <h2>Top 5 products by quantity sold</h2>
                {d.topProducts.length === 0 ? (
                  <Empty title="No sales yet" hint="Confirm an order and it will show up here." />
                ) : (
                  <table className="table">
                    <thead><tr><th>Product</th><th className="num">Qty sold</th><th className="num">Value (before tax)</th></tr></thead>
                    <tbody>
                      {d.topProducts.map((p) => (
                        <tr key={p._id}>
                          <td>{p.name}<div className="muted small">{p.sku}</div></td>
                          <td className="num">{formatNumber(p.quantity)} {p.unit}</td>
                          <td className="num">{formatINR(p.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              <section className="panel">
                <h2>Low stock</h2>
                {d.lowStock.length === 0 ? (
                  <Empty title="Stock looks healthy" hint="Nothing is at or below its reorder level." />
                ) : (
                  <table className="table">
                    <thead><tr><th>Product</th><th className="num">In stock</th><th className="num">Reorder at</th></tr></thead>
                    <tbody>
                      {d.lowStock.map((p) => (
                        <tr key={p._id}>
                          <td><Link to={`/products/${p._id}/ledger`}>{p.name}</Link><div className="muted small">{p.sku}</div></td>
                          <td className="num low">{formatNumber(p.stock)} {p.unit}</td>
                          <td className="num">{formatNumber(p.reorderLevel)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </div>
          </>
        )}
      </QueryState>
    </>
  );
}
