jest.mock('../src/models/Order', () => ({
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock('../src/models/Invoice', () => ({
  create: jest.fn(),
}));
jest.mock('../src/services/stockService', () => ({
  findShortages: jest.fn(),
  shortageMessage: jest.fn(() => 'Insufficient stock'),
  deductForOrder: jest.fn(),
  restoreForOrder: jest.fn(),
}));
jest.mock('../src/services/counterService', () => ({
  nextNumber: jest.fn(),
}));
jest.mock('../src/services/auditService', () => ({
  log: jest.fn(),
}));

const mongoose = require('mongoose');
const Order = require('../src/models/Order');
const Invoice = require('../src/models/Invoice');
const stockService = require('../src/services/stockService');
const counterService = require('../src/services/counterService');
const auditService = require('../src/services/auditService');
const orderService = require('../src/services/orderService');
const invoiceService = require('../src/services/invoiceService');

describe('MongoDB transaction boundaries', () => {
  let session;

  beforeEach(() => {
    jest.clearAllMocks();
    session = {
      withTransaction: jest.fn(async (work) => work()),
      endSession: jest.fn(),
    };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('confirmation includes order, stock, ledger service, and audit in one transaction', async () => {
    const order = { _id: 'order-1', status: 'Draft', items: [{ product: 'product-1', quantity: 2 }] };
    const claimed = { ...order, status: 'Confirmed' };
    Order.findById.mockReturnValue({ session: jest.fn().mockResolvedValue(order) });
    Order.findOneAndUpdate.mockResolvedValue(claimed);
    stockService.findShortages.mockResolvedValue([]);

    await expect(orderService.confirm('order-1', { _id: 'user-1' })).resolves.toBe(claimed);

    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(Order.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'order-1', status: 'Draft' },
      expect.any(Object),
      { new: true, session }
    );
    expect(stockService.findShortages).toHaveBeenCalledWith(order.items, session);
    expect(stockService.deductForOrder).toHaveBeenCalledWith(claimed, 'user-1', session);
    expect(auditService.log).toHaveBeenCalledWith(claimed, 'CONFIRMED', 'user-1', undefined, session);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  test('a stock failure aborts confirmation and releases the session', async () => {
    const order = { _id: 'order-1', status: 'Draft', items: [] };
    const claimed = { ...order, status: 'Confirmed' };
    Order.findById.mockReturnValue({ session: jest.fn().mockResolvedValue(order) });
    Order.findOneAndUpdate.mockResolvedValue(claimed);
    stockService.findShortages.mockResolvedValue([]);
    stockService.deductForOrder.mockRejectedValue(new Error('stock update failed'));

    await expect(orderService.confirm('order-1', { _id: 'user-1' })).rejects.toThrow('stock update failed');

    expect(auditService.log).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  test('cancellation restores stock and records its audit event in the same transaction', async () => {
    const order = { _id: 'order-1', status: 'Confirmed', items: [] };
    const cancelled = { ...order, status: 'Cancelled' };
    Order.findById.mockReturnValue({ session: jest.fn().mockResolvedValue(order) });
    Order.findOneAndUpdate.mockResolvedValue(cancelled);

    await expect(orderService.cancel('order-1', { _id: 'admin-1', role: 'admin' }, 'Return')).resolves.toBe(cancelled);

    expect(stockService.restoreForOrder).toHaveBeenCalledWith(cancelled, 'admin-1', session);
    expect(auditService.log).toHaveBeenCalledWith(cancelled, 'CANCELLED', 'admin-1', 'Return', session);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  test('invoice creation, order transition, counter, and audit share one transaction', async () => {
    const order = {
      _id: 'order-1',
      status: 'Confirmed',
      orderNumber: 'SO-2026-0001',
      customerSnapshot: { name: 'Buyer' },
      taxType: 'INTRA',
      items: [],
      totals: { grandTotal: 10 },
      toObject() {
        return {
          customerSnapshot: this.customerSnapshot,
          taxType: this.taxType,
          items: this.items,
          totals: this.totals,
        };
      },
    };
    const invoice = { _id: 'invoice-1', invoiceNumber: 'INV-2026-0001' };
    Order.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue(order),
      session: jest.fn().mockResolvedValue(order),
    });
    Order.findOneAndUpdate.mockResolvedValue(order);
    Order.updateOne.mockResolvedValue({ matchedCount: 1 });
    counterService.nextNumber.mockResolvedValue('INV-2026-0001');
    Invoice.create.mockResolvedValue([invoice]);

    await expect(invoiceService.generateForOrder('order-1', { _id: 'user-1' })).resolves.toBe(invoice);

    expect(counterService.nextNumber).toHaveBeenCalledWith('INV');
    expect(Invoice.create).toHaveBeenCalledWith([expect.objectContaining({ order: 'order-1' })], { session });
    expect(Order.updateOne).toHaveBeenCalledWith(
      { _id: 'order-1', status: 'Invoiced' },
      { $set: { invoice: 'invoice-1', invoiceNumber: 'INV-2026-0001' } },
      { session }
    );
    expect(auditService.log).toHaveBeenCalledWith(order, 'INVOICED', 'user-1', 'INV-2026-0001', session);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });
});
