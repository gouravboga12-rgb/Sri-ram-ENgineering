import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { pool } from './db.js';
import { initDatabase } from './initDb.js';
import { generateInvoicePdfBase64 } from './invoicePdf.js';
import { generateInventoryReportPdfBase64 } from './inventoryPdf.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'srirama_dev_secret';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// --- Helpers ---
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const computeStatus = (total, paid, adv = 0) => {
  const settled = round2((Number(paid) || 0) + (Number(adv) || 0));
  if (settled >= round2(total) && total > 0) return 'Paid';
  if (settled > 0) return 'Partial';
  return 'Pending';
};

const getTodayStr = () => new Date().toISOString().split('T')[0];

const getTimeStr = () =>
  new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

const maskEmail = (email = '') => {
  const parts = String(email).split('@');
  if (parts.length !== 2) return email;
  const [user, domain] = parts;
  if (user.length <= 2) return `${user[0] || '*'}***@${domain}`;
  return `${user.slice(0, 2)}***${user.slice(-1)}@${domain}`;
};

const buildSmtpTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }
  const cleanPass = String(SMTP_PASS).replace(/\s+/g, '');
  const portNum = Number(SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: SMTP_HOST.trim(),
    port: portNum,
    secure: portNum === 465,
    auth: {
      user: SMTP_USER.trim(),
      pass: cleanPass,
    },
  });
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

// Shared DB ledger helpers
async function adjustPartyAdvance(client, partyType, partyId, delta) {
  const d = round2(delta);
  if (d === 0 || !partyId) return;
  if (partyType === 'Customer') {
    await client.query(
      `UPDATE customers SET advance_balance = GREATEST(0, advance_balance + $1) WHERE id = $2`,
      [d, partyId]
    );
  } else {
    await client.query(
      `UPDATE suppliers SET advance_paid = GREATEST(0, advance_paid + $1) WHERE id = $2`,
      [d, partyId]
    );
  }
}

async function syncOpeningAdvanceRecord(client, { partyType, partyId, partyName, oldAdv, newAdv }) {
  const delta = round2(newAdv - oldAdv);
  if (delta === 0) return;

  const { rows: existingManual } = await client.query(
    `SELECT * FROM payments
     WHERE party_type = $1 AND party_id = $2 AND type = 'Advance'
       AND (ref_bill_id IS NULL OR ref_bill_id = '') AND is_deleted = FALSE
       AND mode = 'Opening / Manual'
     ORDER BY created_at DESC LIMIT 1`,
    [partyType, partyId]
  );

  if (existingManual[0] && round2(existingManual[0].amount) === round2(oldAdv)) {
    if (newAdv <= 0) {
      await client.query(`DELETE FROM payments WHERE id = $1`, [existingManual[0].id]);
    } else {
      await client.query(`UPDATE payments SET amount = $1, party_name = $2 WHERE id = $3`, [
        round2(newAdv),
        partyName,
        existingManual[0].id,
      ]);
    }
    return;
  }

  if (delta > 0) {
    await client.query(
      `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
       VALUES ($1,$2,$3,$4,$5,$6,'Advance','','-',$7,'Opening / Manual',$8)`,
      [
        `pay-adv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        getTodayStr(),
        getTimeStr(),
        partyType,
        partyId,
        partyName,
        delta,
        oldAdv > 0 ? 'Advance balance updated by admin' : 'Opening advance balance',
      ]
    );
  } else {
    // Negative manual adjustment on party form: log clear adjustment or reduce latest manual advance
    if (existingManual[0] && round2(existingManual[0].amount) + delta > 0) {
      await client.query(`UPDATE payments SET amount = $1 WHERE id = $2`, [
        round2(Number(existingManual[0].amount) + delta),
        existingManual[0].id,
      ]);
    } else {
      await client.query(
        `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
         VALUES ($1,$2,$3,$4,$5,$6,'Advance','','-',$7,'Opening / Manual',$8)`,
        [
          `pay-adj-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          getTodayStr(),
          getTimeStr(),
          partyType,
          partyId,
          partyName,
          delta,
          `Advance adjusted to ₹${round2(newAdv).toLocaleString('en-IN')}`,
        ]
      );
    }
  }
}

async function applyOverpaymentSplitPayments(
  client,
  { partyType, partyId, partyName, billId, billNo, dueBeforePay, totalPaidInput, mode, date, time, advUsed }
) {
  const paidInput = round2(totalPaidInput);
  const due = round2(Math.max(0, dueBeforePay));
  const appliedToBill = round2(Math.min(paidInput, due));
  const excessAdvance = round2(Math.max(0, paidInput - appliedToBill));

  if (appliedToBill > 0) {
    const excessNote =
      excessAdvance > 0
        ? ` (plus ₹${excessAdvance.toLocaleString('en-IN')} credited to Advance)`
        : '';
    await client.query(
      `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
       VALUES ($1,$2,$3,$4,$5,$6,'Bill Payment',$7,$8,$9,$10,$11)`,
      [
        `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date,
        time,
        partyType,
        partyId,
        partyName,
        billId,
        billNo,
        appliedToBill,
        mode,
        (advUsed > 0
          ? `Bill payment + ₹${advUsed} advance adjusted`
          : `Bill payment for ${billNo}`) + excessNote,
      ]
    );
  }

  if (excessAdvance > 0) {
    await adjustPartyAdvance(client, partyType, partyId, excessAdvance);
    await client.query(
      `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
       VALUES ($1,$2,$3,$4,$5,$6,'Advance',$7,$8,$9,$10,$11)`,
      [
        `pay-ovp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date,
        time,
        partyType,
        partyId,
        partyName,
        billId,
        billNo,
        excessAdvance,
        mode,
        `Excess advance credit from ${billNo} (includes ₹${excessAdvance.toLocaleString('en-IN')} Advance)`,
      ]
    );
  }

  return { appliedToBill, excessAdvance };
}

