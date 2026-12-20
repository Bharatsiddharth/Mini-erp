 const ExcelJS = require('exceljs');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const authService = require('../services/authService');
const customerService = require('../services/customerService');
const productService = require('../services/productService');
const stockService = require('../services/stockService');
const orderService = require('../services/orderService');
const invoiceService = require('../services/invoiceService');
const dashboardService = require('../services/dashboardService');
const auditService = require('../services/auditService');

// Controllers only translate HTTP <-> service calls. Business rules live in /services.

exports.auth = {
  login: asyncHandler(async (req, res) => ok(res, await authService.login(req.body.email, req.body.password))),
  me: asyncHandler(async (req, res) => {
    const { _id, name, email, role } = req.user;
    ok(res, { id: _id, name, email, role });
  }),
};

exports.customers = {
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await customerService.list(req.query);
    ok(res, items, 200, meta);
  }),
  get: asyncHandler(async (req, res) => ok(res, await customerService.getById(req.params.id))),
  create: asyncHandler(async (req, res) => ok(res, await customerService.create(req.body), 201)),
  update: asyncHandler(async (req, res) => ok(res, await customerService.update(req.params.id, req.body))),
  remove: asyncHandler(async (req, res) => {
    await customerService.remove(req.params.id);
    ok(res, { deleted: true });
  }),
};

exports.products = {
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await productService.list(req.query);
    ok(res, items, 200, meta);
  }),
  get: asyncHandler(async (req, res) => ok(res, await productService.getById(req.params.id))),
  create: asyncHandler(async (req, res) => ok(res, await productService.create(req.body, req.user), 201)),
  update: asyncHandler(async (req, res) => ok(res, await productService.update(req.params.id, req.body))),
  remove: asyncHandler(async (req, res) => {
    await productService.remove(req.params.id);
    ok(res, { deleted: true });
  }),
  ledger: asyncHandler(async (req, res) => {
    const { product, entries, meta } = await stockService.getLedger(req.params.id, req.query);
    ok(res, { product, entries }, 200, meta);
  }),
};

exports.orders = {
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await orderService.list(req.query);
    ok(res, items, 200, meta);
  }),
  get: asyncHandler(async (req, res) => ok(res, await orderService.getById(req.params.id))),
  create: asyncHandler(async (req, res) => ok(res, await orderService.create(req.body, req.user), 201)),
  update: asyncHandler(async (req, res) => ok(res, await orderService.update(req.params.id, req.body, req.user))),
  confirm: asyncHandler(async (req, res) => ok(res, await orderService.confirm(req.params.id, req.user))),
  cancel: asyncHandler(async (req, res) => ok(res, await orderService.cancel(req.params.id, req.user, req.body.reason))),
  audit: asyncHandler(async (req, res) => ok(res, await auditService.forOrder(req.params.id))),
  invoice: asyncHandler(async (req, res) => ok(res, await invoiceService.generateForOrder(req.params.id, req.user), 201)),
  exportExcel: asyncHandler(async (req, res) => {
    const orders = await orderService.listForExport(req.query);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Orders');
    ws.columns = [
      { header: 'Order No', key: 'orderNumber', width: 16 },
      { header: 'Date', key: 'date', width: 12 },
      { header: 'Customer', key: 'customer', width: 28 },
      { header: 'State', key: 'state', width: 18 },
      { header: 'GSTIN', key: 'gstin', width: 18 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Subtotal', key: 'subtotal', width: 14 },
      { header: 'CGST', key: 'cgst', width: 12 },
      { header: 'SGST', key: 'sgst', width: 12 },
      { header: 'IGST', key: 'igst', width: 12 },
      { header: 'Grand Total', key: 'grandTotal', width: 16 },
    ];
    ws.getRow(1).font = { bold: true };
    orders.forEach((o) =>
      ws.addRow({
        orderNumber: o.orderNumber,
        date: o.createdAt.toISOString().slice(0, 10),
        customer: o.customerSnapshot?.name,
        state: o.customerSnapshot?.state,
        gstin: o.customerSnapshot?.gstin || '',
        status: o.status,
        ...o.totals,
      })
    );
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="orders.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  }),
};

exports.invoices = {
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await invoiceService.list(req.query);
    ok(res, items, 200, meta);
  }),
  get: asyncHandler(async (req, res) => ok(res, await invoiceService.getById(req.params.id))),
};

exports.dashboard = { summary: asyncHandler(async (req, res) => ok(res, await dashboardService.getSummary())) };

exports.audit = {
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await auditService.list(req.query);
    ok(res, items, 200, meta);
  }),
};
