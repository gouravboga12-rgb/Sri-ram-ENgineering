import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readJson = (name) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data', name), 'utf8'));

export async function initDatabase() {
  try {
    const { rows: adminRows } = await pool.query('SELECT id FROM admin_users LIMIT 1');
    if (adminRows.length > 0) {
      // Ensure new columns exist on already-initialized databases
      await pool.query(`ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS reset_otp_hash TEXT`);
      await pool.query(`ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS reset_otp_expires TIMESTAMPTZ`);
      await pool.query(`ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS product_ids JSONB DEFAULT '[]'::jsonb`);
      await pool.query(`ALTER TABLE sales ADD COLUMN IF NOT EXISTS gst_percent NUMERIC(5,2) DEFAULT 0`);
      await pool.query(`ALTER TABLE sales ADD COLUMN IF NOT EXISTS gst_amount NUMERIC(12,2) DEFAULT 0`);
      await pool.query(`ALTER TABLE sales ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE`);
      await pool.query(`ALTER TABLE sales ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ`);
      await pool.query(`ALTER TABLE purchases ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE`);
      await pool.query(`ALTER TABLE purchases ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ`);
      await pool.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE`);
      await pool.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ`);
      await pool.query(`ALTER TABLE items ALTER COLUMN stock_qty TYPE NUMERIC(12,2) USING stock_qty::numeric(12,2)`);
      await pool.query(`ALTER TABLE stock_movements ALTER COLUMN delta TYPE NUMERIC(12,2) USING delta::numeric(12,2)`);
      await pool.query(`CREATE TABLE IF NOT EXISTS dismissed_alerts (alert_key TEXT PRIMARY KEY, dismissed_at TIMESTAMPTZ DEFAULT NOW())`);
      return;
    }
  } catch {
    // Table does not exist yet; proceed to create schema
  }

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schemaSql);

  const profile = readJson('businessProfile.json');
  const passwordHash = await bcrypt.hash('admin123', 10);
  await pool.query(
    `INSERT INTO admin_users (id, username, password_hash, store_name, proprietor, phone, email, address)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      'admin-1',
      'sreac2027@gmail.com',
      passwordHash,
      profile.storeName,
      profile.proprietor,
      profile.phone,
      'sreac2027@gmail.com',
      profile.address,
    ]
  );

  for (const c of readJson('customers.json')) {
    await pool.query(
      `INSERT INTO customers (id, code, name, phone, address, advance_balance, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [c.id, c.code, c.name, c.phone, c.address || '', c.advanceBalance || 0, c.notes || '']
    );
  }

  for (const s of readJson('suppliers.json')) {
    await pool.query(
      `INSERT INTO suppliers (id, code, name, phone, address, advance_paid, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [s.id, s.code, s.name, s.phone, s.address || '', s.advancePaid || 0, s.notes || '']
    );
  }

  for (const it of readJson('items.json')) {
    await pool.query(
      `INSERT INTO items (id, sku, name, brand, unit, purchase_rate, sale_rate, stock_qty, min_stock, image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        it.id,
        it.sku,
        it.name,
        it.brand || '',
        it.unit || 'pcs',
        it.purchaseRate || 0,
        it.saleRate || 0,
        it.stockQty || 0,
        it.minStock || 5,
        it.imageUrl || '',
      ]
    );
  }

  for (const s of readJson('sales.json')) {
    await pool.query(
      `INSERT INTO sales (id, invoice_no, date, time, customer_id, customer_name, items, total, advance_adjusted, paid_amount, balance, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12)`,
      [
        s.id,
        s.invoiceNo,
        s.date,
        s.time || '',
        s.customerId,
        s.customerName,
        JSON.stringify(s.items || []),
        s.total || 0,
        s.advanceAdjusted || 0,
        s.paidAmount || 0,
        s.balance || 0,
        s.status || 'Pending',
      ]
    );
  }

  for (const p of readJson('purchases.json')) {
    await pool.query(
      `INSERT INTO purchases (id, bill_no, date, time, supplier_id, supplier_name, items, total, advance_adjusted, paid_amount, balance, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12)`,
      [
        p.id,
        p.billNo,
        p.date,
        p.time || '',
        p.supplierId,
        p.supplierName,
        JSON.stringify(p.items || []),
        p.total || 0,
        p.advanceAdjusted || 0,
        p.paidAmount || 0,
        p.balance || 0,
        p.status || 'Pending',
      ]
    );
  }

  for (const pay of readJson('payments.json')) {
    await pool.query(
      `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        pay.id,
        pay.date,
        pay.time || '',
        pay.partyType,
        pay.partyId,
        pay.partyName,
        pay.type,
        pay.refBillId || '',
        pay.refBillNo || '-',
        pay.amount || 0,
        pay.mode || 'Cash',
        pay.notes || '',
      ]
    );
  }

  for (const exp of readJson('expenses.json')) {
    await pool.query(
      `INSERT INTO expenses (id, date, category, description, amount)
       VALUES ($1,$2,$3,$4,$5)`,
      [exp.id, exp.date, exp.category, exp.description || '', exp.amount || 0]
    );
  }

  for (const acc of readJson('accountEntries.json')) {
    await pool.query(
      `INSERT INTO account_entries (id, person_name, phone, address, date, amount_taken, notes, payments)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
      [
        acc.id,
        acc.personName,
        acc.phone || '',
        acc.address || '',
        acc.date,
        acc.amountTaken || 0,
        acc.notes || '',
        JSON.stringify(acc.payments || []),
      ]
    );
  }

  console.log('Neon DB schema created & seeded successfully!');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  initDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('DB init failed:', err);
      process.exit(1);
    });
}