async function reconcileEditedBillPayments(
  client,
  { partyType, partyId, partyName, billId, billNo, newTotal, newAdvUsed, requestedPaid, mode, date, time }
) {
  const { rows: linkedPays } = await client.query(
    `SELECT * FROM payments
     WHERE ref_bill_id = $1 AND party_type = $2 AND is_deleted = FALSE
     ORDER BY created_at ASC`,
    [billId, partyType]
  );

  const billPayRows = linkedPays.filter((p) => p.type === 'Bill Payment');
  const advOverpayRows = linkedPays.filter((p) => p.type === 'Advance');

  // Reverse old surplus advance rows previously credited from this bill
  const oldSurplusSum = round2(advOverpayRows.reduce((s, r) => s + Number(r.amount || 0), 0));
  if (oldSurplusSum > 0) {
    await adjustPartyAdvance(client, partyType, partyId, -oldSurplusSum);
  }

  const dueAfterAdv = round2(Math.max(0, newTotal - newAdvUsed));
  const appliedToBill = round2(Math.min(Math.max(0, requestedPaid), dueAfterAdv));
  const excessAdvance = round2(Math.max(0, requestedPaid - dueAfterAdv));

  // Reconcile 'Bill Payment' rows so Transaction History reflects edited amount, never stuck on first amount
  if (appliedToBill <= 0) {
    for (const bp of billPayRows) {
      await client.query(`DELETE FROM payments WHERE id = $1`, [bp.id]);
    }
  } else if (billPayRows.length === 0) {
    await client.query(
      `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
       VALUES ($1,$2,$3,$4,$5,$6,'Bill Payment',$7,$8,$9,$10,$11)`,
      [
        `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date,
        time,
        partyType,
        partyId,
        partyName,
        billId,
        billNo,
        appliedToBill,
        mode,
        `Updated bill payment for ${billNo}`,
      ]
    );
  } else {
    // Keep the sum of Bill Payment rows equal to appliedToBill by updating the latest/first row
    const otherSum = round2(
      billPayRows.slice(1).reduce((s, r) => s + Number(r.amount || 0), 0)
    );
    if (appliedToBill >= otherSum && billPayRows.length === 1) {
      await client.query(
        `UPDATE payments SET amount = $1, date = $2, party_id = $3, party_name = $4, ref_bill_no = $5, mode = $6 WHERE id = $7`,
        [appliedToBill, date, partyId, partyName, billNo, mode, billPayRows[0].id]
      );
    } else {
      // Consolidate cleanly into primary payment row so edited total matches exactly
      await client.query(
        `UPDATE payments SET amount = $1, date = $2, party_id = $3, party_name = $4, ref_bill_no = $5, mode = $6, notes = $7 WHERE id = $8`,
        [
          appliedToBill,
          date,
          partyId,
          partyName,
          billNo,
          mode,
          `Updated bill payment for ${billNo}`,
          billPayRows[0].id,
        ]
      );
      for (const extra of billPayRows.slice(1)) {
        await client.query(`DELETE FROM payments WHERE id = $1`, [extra.id]);
      }
    }
  }

  // Reconcile 'Advance' surplus row created from this bill
  if (excessAdvance <= 0) {
    for (const ap of advOverpayRows) {
      await client.query(`DELETE FROM payments WHERE id = $1`, [ap.id]);
    }
  } else {
    await adjustPartyAdvance(client, partyType, partyId, excessAdvance);
    if (advOverpayRows.length > 0) {
      await client.query(
        `UPDATE payments SET amount = $1, date = $2, party_id = $3, party_name = $4, ref_bill_no = $5, mode = $6, notes = $7 WHERE id = $8`,
        [
          excessAdvance,
          date,
          partyId,
          partyName,
          billNo,
          mode,
          `Excess advance credit from ${billNo} (includes ₹${excessAdvance.toLocaleString('en-IN')} Advance)`,
          advOverpayRows[0].id,
        ]
      );
      for (const extra of advOverpayRows.slice(1)) {
        await client.query(`DELETE FROM payments WHERE id = $1`, [extra.id]);
      }
    } else {
      await client.query(
        `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
         VALUES ($1,$2,$3,$4,$5,$6,'Advance',$7,$8,$9,$10,$11)`,
        [
          `pay-ovp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          date,
          time,
          partyType,
          partyId,
          partyName,
          billId,
          billNo,
          excessAdvance,
          mode,
          `Excess advance credit from ${billNo} (includes ₹${excessAdvance.toLocaleString('en-IN')} Advance)`,
        ]
      );
    }
  }

  return { appliedToBill, excessAdvance };
}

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
  createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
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
  createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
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
  createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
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
  createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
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

