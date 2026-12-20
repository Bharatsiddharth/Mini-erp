const express = require('express');
const c = require('../controllers');
const v = require('../validators/schemas');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();
const { ADMIN, SALES } = ROLES;
const anyRole = authorize(ADMIN, SALES);
const adminOnly = authorize(ADMIN);
const id = validate(v.idParam, 'params');

// Public
router.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok' } }));
router.post('/auth/login', validate(v.login), c.auth.login);

// Everything below needs a valid JWT
router.use(authenticate);
router.get('/auth/me', c.auth.me);

// Customers: both roles can create/edit, only Admin can delete
router.get('/customers', anyRole, validate(v.customerQuery, 'query'), c.customers.list);
router.post('/customers', anyRole, validate(v.customer), c.customers.create);
router.get('/customers/:id', anyRole, id, c.customers.get);
router.put('/customers/:id', anyRole, id, validate(v.customer), c.customers.update);
router.delete('/customers/:id', adminOnly, id, c.customers.remove);

// Products
router.get('/products', anyRole, validate(v.productQuery, 'query'), c.products.list);
router.post('/products', anyRole, validate(v.productCreate), c.products.create);
router.get('/products/:id', anyRole, id, c.products.get);
router.put('/products/:id', anyRole, id, validate(v.productUpdate), c.products.update);
router.delete('/products/:id', adminOnly, id, c.products.remove);
router.get('/products/:id/ledger', anyRole, id, validate(v.ledgerQuery, 'query'), c.products.ledger);

// Orders (cancel is open to both roles at route level; the service enforces Admin-only for Confirmed orders)
router.get('/orders', anyRole, validate(v.orderQuery, 'query'), c.orders.list);
router.get('/orders/export', anyRole, validate(v.orderQuery, 'query'), c.orders.exportExcel);
router.post('/orders', anyRole, validate(v.order), c.orders.create);
router.get('/orders/:id', anyRole, id, c.orders.get);
router.put('/orders/:id', anyRole, id, validate(v.order), c.orders.update);
router.post('/orders/:id/confirm', anyRole, id, c.orders.confirm);
router.post('/orders/:id/cancel', anyRole, id, validate(v.cancel), c.orders.cancel);
router.post('/orders/:id/invoice', anyRole, id, c.orders.invoice);
router.get('/orders/:id/audit', anyRole, id, c.orders.audit);

// Invoices
router.get('/invoices', anyRole, validate(v.invoiceQuery, 'query'), c.invoices.list);
router.get('/invoices/:id', anyRole, id, c.invoices.get);

router.get('/dashboard', anyRole, c.dashboard.summary);

// Admin-only activity feed
router.get('/audit', adminOnly, validate(v.auditQuery, 'query'), c.audit.list);

module.exports = router;
