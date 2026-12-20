require('dotenv').config();
process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const Order = require('../src/models/Order');
const Customer = require('../src/models/Customer');
const Product = require('../src/models/Product');
const StockLedger = require('../src/models/StockLedger');
const User = require('../src/models/User');
const orderService = require('../src/services/orderService');

const mongoTestUri = process.env.MONGO_TEST_URI;
const describeWithMongo = mongoTestUri ? describe : describe.skip;
const dbName = `shree_traders_test_${process.pid}_${Date.now()}`;
const runId = `${process.pid}-${Date.now()}`;

describeWithMongo('MongoDB transaction concurrency', () => {
  let user;
  let customer;

  beforeAll(async () => {
    await mongoose.connect(mongoTestUri, { dbName });
    user = await User.create({
      name: 'Transaction Test Admin',
      email: `transaction-admin-${runId}@example.test`,
      password: 'test-password',
      role: 'admin',
    });
    customer = await Customer.create({
      name: 'Transaction Test Customer',
      phone: String(Date.now()).slice(-10),
      billingAddress: 'Test address, Indore',
      state: 'Madhya Pradesh',
    });
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }, 30000);

  async function createDrafts(suffix, { stock, orderCount, quantity }) {
    const product = await Product.create({
      sku: `TX-${runId}-${suffix}`.slice(0, 30),
      name: `Transaction test ${suffix}`,
      unit: 'Pcs',
      price: 10,
      gstRate: 0,
      openingStock: stock,
      stock,
      reorderLevel: 0,
    });
    const orders = await Order.create(
      Array.from({ length: orderCount }, (_, index) => ({
        orderNumber: `SO-TX-${runId}-${suffix}-${index}`,
        customer: customer._id,
        customerSnapshot: {
          name: customer.name,
          phone: customer.phone,
          state: customer.state,
          billingAddress: customer.billingAddress,
        },
        items: [{
          product: product._id,
          sku: product.sku,
          name: product.name,
          unit: product.unit,
          quantity,
          rate: 10,
          gstRate: 0,
          taxableValue: quantity * 10,
          cgst: 0,
          sgst: 0,
          igst: 0,
          lineTotal: quantity * 10,
        }],
        taxType: 'INTRA',
        totals: { subtotal: quantity * 10, totalTax: 0, grandTotal: quantity * 10 },
        status: 'Draft',
        createdBy: user._id,
      }))
    );
    return { product, orders };
  }

  test('concurrent confirmations cannot oversell the same stock', async () => {
    const { product, orders } = await createDrafts('oversell', { stock: 1, orderCount: 2, quantity: 1 });
    const results = await Promise.allSettled(orders.map((order) => orderService.confirm(order._id, user)));

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(await Product.findById(product._id).select('stock').lean()).toMatchObject({ stock: 0 });
    expect(await Order.countDocuments({ _id: { $in: orders.map((o) => o._id) }, status: 'Confirmed' })).toBe(1);
    expect(await StockLedger.countDocuments({ product: product._id, type: 'SALE' })).toBe(1);
  }, 30000);

  test('a concurrent confirm and cancel leaves stock and order state consistent', async () => {
    const { product, orders: [order] } = await createDrafts('confirm-cancel', { stock: 5, orderCount: 1, quantity: 2 });
    await Promise.allSettled([
      orderService.confirm(order._id, user),
      orderService.cancel(order._id, user, 'Concurrency test'),
    ]);

    const [finalOrder, finalProduct, sales, reversals] = await Promise.all([
      Order.findById(order._id).lean(),
      Product.findById(product._id).select('stock').lean(),
      StockLedger.countDocuments({ order: order._id, type: 'SALE' }),
      StockLedger.countDocuments({ order: order._id, type: 'REVERSAL' }),
    ]);
    expect(['Confirmed', 'Cancelled']).toContain(finalOrder.status);
    if (finalOrder.status === 'Confirmed') {
      expect(finalProduct.stock).toBe(3);
      expect(sales).toBe(1);
      expect(reversals).toBe(0);
    } else {
      expect(finalProduct.stock).toBe(5);
      expect(sales).toBe(reversals);
    }
  }, 30000);
});
