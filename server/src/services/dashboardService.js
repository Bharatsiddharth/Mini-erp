const Order = require('../models/Order');
const Product = require('../models/Product');
const { ORDER_STATUS } = require('../config/constants');

const SOLD = [ORDER_STATUS.CONFIRMED, ORDER_STATUS.INVOICED];
const round2 = (n) => Math.round((n || 0) * 100) / 100;

async function getSummary() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [sales, statusRows, topRows, lowStock] = await Promise.all([
    // A sale counts once an order is confirmed; cancelled orders are excluded by status.
    Order.aggregate([
      { $match: { status: { $in: SOLD }, confirmedAt: { $gte: monthStart, $lt: nextMonth } } },
      { $group: { _id: null, total: { $sum: '$totals.grandTotal' }, orders: { $sum: 1 } } },
    ]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { status: { $in: SOLD } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          sku: { $first: '$items.sku' },
          name: { $first: '$items.name' },
          unit: { $first: '$items.unit' },
          quantity: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.taxableValue' },
        },
      },
      { $sort: { quantity: -1 } },
      { $limit: 5 },
    ]),
    Product.find({ $expr: { $lte: ['$stock', '$reorderLevel'] } })
      .select('sku name unit stock reorderLevel')
      .sort({ stock: 1 })
      .limit(50)
      .lean(),
  ]);

  const orderStatusCounts = Object.fromEntries(Object.values(ORDER_STATUS).map((s) => [s, 0]));
  statusRows.forEach((r) => { orderStatusCounts[r._id] = r.count; });

  return {
    month: { label: now.toLocaleString('en-IN', { month: 'long', year: 'numeric' }), salesTotal: round2(sales[0]?.total), orders: sales[0]?.orders || 0 },
    orderStatusCounts,
    topProducts: topRows.map((r) => ({ ...r, revenue: round2(r.revenue) })),
    lowStock,
  };
}

module.exports = { getSummary };
