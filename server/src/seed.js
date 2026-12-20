// Usage: npm run seed   (WARNING: wipes all collections first)
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Customer = require('./models/Customer');
const Product = require('./models/Product');
const Order = require('./models/Order');
const Invoice = require('./models/Invoice');
const StockLedger = require('./models/StockLedger');
const Counter = require('./models/Counter');
const AuditLog = require('./models/AuditLog');
const productService = require('./services/productService');

const customers = [
  { name: 'Agrawal General Store', phone: '9425011111', email: 'agrawal@example.com', billingAddress: '45 Sarafa Bazaar, Indore', state: 'Madhya Pradesh', gstin: '23AABCU9603R1ZX' },
  { name: 'Gupta Kirana Bhandar', phone: '9893022222', billingAddress: 'Shop 7, New Market, Bhopal', state: 'Madhya Pradesh' },
  { name: 'Mehta Retail Mart', phone: '9820033333', email: 'mehta@example.com', billingAddress: '21 Dadar West, Mumbai', state: 'Maharashtra', gstin: '27AAACR5055K1Z7' },
  { name: 'Patel Super Bazaar', phone: '9824044444', billingAddress: '88 CG Road, Ahmedabad', state: 'Gujarat', gstin: '24AAACC1206D1ZM' },
  { name: 'Sharma Traders Jaipur', phone: '9414055555', email: 'sharma@example.com', billingAddress: '12 Johari Bazaar, Jaipur', state: 'Rajasthan', gstin: '08AAECS4378M1Z5' },
];

const products = [
  { sku: 'RICE-BAS-25', name: 'Basmati Rice 25kg Bag', unit: 'Pcs', price: 2150, gstRate: 5, openingStock: 120, reorderLevel: 20 },
  { sku: 'ATTA-10', name: 'Wheat Atta 10kg', unit: 'Pcs', price: 410, gstRate: 0, openingStock: 200, reorderLevel: 40 },
  { sku: 'OIL-SOY-15', name: 'Soybean Oil 15L Tin', unit: 'Pcs', price: 1980, gstRate: 5, openingStock: 60, reorderLevel: 15 },
  { sku: 'SUGAR-50', name: 'Sugar (loose)', unit: 'Kg', price: 42, gstRate: 5, openingStock: 1500, reorderLevel: 300 },
  { sku: 'TEA-CTC-1', name: 'CTC Tea 1kg Pack', unit: 'Pcs', price: 320, gstRate: 5, openingStock: 8, reorderLevel: 10 },
  { sku: 'SOAP-BOX-48', name: 'Bath Soap (box of 48)', unit: 'Box', price: 1450, gstRate: 18, openingStock: 40, reorderLevel: 10 },
  { sku: 'DET-PWD-5', name: 'Detergent Powder 5kg', unit: 'Pcs', price: 560, gstRate: 18, openingStock: 90, reorderLevel: 25 },
  { sku: 'BISC-CTN-24', name: 'Biscuits Carton (24 packs)', unit: 'Box', price: 720, gstRate: 18, openingStock: 75, reorderLevel: 20 },
  { sku: 'COLA-CRT-24', name: 'Soft Drink Crate (24 bottles)', unit: 'Box', price: 860, gstRate: 28, openingStock: 50, reorderLevel: 12 },
  { sku: 'NOTE-REG-12', name: 'Notebook Pack (12 pcs)', unit: 'Box', price: 540, gstRate: 12, openingStock: 35, reorderLevel: 10 },
];

(async () => {
  try {
    await connectDB();
    await Promise.all([User, Customer, Product, Order, Invoice, StockLedger, Counter, AuditLog].map((m) => m.deleteMany({})));

    const admin = await User.create({ name: 'Admin User', email: 'admin@shreetraders.in', password: 'Admin@123', role: 'admin' });
    await User.create({ name: 'Sales User', email: 'sales@shreetraders.in', password: 'Sales@123', role: 'sales' });
    await Customer.create(customers);
    for (const p of products) await productService.create(p, admin); // also writes the opening-stock ledger rows

    console.log('Seed complete: 2 users, 5 customers, 10 products.');
    console.log('Admin: admin@shreetraders.in / Admin@123');
    console.log('Sales: sales@shreetraders.in / Sales@123');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
