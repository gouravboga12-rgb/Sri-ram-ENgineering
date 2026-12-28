import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';
import { initDatabase } from './initDb.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'srirama_dev_secret';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// --- Helpers ---
const computeStatus = (total, paid, adv = 0) => {
  const settled = (Number(paid) || 0) + (Number(adv) || 0);
  if (settled >= (Number(total) || 0) && total > 0) return 'Paid';
  if (settled > 0) return 'Partial';
  return 'Pending';
};

const authMiddleware = (req, res, next) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// Map DB snake_case rows -> frontend camelCase
const mapCustomer = (r) => ({
  id: r.id,
  code: r.code,
  name: r.name,
  phone: r.phone,
  address: r.address,
  advanceBalance: Number(r.advance_balance || 0),
  notes: r.notes,
});

const mapSupplier = (r) => ({
  id: r.id,
  code: r.code,
  name: r.name,
  phone: r.phone,
  address: r.address,
  advancePaid: Number(r.advance_paid || 0),
  notes: r.notes,
  productIds: Array.isArray(r.product_ids) ? r.product_ids : [],
});

const mapItem = (r) => ({
  id: r.id,
  sku: r.sku,
  name: r.name,
  brand: r.brand,
  unit: r.unit,
  purchaseRate: Number(r.purchase_rate || 0),
  saleRate: Number(r.sale_rate || 0),
  stockQty: Number(r.stock_qty || 0),
  minStock: Number(r.min_stock || 0),
  imageUrl: r.image_url || '',
});

const mapSale = (r) => ({
  id: r.id,
  invoiceNo: r.invoice_no,
  date: r.date,
  time: r.time,
  customerId: r.customer_id,
  customerName: r.customer_name,
  items: r.items || [],
  gstPercent: Number(r.gst_percent || 0),
  gstAmount: Number(r.gst_amount || 0),
  total: Number(r.total || 0),
  advanceAdjusted: Number(r.advance_adjusted || 0),
  paidAmount: Number(r.paid_amount || 0),
  balance: Number(r.balance || 0),
  status: r.status,
  isDeleted: Boolean(r.is_deleted),
  deletedAt: r.deleted_at || null,
});

const mapPurchase = (r) => ({
  id: r.id,
  billNo: r.bill_no,
  date: r.date,
  time: r.time,
  supplierId: r.supplier_id,
  supplierName: r.supplier_name,
  items: r.items || [],
  total: Number(r.total || 0),
  advanceAdjusted: Number(r.advance_adjusted || 0),
  paidAmount: Number(r.paid_amount || 0),
  balance: Number(r.balance || 0),
  status: r.status,
  isDeleted: Boolean(r.is_deleted),
  deletedAt: r.deleted_at || null,
});

const mapPayment = (r) => ({
  id: r.id,
  date: r.date,
  time: r.time,
  partyType: r.party_type,
  partyId: r.party_id,
  partyName: r.party_name,
  type: r.type,
  refBillId: r.ref_bill_id,
  refBillNo: r.ref_bill_no,
  amount: Number(r.amount || 0),
  mode: r.mode,
  notes: r.notes,
  isDeleted: Boolean(r.is_deleted),
  deletedAt: r.deleted_at || null,
});

const mapAccountEntry = (r) => ({
  id: r.id,
  personName: r.person_name,
  phone: r.phone,
  address: r.address,
  date: r.date,
  amountTaken: Number(r.amount_taken || 0),
  notes: r.notes,
  payments: r.payments || [],
});

