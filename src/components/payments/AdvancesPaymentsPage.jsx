import React, { useState } from 'react';
import { HandCoins, Plus, Trash2, Edit3 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, compareNewestFirst } from '../../utils/formatters';
import { Modal } from '../common/Modal';

export const AdvancesPaymentsPage = ({ onOpenRecordPayment }) => {
  const { payments, customers, suppliers, updatePayment, deletePayment } = useApp();
  const [tab, setTab] = useState('All');
  const [editingPay, setEditingPay] = useState(null);
  const [editForm, setEditForm] = useState({ amount: '', date: '', mode: 'Cash', notes: '' });
  const [saving, setSaving] = useState(false);

  const custAdvances = customers.reduce((s, c) => s + Number(c.advanceBalance || 0), 0);
  const supAdvances = suppliers.reduce((s, sup) => s + Number(sup.advancePaid || 0), 0);

  const filtered = payments
    .filter((p) => (tab === 'All' ? true : p.partyType === tab))
    .slice()
    .sort(compareNewestFirst);

  const openEdit = (p) => {
    setEditingPay(p);
    setEditForm({
      amount: String(p.amount ?? ''),
      date: p.date || '',
      mode: p.mode || 'Cash',
      notes: p.notes || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingPay || saving) return;
    const amt = Number(editForm.amount) || 0;
    if (
      !window.confirm(
        `Confirm Update Payment?\n\n${editingPay.partyType}: ${editingPay.partyName}\nType: ${editingPay.type}\nNew Amount: ${formatCurrency(amt)}\nMode: ${editForm.mode} • Date: ${formatDate(editForm.date)}`
      )
    ) {
      return;
    }
    try {
      setSaving(true);
      await updatePayment(editingPay.id, {
        amount: Number(editForm.amount) || 0,
        date: editForm.date,
        mode: editForm.mode,
        notes: editForm.notes,
      });
      setEditingPay(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-brand-navy to-brand-navy-light p-4 sm:p-5 text-white flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <HandCoins className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">Advances & Payments</h1>
            <p className="text-xs text-blue-100">Track advances, part & full settlements</p>
          </div>
        </div>
        <button
          onClick={onOpenRecordPayment}
          className="px-4 py-2 rounded-xl bg-brand-green-bright hover:bg-brand-green text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Record
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/70">
          <p className="text-xs font-semibold text-slate-600">Customer Advances Held</p>
          <p className="text-lg font-extrabold text-brand-green-dark mt-0.5 tabular-nums">
            {formatCurrency(custAdvances)}
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200/70">
          <p className="text-xs font-semibold text-slate-600">Advances Paid to Suppliers</p>
          <p className="text-lg font-extrabold text-brand-navy mt-0.5 tabular-nums">
            {formatCurrency(supAdvances)}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        {['All', 'Customer', 'Supplier'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
              tab === t
                ? 'bg-brand-navy text-white border-brand-navy'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
        {filtered.map((p) => (
          <div key={p.id} className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-900">{p.partyName}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    p.type === 'Advance'
                      ? 'bg-purple-50 text-purple-700'
                      : 'bg-emerald-50 text-brand-green'
                  }`}
                >
                  {p.type}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {formatDate(p.date)} • {p.mode} {p.refBillNo && p.refBillNo !== '-' ? `• Ref: ${p.refBillNo}` : ''}
              </p>
              {p.notes && <p className="text-[10.5px] text-slate-400 truncate mt-0.5">{p.notes}</p>}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(p.amount)}
              </span>
              <button
                onClick={() => openEdit(p)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-brand-navy hover:bg-blue-50"
                title="Edit Amount"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete this ${p.type} of ${formatCurrency(p.amount)}? This will reverse the balance and mark it Deleted by Admin in Transaction History.`
                    )
                  ) {
                    deletePayment(p.id);
                  }
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                title="Delete Payment"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-slate-500 py-8 text-center">No advance or payment records yet.</p>
        )}
      </div>

      <Modal
        isOpen={Boolean(editingPay)}
        onClose={() => setEditingPay(null)}
        title={`Edit ${editingPay?.type || 'Payment'} (${editingPay?.partyName || ''})`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={editForm.amount}
                onChange={(e) => setEditForm((f) => ({ ...f, amount: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={editForm.date}
                onChange={(e) => setEditForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mode</label>
            <select
              value={editForm.mode}
              onChange={(e) => setEditForm((f) => ({ ...f, mode: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option>Cash</option>
              <option>UPI / PhonePe</option>
              <option>Bank Transfer</option>
              <option>NEFT / RTGS</option>
              <option>Opening / Manual</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={editForm.notes}
              onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingPay(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold disabled:opacity-60"
            >
              {saving ? 'Updating...' : 'Save & Sync Ledgers'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