// --- Auth & Password / SMTP OTP Reset ---
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username = '', password = '' } = req.body;
    const { rows } = await pool.query(
      'SELECT * FROM admin_users WHERE LOWER(username) = LOWER($1) OR phone = $1 OR LOWER(email) = LOWER($1) LIMIT 1',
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
        email: admin.email || '',
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword, recoveryEmail } = req.body;
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }
    const { rows } = await pool.query('SELECT * FROM admin_users WHERE id = $1', [req.user.id]);
    const admin = rows[0];
    if (!admin) return res.status(404).json({ error: 'Admin not found' });
    const ok = await bcrypt.compare(currentPassword, admin.password_hash);
    if (!ok) return res.status(400).json({ error: 'Current password is incorrect.' });

    const newHash = await bcrypt.hash(newPassword, 10);
    const nextEmail = recoveryEmail && recoveryEmail.trim() ? recoveryEmail.trim() : admin.email;
    await pool.query(
      'UPDATE admin_users SET password_hash = $1, email = $2, reset_otp_hash = NULL, reset_otp_expires = NULL WHERE id = $3',
      [newHash, nextEmail, admin.id]
    );
    res.json({ ok: true, email: nextEmail });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const identifier = String(req.body?.usernameOrEmail || '').trim();
    if (!identifier) {
      return res.status(400).json({ error: 'Please enter your admin email, username, or phone.' });
    }
    const { rows } = await pool.query(
      `SELECT * FROM admin_users WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1) OR phone = $1 LIMIT 1`,
      [identifier]
    );
    const admin = rows[0];
    if (!admin) {
      return res.status(404).json({ error: 'Admin account not found for that username or email.' });
    }
    const targetEmail = (process.env.SMTP_TO || admin.email || '').trim();
    if (!targetEmail) {
      return res.status(400).json({ error: 'No recovery email configured on this admin account.' });
    }

    const transporter = buildSmtpTransporter();
    if (!transporter) {
      return res.status(500).json({
        error:
          'SMTP is not configured on the server. Add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in Vercel Environment Variables.',
      });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const otpHash = await bcrypt.hash(otp, 8);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await pool.query(
      `UPDATE admin_users SET reset_otp_hash = $1, reset_otp_expires = $2 WHERE id = $3`,
      [otpHash, expiresAt.toISOString(), admin.id]
    );

    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"Sri Rama Engineering Stores" <${process.env.SMTP_USER}>`,
      to: targetEmail,
      subject: 'Sri Rama Engineering Stores — Admin Password Reset OTP',
      text: `Your one-time verification code to reset the Admin password is: ${otp}\n\nThis OTP expires in 10 minutes. If you did not request this, ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;padding:20px;border:1px solid #e2e8f0;border-radius:10px;max-width:460px;">
        <h2 style="color:#0B3C78;margin:0 0 8px;">Sri Rama Engineering Stores</h2>
        <p style="color:#475569;font-size:14px;">Use the verification OTP below to permanently reset your Admin password:</p>
        <div style="font-size:28px;font-weight:800;letter-spacing:6px;color:#2E7D32;background:#f0fdf4;padding:12px 18px;border-radius:8px;text-align:center;margin:16px 0;">${otp}</div>
        <p style="color:#64748b;font-size:12px;">Valid for 10 minutes. Do not share this code with anyone.</p>
      </div>`,
    });

    res.json({ ok: true, maskedEmail: maskEmail(targetEmail) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to send OTP email' });
  }
});

app.post('/api/auth/reset-password-otp', async (req, res) => {
  try {
    const identifier = String(req.body?.usernameOrEmail || '').trim();
    if (!identifier) {
      return res.status(400).json({ error: 'Please enter your admin email, username, or phone.' });
    }
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!otp || newPassword.length < 4) {
      return res
        .status(400)
        .json({ error: 'Valid 6-digit OTP and password (min 4 chars) are required.' });
    }

    const { rows } = await pool.query(
      `SELECT * FROM admin_users WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1) OR phone = $1 LIMIT 1`,
      [identifier]
    );
    const admin = rows[0];
    if (!admin || !admin.reset_otp_hash || !admin.reset_otp_expires) {
      return res.status(400).json({ error: 'No active OTP reset request found. Request a new OTP.' });
    }

    if (new Date(admin.reset_otp_expires).getTime() < Date.now()) {
      return res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
    }

    const otpValid = await bcrypt.compare(otp, admin.reset_otp_hash);
    if (!otpValid) {
      return res.status(400).json({ error: 'Incorrect OTP code.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query(
      `UPDATE admin_users SET password_hash = $1, reset_otp_hash = NULL, reset_otp_expires = NULL WHERE id = $2`,
      [newHash, admin.id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Bootstrap all data ---
app.get('/api/bootstrap', authMiddleware, async (_req, res) => {
  try {
    const [custs, sups, items, sales, purchases, payments, expenses, accounts, movements, dismissed] =
      await Promise.all([
        pool.query('SELECT * FROM customers ORDER BY created_at DESC'),
        pool.query('SELECT * FROM suppliers ORDER BY created_at DESC'),
        pool.query('SELECT * FROM items ORDER BY created_at DESC'),
        pool.query('SELECT * FROM sales ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM purchases ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM payments ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM expenses ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM account_entries ORDER BY date DESC, created_at DESC'),
        pool.query('SELECT * FROM stock_movements ORDER BY date DESC, created_at DESC LIMIT 2000'),
        pool.query('SELECT alert_key FROM dismissed_alerts ORDER BY dismissed_at DESC'),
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
      dismissedAlerts: dismissed.rows.map((r) => r.alert_key),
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
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const c = req.body;
    const nextAdv = round2(c.advanceBalance);

    if (c.id) {
      const { rows: oldRows } = await client.query('SELECT * FROM customers WHERE id = $1', [c.id]);
      if (oldRows[0]) {
        const oldAdv = round2(oldRows[0].advance_balance);
        const { rows } = await client.query(
          `UPDATE customers SET name=$1, phone=$2, address=$3, advance_balance=$4, notes=$5 WHERE id=$6 RETURNING *`,
          [c.name, c.phone, c.address || '', nextAdv, c.notes || '', c.id]
        );
        await syncOpeningAdvanceRecord(client, {
          partyType: 'Customer',
          partyId: c.id,
          partyName: c.name,
          oldAdv,
          newAdv: nextAdv,
        });
        await client.query('COMMIT');
        return res.json(mapCustomer(rows[0]));
      }
    }

    const { rows: countRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM customers');
    const id = `cust-${Date.now()}`;
    const code = `CUST-${String(countRows[0].cnt + 1).padStart(3, '0')}`;
    const { rows } = await client.query(
      `INSERT INTO customers (id, code, name, phone, address, advance_balance, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [id, code, c.name, c.phone, c.address || '', nextAdv, c.notes || '']
    );
    if (nextAdv > 0) {
      await syncOpeningAdvanceRecord(client, {
        partyType: 'Customer',
        partyId: id,
        partyName: c.name,
        oldAdv: 0,
        newAdv: nextAdv,
      });
    }
    await client.query('COMMIT');
    res.json(mapCustomer(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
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
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const s = req.body;
    const prodIds = JSON.stringify(Array.isArray(s.productIds) ? s.productIds : []);
    const nextAdv = round2(s.advancePaid);

    if (s.id) {
      const { rows: oldRows } = await client.query('SELECT * FROM suppliers WHERE id = $1', [s.id]);
      if (oldRows[0]) {
        const oldAdv = round2(oldRows[0].advance_paid);
        const { rows } = await client.query(
          `UPDATE suppliers SET name=$1, phone=$2, address=$3, advance_paid=$4, notes=$5, product_ids=$6::jsonb WHERE id=$7 RETURNING *`,
          [s.name, s.phone, s.address || '', nextAdv, s.notes || '', prodIds, s.id]
        );
        await syncOpeningAdvanceRecord(client, {
          partyType: 'Supplier',
          partyId: s.id,
          partyName: s.name,
          oldAdv,
          newAdv: nextAdv,
        });
        await client.query('COMMIT');
        return res.json(mapSupplier(rows[0]));
      }
    }

    const { rows: countRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM suppliers');
    const id = `sup-${Date.now()}`;
    const code = `SUP-${String(countRows[0].cnt + 1).padStart(3, '0')}`;
    const { rows } = await client.query(
      `INSERT INTO suppliers (id, code, name, phone, address, advance_paid, notes, product_ids)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb) RETURNING *`,
      [id, code, s.name, s.phone, s.address || '', nextAdv, s.notes || '', prodIds]
    );
    if (nextAdv > 0) {
      await syncOpeningAdvanceRecord(client, {
        partyType: 'Supplier',
        partyId: id,
        partyName: s.name,
        oldAdv: 0,
        newAdv: nextAdv,
      });
    }
    await client.query('COMMIT');
    res.json(mapSupplier(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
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
    const cleanName = String(it.name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ error: 'Product name is required.' });
    }
    const cleanSku = String(it.sku || '').trim();
    const cleanBrand = String(it.brand || '').trim();
    const cleanUnit = String(it.unit || '').trim() || 'pcs';
    if (it.id) {
      const { rows } = await pool.query(
        `UPDATE items SET sku=$1, name=$2, brand=$3, unit=$4, purchase_rate=$5, sale_rate=$6, stock_qty=$7, min_stock=$8, image_url=$9
         WHERE id=$10 RETURNING *`,
        [
          cleanSku,
          cleanName,
          cleanBrand,
          cleanUnit,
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
        cleanSku,
        cleanName,
        cleanBrand,
        cleanUnit,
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
        date || getTodayStr(),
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

// --- Sales (Supports Overpayment -> Advance + Full Edit Reconciliation) ---
app.post('/api/sales', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const s = req.body;
    const items = s.items || [];
    const subtotal = round2(items.reduce((sum, i) => sum + Number(i.total || 0), 0));
    const gstPercent = Number(s.gstPercent) || 0;
    const gstAmount = round2(subtotal * (gstPercent / 100));
    const total = round2(subtotal + gstAmount);
    const adv = round2(s.advanceAdjusted);
    const paidInput = round2(s.paidAmount);

    if (s.id) {
      const { rows: oldRows } = await client.query('SELECT * FROM sales WHERE id = $1', [s.id]);
      const oldSale = oldRows[0];
      if (!oldSale) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Sale not found' });
      }

      const invoiceNo = s.invoiceNo || oldSale.invoice_no;
      const time = s.time || oldSale.time || getTimeStr();

      // Reconcile stock differences between old items and new items
      for (const oldLine of oldSale.items || []) {
        if (!oldLine.itemId) continue;
        await client.query(`UPDATE items SET stock_qty = stock_qty + $1 WHERE id = $2`, [
          Number(oldLine.qty) || 0,
          oldLine.itemId,
        ]);
      }
      for (const newLine of items) {
        if (!newLine.itemId) continue;
        await client.query(
          `UPDATE items SET stock_qty = GREATEST(0, stock_qty - $1), sale_rate = $2 WHERE id = $3`,
          [Number(newLine.qty) || 0, Number(newLine.rate) || 0, newLine.itemId]
        );
      }

      // Restore old advance used before deducting new advance used
      const oldAdvUsed = round2(oldSale.advance_adjusted);
      if (oldAdvUsed > 0) {
        await adjustPartyAdvance(client, 'Customer', oldSale.customer_id, +oldAdvUsed);
      }
      if (adv > 0) {
        await adjustPartyAdvance(client, 'Customer', s.customerId, -adv);
      }

      const { appliedToBill } = await reconcileEditedBillPayments(client, {
        partyType: 'Customer',
        partyId: s.customerId,
        partyName: s.customerName,
        billId: oldSale.id,
        billNo: invoiceNo,
        newTotal: total,
        newAdvUsed: adv,
        requestedPaid: paidInput,
        mode: s.paymentMode || 'Cash',
        date: s.date,
        time,
      });

      const balance = round2(Math.max(0, total - adv - appliedToBill));
      const status = computeStatus(total, appliedToBill, adv);

      const { rows } = await client.query(
        `UPDATE sales SET invoice_no=$1, customer_id=$2, customer_name=$3, date=$4, items=$5::jsonb, gst_percent=$6, gst_amount=$7, total=$8, advance_adjusted=$9, paid_amount=$10, balance=$11, status=$12
         WHERE id=$13 RETURNING *`,
        [
          invoiceNo,
          s.customerId,
          s.customerName,
          s.date,
          JSON.stringify(items),
          gstPercent,
          gstAmount,
          total,
          adv,
          appliedToBill,
          balance,
          status,
          s.id,
        ]
      );
      await client.query('COMMIT');
      return res.json(mapSale(rows[0]));
    }

    // New Sale
    const { rows: cntRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM sales');
    const invoiceNo = s.invoiceNo || `INV-${String(322 + cntRows[0].cnt).padStart(6, '0')}`;
    const id = `sale-${Date.now()}`;
    const time = s.time || getTimeStr();

    const dueBeforePay = round2(Math.max(0, total - adv));
    const appliedToBill = round2(Math.min(paidInput, dueBeforePay));
    const balance = round2(Math.max(0, dueBeforePay - appliedToBill));
    const status = computeStatus(total, appliedToBill, adv);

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
        appliedToBill,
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
      await adjustPartyAdvance(client, 'Customer', s.customerId, -adv);
    }

    if (paidInput > 0) {
      await applyOverpaymentSplitPayments(client, {
        partyType: 'Customer',
        partyId: s.customerId,
        partyName: s.customerName,
        billId: id,
        billNo: invoiceNo,
        dueBeforePay,
        totalPaidInput: paidInput,
        mode: s.paymentMode || 'Cash',
        date: s.date,
        time,
        advUsed: adv,
      });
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

    await client.query(`UPDATE sales SET is_deleted = TRUE, deleted_at = NOW() WHERE id = $1`, [
      sale.id,
    ]);

    for (const line of sale.items || []) {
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
          getTodayStr(),
          `Sale Deleted (${sale.invoice_no})`,
          sale.invoice_no,
          Number(line.qty) || 0,
          Number(line.rate) || 0,
        ]
      );
    }

    // Restore adjusted advance & reverse any overpayment Advance credited by this sale
    const advUsed = round2(sale.advance_adjusted);
    if (advUsed > 0) {
      await adjustPartyAdvance(client, 'Customer', sale.customer_id, +advUsed);
    }
    const { rows: ovpRows } = await client.query(
      `SELECT COALESCE(SUM(amount), 0) AS total_ovp FROM payments
       WHERE ref_bill_id = $1 AND party_type = 'Customer' AND type = 'Advance' AND is_deleted = FALSE`,
      [sale.id]
    );
    const totalOvp = round2(ovpRows[0]?.total_ovp);
    if (totalOvp > 0) {
      await adjustPartyAdvance(client, 'Customer', sale.customer_id, -totalOvp);
    }

    await client.query(
      `UPDATE payments SET is_deleted = TRUE, deleted_at = NOW()
       WHERE ref_bill_id = $1 AND party_type = 'Customer' AND is_deleted = FALSE`,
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

// --- Purchases (Supports Overpayment -> Advance + Full Edit Reconciliation) ---
app.post('/api/purchases', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const p = req.body;
    const items = p.items || [];
    const total = round2(items.reduce((sum, i) => sum + Number(i.total || 0), 0));
    const adv = round2(p.advanceAdjusted);
    const paidInput = round2(p.paidAmount);

    if (p.id) {
      const { rows: oldRows } = await client.query('SELECT * FROM purchases WHERE id = $1', [p.id]);
      const oldPur = oldRows[0];
      if (!oldPur) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Purchase not found' });
      }

      const billNo = p.billNo || oldPur.bill_no;
      const time = p.time || oldPur.time || getTimeStr();

      for (const oldLine of oldPur.items || []) {
        if (!oldLine.itemId) continue;
        await client.query(
          `UPDATE items SET stock_qty = GREATEST(0, stock_qty - $1) WHERE id = $2`,
          [Number(oldLine.qty) || 0, oldLine.itemId]
        );
      }
      for (const newLine of items) {
        if (!newLine.itemId) continue;
        await client.query(
          `UPDATE items SET stock_qty = stock_qty + $1, purchase_rate = $2 WHERE id = $3`,
          [Number(newLine.qty) || 0, Number(newLine.rate) || 0, newLine.itemId]
        );
      }

      const oldAdvUsed = round2(oldPur.advance_adjusted);
      if (oldAdvUsed > 0) {
        await adjustPartyAdvance(client, 'Supplier', oldPur.supplier_id, +oldAdvUsed);
      }
      if (adv > 0) {
        await adjustPartyAdvance(client, 'Supplier', p.supplierId, -adv);
      }

      const { appliedToBill } = await reconcileEditedBillPayments(client, {
        partyType: 'Supplier',
        partyId: p.supplierId,
        partyName: p.supplierName,
        billId: oldPur.id,
        billNo,
        newTotal: total,
        newAdvUsed: adv,
        requestedPaid: paidInput,
        mode: p.paymentMode || 'Bank Transfer',
        date: p.date,
        time,
      });

      const balance = round2(Math.max(0, total - adv - appliedToBill));
      const status = computeStatus(total, appliedToBill, adv);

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
          appliedToBill,
          balance,
          status,
          p.id,
        ]
      );
      await client.query('COMMIT');
      return res.json(mapPurchase(rows[0]));
    }

    // New Purchase
    const { rows: cntRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM purchases');
    const billNo = p.billNo || `PUR-${String(187 + cntRows[0].cnt).padStart(6, '0')}`;
    const id = `pur-${Date.now()}`;
    const time = p.time || getTimeStr();

    const dueBeforePay = round2(Math.max(0, total - adv));
    const appliedToBill = round2(Math.min(paidInput, dueBeforePay));
    const balance = round2(Math.max(0, dueBeforePay - appliedToBill));
    const status = computeStatus(total, appliedToBill, adv);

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
        appliedToBill,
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
      await adjustPartyAdvance(client, 'Supplier', p.supplierId, -adv);
    }

    if (paidInput > 0) {
      await applyOverpaymentSplitPayments(client, {
        partyType: 'Supplier',
        partyId: p.supplierId,
        partyName: p.supplierName,
        billId: id,
        billNo,
        dueBeforePay,
        totalPaidInput: paidInput,
        mode: p.paymentMode || 'Bank Transfer',
        date: p.date,
        time,
        advUsed: adv,
      });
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

    await client.query(`UPDATE purchases SET is_deleted = TRUE, deleted_at = NOW() WHERE id = $1`, [
      pur.id,
    ]);

    for (const line of pur.items || []) {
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
          getTodayStr(),
          `Purchase Deleted (${pur.bill_no})`,
          pur.bill_no,
          -(Number(line.qty) || 0),
          Number(line.rate) || 0,
        ]
      );
    }

    const advUsed = round2(pur.advance_adjusted);
    if (advUsed > 0) {
      await adjustPartyAdvance(client, 'Supplier', pur.supplier_id, +advUsed);
    }
    const { rows: ovpRows } = await client.query(
      `SELECT COALESCE(SUM(amount), 0) AS total_ovp FROM payments
       WHERE ref_bill_id = $1 AND party_type = 'Supplier' AND type = 'Advance' AND is_deleted = FALSE`,
      [pur.id]
    );
    const totalOvp = round2(ovpRows[0]?.total_ovp);
    if (totalOvp > 0) {
      await adjustPartyAdvance(client, 'Supplier', pur.supplier_id, -totalOvp);
    }

    await client.query(
      `UPDATE payments SET is_deleted = TRUE, deleted_at = NOW()
       WHERE ref_bill_id = $1 AND party_type = 'Supplier' AND is_deleted = FALSE`,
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

// --- Payments & Advances (Supports Overpayment -> Advance + PUT Edit) ---
app.post('/api/payments', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const pay = req.body;
    const amt = round2(pay.amount);
    const time = pay.time || getTimeStr();

    if (pay.type === 'Advance' || !pay.refBillId) {
      const id = `pay-${Date.now()}`;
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
        await adjustPartyAdvance(client, pay.partyType, pay.partyId, amt);
      }
      await client.query('COMMIT');
      return res.json(mapPayment(rows[0]));
    }

    // Bill Payment against specific Sale or Purchase -> split any excess to Advance!
    const table = pay.partyType === 'Customer' ? 'sales' : 'purchases';
    const { rows: billRows } = await client.query(`SELECT * FROM ${table} WHERE id = $1`, [
      pay.refBillId,
    ]);
    const bill = billRows[0];
    if (!bill) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Referenced bill not found' });
    }

    const billNo = pay.partyType === 'Customer' ? bill.invoice_no : bill.bill_no;
    const currentDue = round2(
      Math.max(0, Number(bill.total) - Number(bill.advance_adjusted) - Number(bill.paid_amount))
    );
    const appliedToBill = round2(Math.min(amt, currentDue));
    const excessAdvance = round2(Math.max(0, amt - appliedToBill));

    const newPaid = round2(Number(bill.paid_amount) + appliedToBill);
    const newBal = round2(Math.max(0, currentDue - appliedToBill));
    const status = computeStatus(bill.total, newPaid, bill.advance_adjusted);
    await client.query(`UPDATE ${table} SET paid_amount=$1, balance=$2, status=$3 WHERE id=$4`, [
      newPaid,
      newBal,
      status,
      bill.id,
    ]);

    let primaryRow = null;
    if (appliedToBill > 0) {
      const excessNote =
        excessAdvance > 0
          ? ` (plus ₹${excessAdvance.toLocaleString('en-IN')} credited to Advance)`
          : '';
      const { rows } = await client.query(
        `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
         VALUES ($1,$2,$3,$4,$5,$6,'Bill Payment',$7,$8,$9,$10,$11) RETURNING *`,
        [
          `pay-${Date.now()}`,
          pay.date,
          time,
          pay.partyType,
          pay.partyId,
          pay.partyName,
          bill.id,
          billNo,
          appliedToBill,
          pay.mode || 'Cash',
          (pay.notes || 'Installment payment') + excessNote,
        ]
      );
      primaryRow = rows[0];
    }

    if (excessAdvance > 0) {
      await adjustPartyAdvance(client, pay.partyType, pay.partyId, excessAdvance);
      const { rows } = await client.query(
        `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
         VALUES ($1,$2,$3,$4,$5,$6,'Advance',$7,$8,$9,$10,$11) RETURNING *`,
        [
          `pay-ovp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          pay.date,
          time,
          pay.partyType,
          pay.partyId,
          pay.partyName,
          bill.id,
          billNo,
          excessAdvance,
          pay.mode || 'Cash',
          `Excess advance credit from ${billNo}`,
        ]
      );
      if (!primaryRow) primaryRow = rows[0];
    }

    await client.query('COMMIT');
    res.json(primaryRow ? mapPayment(primaryRow) : { ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.put('/api/payments/:id', authMiddleware, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: oldRows } = await client.query('SELECT * FROM payments WHERE id = $1', [
      req.params.id,
    ]);
    const oldPay = oldRows[0];
    if (!oldPay || oldPay.is_deleted) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Payment not found' });
    }

    const oldAmt = round2(oldPay.amount);
    const newAmt = round2(req.body.amount);
    const nextDate = req.body.date || oldPay.date;
    const nextMode = req.body.mode || oldPay.mode;
    const nextNotes = req.body.notes !== undefined ? req.body.notes : oldPay.notes;

    if (oldPay.type === 'Advance') {
      const delta = round2(newAmt - oldAmt);
      await adjustPartyAdvance(client, oldPay.party_type, oldPay.party_id, delta);
      const { rows } = await client.query(
        `UPDATE payments SET amount=$1, date=$2, mode=$3, notes=$4 WHERE id=$5 RETURNING *`,
        [newAmt, nextDate, nextMode, nextNotes, oldPay.id]
      );
      await client.query('COMMIT');
      return res.json(mapPayment(rows[0]));
    }

    // Editing a Bill Payment
    if (oldPay.ref_bill_id) {
      const table = oldPay.party_type === 'Customer' ? 'sales' : 'purchases';
      const { rows: billRows } = await client.query(`SELECT * FROM ${table} WHERE id = $1`, [
        oldPay.ref_bill_id,
      ]);
      const bill = billRows[0];
      if (bill) {
        const billNo = oldPay.party_type === 'Customer' ? bill.invoice_no : bill.bill_no;
        const paidWithoutOld = round2(Math.max(0, Number(bill.paid_amount) - oldAmt));
        const remainingDue = round2(
          Math.max(0, Number(bill.total) - Number(bill.advance_adjusted) - paidWithoutOld)
        );
        const applied = round2(Math.min(newAmt, remainingDue));
        const excess = round2(Math.max(0, newAmt - applied));

        const newPaid = round2(paidWithoutOld + applied);
        const newBal = round2(Math.max(0, remainingDue - applied));
        const status = computeStatus(bill.total, newPaid, bill.advance_adjusted);
        await client.query(`UPDATE ${table} SET paid_amount=$1, balance=$2, status=$3 WHERE id=$4`, [
          newPaid,
          newBal,
          status,
          bill.id,
        ]);

        const { rows } = await client.query(
          `UPDATE payments SET amount=$1, date=$2, mode=$3, notes=$4 WHERE id=$5 RETURNING *`,
          [applied, nextDate, nextMode, nextNotes, oldPay.id]
        );

        if (excess > 0) {
          await adjustPartyAdvance(client, oldPay.party_type, oldPay.party_id, excess);
          await client.query(
            `INSERT INTO payments (id, date, time, party_type, party_id, party_name, type, ref_bill_id, ref_bill_no, amount, mode, notes)
             VALUES ($1,$2,$3,$4,$5,$6,'Advance',$7,$8,$9,$10,$11)`,
            [
              `pay-ovp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              nextDate,
              getTimeStr(),
              oldPay.party_type,
              oldPay.party_id,
              oldPay.party_name,
              bill.id,
              billNo,
              excess,
              nextMode,
              `Excess advance credit from edited payment on ${billNo}`,
            ]
          );
        }

        await client.query('COMMIT');
        return res.json(mapPayment(rows[0]));
      }
    }

    const { rows } = await client.query(
      `UPDATE payments SET amount=$1, date=$2, mode=$3, notes=$4 WHERE id=$5 RETURNING *`,
      [newAmt, nextDate, nextMode, nextNotes, oldPay.id]
    );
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

    await client.query(`UPDATE payments SET is_deleted = TRUE, deleted_at = NOW() WHERE id = $1`, [
      pay.id,
    ]);

    const amt = round2(pay.amount);
    if (pay.type === 'Advance') {
      await adjustPartyAdvance(client, pay.party_type, pay.party_id, -amt);
    } else if (pay.type === 'Bill Payment' && pay.ref_bill_id) {
      const table = pay.party_type === 'Customer' ? 'sales' : 'purchases';
      const { rows: billRows } = await client.query(`SELECT * FROM ${table} WHERE id = $1`, [
        pay.ref_bill_id,
      ]);
      if (billRows[0]) {
        const bill = billRows[0];
        const newPaid = round2(Math.max(0, Number(bill.paid_amount) - amt));
        const newBal = round2(
          Math.max(0, Number(bill.total) - Number(bill.advance_adjusted) - newPaid)
        );
        const status = computeStatus(bill.total, newPaid, bill.advance_adjusted);
        await client.query(`UPDATE ${table} SET paid_amount=$1, balance=$2, status=$3 WHERE id=$4`, [
          newPaid,
          newBal,
          status,
          bill.id,
        ]);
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
    const e = req.body || {};
    const personName = String(e.personName || '').trim();
    if (!personName) {
      return res.status(400).json({ error: 'Person name is required' });
    }
    const id = e.id || `acc-${Date.now()}`;
    const dupCheck = await pool.query(
      `SELECT id FROM account_entries WHERE LOWER(TRIM(person_name)) = LOWER(TRIM($1)) AND id <> $2 LIMIT 1`,
      [personName, id]
    );
    if (dupCheck.rows.length > 0) {
      return res
        .status(400)
        .json({ error: 'A record with this name has already been saved. Please use another name.' });
    }
    const { rows } = await pool.query(
      `INSERT INTO account_entries (id, person_name, phone, address, date, amount_taken, notes, payments)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
       ON CONFLICT (id) DO UPDATE SET person_name=$2, phone=$3, address=$4, date=$5, amount_taken=$6, notes=$7
       RETURNING *`,
      [
        id,
        personName,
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
      [id, ex.date, ex.category || 'Petty Cash', ex.description || '', Number(ex.amount) || 0]
    );
    res.json({ ...rows[0], amount: Number(rows[0].amount || 0) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/expenses/:id', authMiddleware, async (req, res) => {
  try {
    const ex = req.body;
    const { rows } = await pool.query(
      `UPDATE expenses SET date=$1, category=$2, description=$3, amount=$4 WHERE id=$5 RETURNING *`,
      [ex.date, ex.category || 'Petty Cash', ex.description || '', Number(ex.amount) || 0, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Expense not found' });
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

// --- Notifications (Persistent Clear / Delete) ---
app.post('/api/alerts/dismiss', authMiddleware, async (req, res) => {
  try {
    const keys = Array.isArray(req.body?.keys)
      ? req.body.keys.map((k) => String(k || '').trim()).filter(Boolean)
      : [];
    for (const key of keys) {
      await pool.query(
        `INSERT INTO dismissed_alerts (alert_key) VALUES ($1) ON CONFLICT (alert_key) DO NOTHING`,
        [key]
      );
    }
    const { rows } = await pool.query(
      'SELECT alert_key FROM dismissed_alerts ORDER BY dismissed_at DESC'
    );
    res.json({ ok: true, dismissedAlerts: rows.map((r) => r.alert_key) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Server-side Invoice PDF Generation ---
app.post('/api/export/invoice-pdf', authMiddleware, async (req, res) => {
  try {
    const { sale, customer = null } = req.body || {};
    if (!sale || typeof sale !== 'object') {
      return res.status(400).json({ error: 'Sale invoice data is required' });
    }
    const resolvedCustomer =
      customer ||
      (sale.customerId
        ? await pool
            .query('SELECT * FROM customers WHERE id = $1', [sale.customerId])
            .then((r) => (r.rows[0] ? mapCustomer(r.rows[0]) : null))
        : null);
    const { rows: unitRows } = await pool.query('SELECT id, name, unit FROM items');
    const unitById = new Map();
    const unitByName = new Map();
    unitRows.forEach((r) => {
      const u = String(r.unit || '').trim();
      if (r.id) unitById.set(r.id, u);
      const key = String(r.name || '').trim().toLowerCase();
      if (key) unitByName.set(key, u);
    });
    const enrichedSale = {
      ...sale,
      items: (Array.isArray(sale.items) ? sale.items : []).map((line) => {
        const key = String(line?.name || '').trim().toLowerCase();
        const liveUnit = unitById.has(line?.itemId)
          ? unitById.get(line.itemId)
          : unitByName.has(key)
          ? unitByName.get(key)
          : String(line?.unit || '').trim();
        return { ...line, unit: liveUnit };
      }),
    };
    const base64 = await generateInvoicePdfBase64(enrichedSale, resolvedCustomer);
    const safeNo = String(sale.invoiceNo || 'Invoice').replace(/[^a-zA-Z0-9._-]+/g, '_');
    const filename = `Invoice_${safeNo}.pdf`;
    if (req.query.raw === '1') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(Buffer.from(base64, 'base64'));
    }
    res.json({ ok: true, filename, base64 });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to generate invoice PDF' });
  }
});

// --- Server-side Inventory Report PDF Generation (with Product Photos) ---
app.post('/api/export/inventory-pdf', authMiddleware, async (req, res) => {
  try {
    const { periodLabel = 'All Dates', rows = [], flatLogs = [], summary = {} } = req.body || {};
    const { rows: dbItems } = await pool.query('SELECT id, name, unit, image_url FROM items');
    const byId = new Map();
    const byName = new Map();
    dbItems.forEach((r) => {
      if (r.id) byId.set(r.id, r);
      const key = String(r.name || '').trim().toLowerCase();
      if (key) byName.set(key, r);
    });
    const enrichedRows = (Array.isArray(rows) ? rows : []).map((row) => {
      const key = String(row?.name || '').trim().toLowerCase();
      const match = byId.get(row?.id) || byName.get(key) || null;
      return {
        ...row,
        unit: match ? String(match.unit || '').trim() || row.unit || '' : row.unit || '',
        imageUrl: row.imageUrl || (match ? match.image_url || '' : ''),
      };
    });
    const base64 = await generateInventoryReportPdfBase64({
      periodLabel,
      rows: enrichedRows,
      flatLogs: Array.isArray(flatLogs) ? flatLogs : [],
      summary,
    });
    const safePeriod = String(periodLabel || 'All').replace(/[^a-zA-Z0-9._-]+/g, '_');
    const filename = `Inventory_Report_${safePeriod}.pdf`;
    res.json({ ok: true, filename, base64 });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to generate inventory report PDF' });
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