// --- Health ---
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'neon-postgres' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// --- Auth ---
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username = '', password = '' } = req.body;
    const { rows } = await pool.query(
      'SELECT * FROM admin_users WHERE LOWER(username) = LOWER($1) OR phone = $1 LIMIT 1',
      [username.trim()]
    );
    const admin = rows[0];
    if (!admin) return res.status(401).json({ error: 'Invalid credentials' });
    const match = await bcrypt.compare(password, admin.password_hash);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, {
      expiresIn: '30d',
    });
    res.json({
      token,
      user: {
        id: admin.id,
        username: admin.username,
        storeName: admin.store_name,
        proprietor: admin.proprietor,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }
    const { rows } = await pool.query('SELECT * FROM admin_users WHERE id = $1', [req.user.id]);
    const admin = rows[0];
    if (!admin) return res.status(404).json({ error: 'Admin not found' });
    const ok = await bcrypt.compare(currentPassword, admin.password_hash);
    if (!ok) return res.status(400).json({ error: 'Current password is incorrect.' });

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE admin_users SET password_hash = $1 WHERE id = $2', [newHash, admin.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Bootstrap all data ---
app.get('/api/bootstrap', authMiddleware, async (_req, res) => {
  try {
    const [custs, sups, items, sales, purchases, payments, expenses, accounts, movements] =
      await Promise.all([
        pool.query('SELECT * FROM customers ORDER BY created_at DESC'),
        pool.query('SELECT * FROM suppliers ORDER BY created_at DESC'),
        pool.query('SELECT * FROM items ORDER BY created_at DESC'),
        pool.query('SELECT * FROM sales ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM purchases ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM payments ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM expenses ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM account_entries ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM stock_movements ORDER BY date DESC, created_at DESC LIMIT 200'),
      ]);

    res.json({
      customers: custs.rows.map(mapCustomer),
      suppliers: sups.rows.map(mapSupplier),
      items: items.rows.map(mapItem),
      sales: sales.rows.map(mapSale),
      purchases: purchases.rows.map(mapPurchase),
      payments: payments.rows.map(mapPayment),
      expenses: expenses.rows.map((r) => ({ ...r, amount: Number(r.amount || 0) })),
      accountEntries: accounts.rows.map(mapAccountEntry),
      stockMovements: movements.rows.map((r) => ({
        id: r.id,
        itemId: r.item_id,
        itemName: r.item_name,
        date: r.date,
        type: r.type,
        ref: r.ref,
        delta: Number(r.delta || 0),
        rate: Number(r.rate || 0),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Customers ---
app.post('/api/customers', authMiddleware, async (req, res) => {
  try {
    const c = req.body;
    if (c.id) {
      const { rows } = await pool.query(
        `UPDATE customers SET name=$1, phone=$2, address=$3, advance_balance=$4, notes=$5 WHERE id=$6 RETURNING *`,
        [c.name, c.phone, c.address || '', Number(c.advanceBalance) || 0, c.notes || '', c.id]
      );
      if (rows[0]) return res.json(mapCustomer(rows[0]));
    }
    const { rows: countRows } = await pool.query('SELECT COUNT(*)::int AS cnt FROM customers');
    const id = `cust-${Date.now()}`;
    const code = `CUST-${String(countRows[0].cnt + 1).padStart(3, '0')}`;
    const { rows } = await pool.query(
      `INSERT INTO customers (id, code, name, phone, address, advance_balance, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [id, code, c.name, c.phone, c.address || '', Number(c.advanceBalance) || 0, c.notes || '']
    );
    res.json(mapCustomer(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/customers/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM customers WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Suppliers ---
app.post('/api/suppliers', authMiddleware, async (req, res) => {
  try {
    const s = req.body;
    const prodIds = JSON.stringify(Array.isArray(s.productIds) ? s.productIds : []);
    if (s.id) {
      const { rows } = await pool.query(
        `UPDATE suppliers SET name=$1, phone=$2, address=$3, advance_paid=$4, notes=$5, product_ids=$6::jsonb WHERE id=$7 RETURNING *`,
        [s.name, s.phone, s.address || '', Number(s.advancePaid) || 0, s.notes || '', prodIds, s.id]
      );
      if (rows[0]) return res.json(mapSupplier(rows[0]));
    }
    const { rows: countRows } = await pool.query('SELECT COUNT(*)::int AS cnt FROM suppliers');
    const id = `sup-${Date.now()}`;
    const code = `SUP-${String(countRows[0].cnt + 1).padStart(3, '0')}`;
    const { rows } = await pool.query(
      `INSERT INTO suppliers (id, code, name, phone, address, advance_paid, notes, product_ids)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb) RETURNING *`,
      [id, code, s.name, s.phone, s.address || '', Number(s.advancePaid) || 0, s.notes || '', prodIds]
    );
    res.json(mapSupplier(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/suppliers/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM suppliers WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Inventory Items ---
app.post('/api/items', authMiddleware, async (req, res) => {
  try {
    const it = req.body;
    if (it.id) {
      const { rows } = await pool.query(
        `UPDATE items SET sku=$1, name=$2, brand=$3, unit=$4, purchase_rate=$5, sale_rate=$6, stock_qty=$7, min_stock=$8, image_url=$9
         WHERE id=$10 RETURNING *`,
        [
          it.sku,
          it.name,
          it.brand || '',
          it.unit || 'pcs',
          Number(it.purchaseRate) || 0,
          Number(it.saleRate) || 0,
          Number(it.stockQty) || 0,
          Number(it.minStock) || 5,
          it.imageUrl || '',
          it.id,
        ]
      );
      if (rows[0]) return res.json(mapItem(rows[0]));
    }
    const id = `item-${Date.now()}`;
    const { rows } = await pool.query(
      `INSERT INTO items (id, sku, name, brand, unit, purchase_rate, sale_rate, stock_qty, min_stock, image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        id,
        it.sku || `SKU-${Date.now().toString().slice(-4)}`,
        it.name,
        it.brand || '',
        it.unit || 'pcs',
        Number(it.purchaseRate) || 0,
        Number(it.saleRate) || 0,
        Number(it.stockQty) || 0,
        Number(it.minStock) || 5,
        it.imageUrl || '',
      ]
    );
    res.json(mapItem(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/items/:id/adjust', authMiddleware, async (req, res) => {
  try {
    const { delta, reason = 'Manual Adjustment', date } = req.body;
    const d = Number(delta) || 0;
    const { rows } = await pool.query('SELECT * FROM items WHERE id = $1', [req.params.id]);
    const item = rows[0];
    if (!item) return res.status(404).json({ error: 'Item not found' });

    const newQty = Math.max(0, Number(item.stock_qty || 0) + d);
    await pool.query('UPDATE items SET stock_qty = $1 WHERE id = $2', [newQty, item.id]);
    await pool.query(
      `INSERT INTO stock_movements (id, item_id, item_name, date, type, ref, delta, rate)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        `sm-${Date.now()}`,
        item.id,
        item.name,
        date || new Date().toISOString().split('T')[0],
        reason,
        'ADJ',
        d,
        item.purchase_rate,
      ]
    );
    res.json({ ok: true, stockQty: newQty });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/items/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM items WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Sales ---
app.post('/api/sales', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const s = req.body;
    const items = s.items || [];
    const subtotal = items.reduce((sum, i) => sum + Number(i.total || 0), 0);
    const gstPercent = Number(s.gstPercent) || 0;
    const gstAmount = Math.round(subtotal * (gstPercent / 100) * 100) / 100;
    const total = Math.round((subtotal + gstAmount) * 100) / 100;
    const adv = Number(s.advanceAdjusted) || 0;
    const paid = Number(s.paidAmount) || 0;
    const balance = Math.max(0, total - adv - paid);
    const status = computeStatus(total, paid, adv);

    if (s.id) {
      const { rows } = await client.query(
        `UPDATE sales SET invoice_no=COALESCE($1, invoice_no), customer_id=$2, customer_name=$3, date=$4, items=$5::jsonb, gst_percent=$6, gst_amount=$7, total=$8, advance_adjusted=$9, paid_amount=$10, balance=$11, status=$12
         WHERE id=$13 RETURNING *`,
        [
          s.invoiceNo || null,
          s.customerId,
          s.customerName,
          s.date,
          JSON.stringify(items),
          gstPercent,
          gstAmount,
          total,
          adv,
          paid,
          balance,
          status,
          s.id,
        ]
      );
      await client.query('COMMIT');
      return res.json(mapSale(rows[0]));
    }

    const { rows: cntRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM sales');
    const invoiceNo = s.invoiceNo || `INV-${String(322 + cntRows[0].cnt).padStart(6, '0')}`;
    const id = `sale-${Date.now()}`;
    const time =
      s.time ||
      new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

    const { rows } = await client.query(
      `INSERT INTO sales (id, invoice_no, date, time, customer_id, customer_name, items, gst_percent, gst_amount, total, advance_adjusted, paid_amount, balance, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        id,
        invoiceNo,
        s.date,
        time,
        s.customerId,
        s.customerName,
        JSON.stringify(items),
        gstPercent,
        gstAmount,
        total,
        adv,
        paid,
        balance,
        status,
      ]
    );

    // Deduct stock & log movements
    for (const line of items) {
      if (!line.itemId) continue;
      await client.query(
        `UPDATE items SET stock_qty = GREATEST(0, stock_qty - $1), sale_rate = $2 WHERE id = $3`,
        [Number(line.qty) || 0, Number(line.rate) || 0, line.itemId]
      );
      await client.query(
        `INSERT INTO stock_movements (id, item_id, item_name, date, type, ref, delta, rate)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          `sm-${Date.now()}-${line.itemId}`,
          line.itemId,
          line.name,
          s.date,
          `Sale to ${s.customerName}`,
          invoiceNo,
          -(Number(line.qty) || 0),
          Number(line.rate) || 0,
        ]
      );
    }

    if (adv > 0) {
      await client.query(
        `UPDATE customers SET advance_balance = GREATEST(0, advance_balance - $1) WHERE id = $2`,
        [adv, s.customerId]
      );
    }

    if (paid > 0) {
      await client.query(
        `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
         VALUES ($1,$2,$3,'Customer',$4,$5,'Bill Payment',$6,$7,$8,$9,$10)`,
        [
          `pay-${Date.now()}`,
          s.date,
          time,
          s.customerId,
          s.customerName,
          id,
          invoiceNo,
          paid,
          s.paymentMode || 'Cash',
          adv > 0 ? `Initial payment + ₹${adv} advance adjusted` : 'Initial bill payment',
        ]
      );
    }

    await client.query('COMMIT');
    res.json(mapSale(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.delete('/api/sales/:id', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM sales WHERE id = $1', [req.params.id]);
    const sale = rows[0];
    if (!sale || sale.is_deleted) {
      await client.query('COMMIT');
      return res.json({ ok: true });
    }

    await client.query(
      `UPDATE sales SET is_deleted = TRUE, deleted_at = NOW() WHERE id = $1`,
      [sale.id]
    );

    // Restore sold stock
    const saleItems = sale.items || [];
    for (const line of saleItems) {
      if (!line.itemId) continue;
      await client.query(`UPDATE items SET stock_qty = stock_qty + $1 WHERE id = $2`, [
        Number(line.qty) || 0,
        line.itemId,
      ]);
      await client.query(
        `INSERT INTO stock_movements (id, item_id, item_name, date, type, ref, delta, rate)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          `sm-${Date.now()}-${line.itemId}`,
          line.itemId,
          line.name,
          new Date().toISOString().split('T')[0],
          `Sale Deleted (${sale.invoice_no})`,
          sale.invoice_no,
          Number(line.qty) || 0,
          Number(line.rate) || 0,
        ]
      );
    }

    // Restore adjusted customer advance
    const adv = Number(sale.advance_adjusted) || 0;
    if (adv > 0) {
      await client.query(
        `UPDATE customers SET advance_balance = advance_balance + $1 WHERE id = $2`,
        [adv, sale.customer_id]
      );
    }

    // Soft-delete linked bill payments
    await client.query(
      `UPDATE payments SET is_deleted = TRUE, deleted_at = NOW() WHERE ref_bill_id = $1 AND party_type = 'Customer' AND is_deleted = FALSE`,
      [sale.id]
    );

    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// --- Purchases ---
app.post('/api/purchases', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const p = req.body;
    const items = p.items || [];
    const total = items.reduce((sum, i) => sum + Number(i.total || 0), 0);
    const adv = Number(p.advanceAdjusted) || 0;
    const paid = Number(p.paidAmount) || 0;
    const balance = Math.max(0, total - adv - paid);
    const status = computeStatus(total, paid, adv);

    if (p.id) {
      const { rows } = await client.query(
        `UPDATE purchases SET supplier_id=$1, supplier_name=$2, date=$3, items=$4::jsonb, total=$5, advance_adjusted=$6, paid_amount=$7, balance=$8, status=$9
         WHERE id=$10 RETURNING *`,
        [
          p.supplierId,
          p.supplierName,
          p.date,
          JSON.stringify(items),
          total,
          adv,
          paid,
          balance,
          status,
          p.id,
        ]
      );
      await client.query('COMMIT');
      return res.json(mapPurchase(rows[0]));
    }

    const { rows: cntRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM purchases');
    const billNo = p.billNo || `PUR-${String(187 + cntRows[0].cnt).padStart(6, '0')}`;
    const id = `pur-${Date.now()}`;
    const time =
      p.time ||
      new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

    const { rows } = await client.query(
      `INSERT INTO purchases (id, bill_no, date, time, supplier_id, supplier_name, items, total, advance_adjusted, paid_amount, balance, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12) RETURNING *`,
      [
        id,
        billNo,
        p.date,
        time,
        p.supplierId,
        p.supplierName,
        JSON.stringify(items),
        total,
        adv,
        paid,
        balance,
        status,
      ]
    );

    for (const line of items) {
      if (!line.itemId) continue;
      await client.query(
        `UPDATE items SET stock_qty = stock_qty + $1, purchase_rate = $2 WHERE id = $3`,
        [Number(line.qty) || 0, Number(line.rate) || 0, line.itemId]
      );
      await client.query(
        `INSERT INTO stock_movements (id, item_id, item_name, date, type, ref, delta, rate)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          `sm-${Date.now()}-${line.itemId}`,
          line.itemId,
          line.name,
          p.date,
          `Purchase from ${p.supplierName}`,
          billNo,
          Number(line.qty) || 0,
          Number(line.rate) || 0,
        ]
      );
    }

    if (adv > 0) {
      await client.query(
        `UPDATE suppliers SET advance_paid = GREATEST(0, advance_paid - $1) WHERE id = $2`,
        [adv, p.supplierId]
      );
    }

    if (paid > 0) {
      await client.query(
        `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
         VALUES ($1,$2,$3,'Supplier',$4,$5,'Bill Payment',$6,$7,$8,$9,$10)`,
        [
          `pay-${Date.now()}`,
          p.date,
          time,
          p.supplierId,
          p.supplierName,
          id,
          billNo,
          paid,
          p.paymentMode || 'Bank Transfer',
          adv > 0 ? `Initial payment + ₹${adv} advance adjusted` : 'Initial purchase payment',
        ]
      );
    }

    await client.query('COMMIT');
    res.json(mapPurchase(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.delete('/api/purchases/:id', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM purchases WHERE id = $1', [req.params.id]);
    const pur = rows[0];
    if (!pur || pur.is_deleted) {
      await client.query('COMMIT');
      return res.json({ ok: true });
    }

    await client.query(
      `UPDATE purchases SET is_deleted = TRUE, deleted_at = NOW() WHERE id = $1`,
      [pur.id]
    );

    // Reverse purchased stock
    const purItems = pur.items || [];
    for (const line of purItems) {
      if (!line.itemId) continue;
      await client.query(
        `UPDATE items SET stock_qty = GREATEST(0, stock_qty - $1) WHERE id = $2`,
        [Number(line.qty) || 0, line.itemId]
      );
      await client.query(
        `INSERT INTO stock_movements (id, item_id, item_name, date, type, ref, delta, rate)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          `sm-${Date.now()}-${line.itemId}`,
          line.itemId,
          line.name,
          new Date().toISOString().split('T')[0],
          `Purchase Deleted (${pur.bill_no})`,
          pur.bill_no,
          -(Number(line.qty) || 0),
          Number(line.rate) || 0,
        ]
      );
    }

    // Restore adjusted supplier advance
    const adv = Number(pur.advance_adjusted) || 0;
    if (adv > 0) {
      await client.query(
        `UPDATE suppliers SET advance_paid = advance_paid + $1 WHERE id = $2`,
        [adv, pur.supplier_id]
      );
    }

    // Soft-delete linked bill payments
    await client.query(
      `UPDATE payments SET is_deleted = TRUE, deleted_at = NOW() WHERE ref_bill_id = $1 AND party_type = 'Supplier' AND is_deleted = FALSE`,
      [pur.id]
    );

    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// --- Payments & Advances ---
app.post('/api/payments', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const pay = req.body;
    const amt = Number(pay.amount) || 0;
    const id = `pay-${Date.now()}`;
    const time =
      pay.time ||
      new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

    const { rows } = await client.query(
      `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        id,
        pay.date,
        time,
        pay.partyType,
        pay.partyId,
        pay.partyName,
        pay.type,
        pay.refBillId || '',
        pay.refBillNo || '-',
        amt,
        pay.mode || 'Cash',
        pay.notes || '',
      ]
    );

    if (pay.type === 'Advance') {
      if (pay.partyType === 'Customer') {
        await client.query(
          `UPDATE customers SET advance_balance = advance_balance + $1 WHERE id = $2`,
          [amt, pay.partyId]
        );
      } else {
        await client.query(
          `UPDATE suppliers SET advance_paid = advance_paid + $1 WHERE id = $2`,
          [amt, pay.partyId]
        );
      }
    } else if (pay.type === 'Bill Payment' && pay.refBillId) {
      if (pay.partyType === 'Customer') {
        const { rows: sRows } = await client.query('SELECT * FROM sales WHERE id = $1', [
          pay.refBillId,
        ]);
        if (sRows[0]) {
          const sale = sRows[0];
          const newPaid = Number(sale.paid_amount) + amt;
          const newBal = Math.max(0, Number(sale.total) - Number(sale.advance_adjusted) - newPaid);
          const status = computeStatus(sale.total, newPaid, sale.advance_adjusted);
          await client.query(
            `UPDATE sales SET paid_amount=$1, balance=$2, status=$3 WHERE id=$4`,
            [newPaid, newBal, status, sale.id]
          );
        }
      } else {
        const { rows: pRows } = await client.query('SELECT * FROM purchases WHERE id = $1', [
          pay.refBillId,
        ]);
        if (pRows[0]) {
          const pur = pRows[0];
          const newPaid = Number(pur.paid_amount) + amt;
          const newBal = Math.max(0, Number(pur.total) - Number(pur.advance_adjusted) - newPaid);
          const status = computeStatus(pur.total, newPaid, pur.advance_adjusted);
          await client.query(
            `UPDATE purchases SET paid_amount=$1, balance=$2, status=$3 WHERE id=$4`,
            [newPaid, newBal, status, pur.id]
          );
        }
      }
    }

    await client.query('COMMIT');
    res.json(mapPayment(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.delete('/api/payments/:id', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM payments WHERE id = $1', [req.params.id]);
    const pay = rows[0];
    if (!pay || pay.is_deleted) {
      await client.query('COMMIT');
      return res.json({ ok: true });
    }

    await client.query(
      `UPDATE payments SET is_deleted = TRUE, deleted_at = NOW() WHERE id = $1`,
      [pay.id]
    );

    const amt = Number(pay.amount) || 0;
    if (pay.type === 'Advance') {
      if (pay.party_type === 'Customer') {
        await client.query(
          `UPDATE customers SET advance_balance = GREATEST(0, advance_balance - $1) WHERE id = $2`,
          [amt, pay.party_id]
        );
      } else {
        await client.query(
          `UPDATE suppliers SET advance_paid = GREATEST(0, advance_paid - $1) WHERE id = $2`,
          [amt, pay.party_id]
        );
      }
    } else if (pay.type === 'Bill Payment' && pay.ref_bill_id) {
      if (pay.party_type === 'Customer') {
        const { rows: sRows } = await client.query('SELECT * FROM sales WHERE id = $1', [
          pay.ref_bill_id,
        ]);
        if (sRows[0]) {
          const sale = sRows[0];
          const newPaid = Math.max(0, Number(sale.paid_amount) - amt);
          const newBal = Math.max(0, Number(sale.total) - Number(sale.advance_adjusted) - newPaid);
          const status = computeStatus(sale.total, newPaid, sale.advance_adjusted);
          await client.query(
            `UPDATE sales SET paid_amount=$1, balance=$2, status=$3 WHERE id=$4`,
            [newPaid, newBal, status, sale.id]
          );
        }
      } else {
        const { rows: pRows } = await client.query('SELECT * FROM purchases WHERE id = $1', [
          pay.ref_bill_id,
        ]);
        if (pRows[0]) {
          const pur = pRows[0];
          const newPaid = Math.max(0, Number(pur.paid_amount) - amt);
          const newBal = Math.max(0, Number(pur.total) - Number(pur.advance_adjusted) - newPaid);
          const status = computeStatus(pur.total, newPaid, pur.advance_adjusted);
          await client.query(
            `UPDATE purchases SET paid_amount=$1, balance=$2, status=$3 WHERE id=$4`,
            [newPaid, newBal, status, pur.id]
          );
        }
      }
    }

    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// --- Account Ledger ---
app.post('/api/account-entries', authMiddleware, async (req, res) => {
  try {
    const e = req.body;
    const id = e.id || `acc-${Date.now()}`;
    const { rows } = await pool.query(
      `INSERT INTO account_entries (id, person_name, phone, address, date, amount_taken, notes, payments)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
       ON CONFLICT (id) DO UPDATE SET person_name=$2, phone=$3, address=$4, date=$5, amount_taken=$6, notes=$7
       RETURNING *`,
      [
        id,
        e.personName,
        e.phone || '',
        e.address || '',
        e.date,
        Number(e.amountTaken) || 0,
        e.notes || '',
        JSON.stringify(e.payments || []),
      ]
    );
    res.json(mapAccountEntry(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/account-entries/:id/payments', authMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM account_entries WHERE id = $1', [
      req.params.id,
    ]);
    if (!rows[0]) return res.status(404).json({ error: 'Entry not found' });
    const existing = rows[0].payments || [];
    const newPay = {
      id: `apay-${Date.now()}`,
      date: req.body.date,
      amount: Number(req.body.amount) || 0,
      mode: req.body.mode || 'Cash',
      notes: req.body.notes || '',
    };
    const updated = [newPay, ...existing];
    const { rows: out } = await pool.query(
      'UPDATE account_entries SET payments = $1::jsonb WHERE id = $2 RETURNING *',
      [JSON.stringify(updated), req.params.id]
    );
    res.json(mapAccountEntry(out[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/account-entries/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM account_entries WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Expenses ---
app.post('/api/expenses', authMiddleware, async (req, res) => {
  try {
    const ex = req.body;
    const id = `exp-${Date.now()}`;
    const { rows } = await pool.query(
      `INSERT INTO expenses (id, date, category, description, amount)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [id, ex.date, ex.category, ex.description || '', Number(ex.amount) || 0]
    );
    res.json({ ...rows[0], amount: Number(rows[0].amount || 0) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/expenses/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM expenses WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

let dbReadyPromise = null;
export const ensureDbReady = () => {
  if (!dbReadyPromise) {
    dbReadyPromise = initDatabase();
  }
  return dbReadyPromise;
};

if (!process.env.VERCEL) {
  ensureDbReady()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Sri Rama Engineering API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize Neon database:', err);
      process.exit(1);
    });
}

export default app;
