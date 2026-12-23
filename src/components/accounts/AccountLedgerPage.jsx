import React, { useState } from 'react';
import { BookOpen, Plus, Search, Phone, MapPin, IndianRupee, History, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/formatters';
import { Modal } from '../common/Modal';

export const AccountLedgerPage = () => {
  const {
    accountEntries = [],
    saveAccountEntry,
    recordAccountInstallment,
    deleteAccountEntry,
  } = useApp();

  const [search, setSearch] = useState('');
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [payTarget, setPayTarget] = useState(null);
  const [ledgerTarget, setLedgerTarget] = useState(null);

  const [entryForm, setEntryForm] = useState({
    personName: '',
    amountTaken: '',
    date: getTodayISO(),
    phone: '',
    address: '',
    notes: '',
  });

  const [payForm, setPayForm] = useState({
    date: getTodayISO(),
    amount: '',
    mode: 'Cash',
    notes: '',
  });

  const getPaidTotal = (entry) =>
    (entry.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const totalTaken = accountEntries.reduce((s, e) => s + Number(e.amountTaken || 0), 0);
  const totalPaid = accountEntries.reduce((s, e) => s + getPaidTotal(e), 0);
  const totalRemaining = Math.max(0, totalTaken - totalPaid);

  const filtered = accountEntries.filter(
    (e) =>
      e.personName.toLowerCase().includes(search.toLowerCase()) ||
      (e.address && e.address.toLowerCase().includes(search.toLowerCase())) ||
      (e.phone && e.phone.includes(search))
  );

  const handleCreateEntry = (e) => {
    e.preventDefault();
    saveAccountEntry(entryForm);
    setEntryForm({
      personName: '',
      amountTaken: '',
      date: getTodayISO(),
      phone: '',
      address: '',
      notes: '',
    });
    setEntryModalOpen(false);
  };

  const handleRecordPayment = (e) => {
    e.preventDefault();
    if (!payTarget) return;
    recordAccountInstallment(payTarget.id, payForm);
    setPayForm({ date: getTodayISO(), amount: '', mode: 'Cash', notes: '' });
    setPayTarget(null);
  };

  // Resolve latest ledgerTarget from state
  const activeLedger = ledgerTarget
    ? accountEntries.find((e) => e.id === ledgerTarget.id) || ledgerTarget
    : null;

  return (
    <div className="space-y-3">
      {/* Banner */}
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-6 h-6" />
          <div>
            <h1 className="text-lg font-extrabold leading-tight">Account Ledger</h1>
            <p className="text-[11px] text-blue-100">Party credit & installment records</p>
          </div>
        </div>
        <button
          onClick={() => setEntryModalOpen(true)}
          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white text-xs font-bold flex items-center gap-1 shadow-sm border border-white/25"
        >
          <Plus className="w-4 h-4" />
          Add Entry
        </button>
      </div>

      {/* 3-Card Summary Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
          <p className="text-[10px] font-semibold text-slate-600">Total Taken</p>
          <p className="text-xs sm:text-sm font-extrabold text-brand-navy tabular-nums truncate">
            {formatCurrency(totalTaken)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
          <p className="text-[10px] font-semibold text-slate-600">Total Paid</p>
          <p className="text-xs sm:text-sm font-extrabold text-[#266A15] tabular-nums truncate">
            {formatCurrency(totalPaid)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#F5C6C6]">
          <p className="text-[10px] font-semibold text-slate-600">Remaining</p>
          <p className="text-xs sm:text-sm font-extrabold text-rose-700 tabular-nums truncate">
            {formatCurrency(totalRemaining)}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by person name, phone or address..."
          className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-slate-200 text-xs sm:text-sm"
        />
      </div>

      {/* Entries List */}
      <div className="space-y-2.5">
        {filtered.map((entry) => {
          const paid = getPaidTotal(entry);
          const remaining = Math.max(0, Number(entry.amountTaken || 0) - paid);
          const settled = remaining === 0;
          return (
            <div
              key={entry.id}
              className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-sm space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-brand-navy">{entry.personName}</h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        settled
                          ? 'bg-emerald-50 text-[#266A15]'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {settled ? 'Settled' : 'Active'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">Date: {formatDate(entry.date)}</p>
                </div>

                <button
                  onClick={() => {
                    if (window.confirm(`Delete account entry for ${entry.personName}?`)) {
                      deleteAccountEntry(entry.id);
                    }
                  }}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="text-[11px] text-slate-600 space-y-0.5">
                {entry.phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-slate-400" />
                    <span>{entry.phone}</span>
                  </div>
                )}
                {entry.address && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    <span>{entry.address}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100 text-center">
                <div>
                  <span className="block text-[10px] text-slate-500">Taken</span>
                  <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                    {formatCurrency(entry.amountTaken)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Paid</span>
                  <span className="text-xs font-extrabold text-[#266A15] tabular-nums">
                    {formatCurrency(paid)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Remaining</span>
                  <span className="text-xs font-extrabold text-rose-600 tabular-nums">
                    {formatCurrency(remaining)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => setLedgerTarget(entry)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                >
                  <History className="w-3.5 h-3.5" />
                  View Ledger ({(entry.payments || []).length})
                </button>
                {remaining > 0 && (
                  <button
                    onClick={() => {
                      setPayTarget(entry);
                      setPayForm({
                        date: getTodayISO(),
                        amount: '',
                        mode: 'Cash',
                        notes: '',
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#3B871A] hover:bg-[#266A15] text-white text-xs font-bold flex items-center gap-1"
                  >
                    <IndianRupee className="w-3.5 h-3.5" />
                    Record Payment
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Account Entry Modal */}
      <Modal
        isOpen={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        title="Add Account Entry"
      >
        <form onSubmit={handleCreateEntry} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Person Name *</label>
            <input
              type="text"
              value={entryForm.personName}
              onChange={(e) => setEntryForm((f) => ({ ...f, personName: e.target.value }))}
              placeholder="e.g. Srinivas Rao"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Taken (₹) *
              </label>
              <input
                type="number"
                min="1"
                value={entryForm.amountTaken}
                onChange={(e) => setEntryForm((f) => ({ ...f, amountTaken: e.target.value }))}
                placeholder="200000"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                value={entryForm.date}
                onChange={(e) => setEntryForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone Number (Optional)
            </label>
            <input
              type="text"
              value={entryForm.phone}
              onChange={(e) => setEntryForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="Optional"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              value={entryForm.address}
              onChange={(e) => setEntryForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Village / Town / Street"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={entryForm.notes}
              onChange={(e) => setEntryForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Optional remarks"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEntryModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
            >
              Save Entry
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Record Payment • ${payTarget?.personName || ''}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                min="1"
                value={payForm.amount}
                onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
                placeholder="10000"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={payForm.date}
                onChange={(e) => setPayForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Mode</label>
            <select
              value={payForm.mode}
              onChange={(e) => setPayForm((f) => ({ ...f, mode: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option>Cash</option>
              <option>UPI / PhonePe</option>
              <option>Bank Transfer</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={payForm.notes}
              onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="e.g. Monthly installment"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#3B871A] text-white text-xs font-bold"
            >
              Save Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Per-Person Ledger Modal */}
      <Modal
        isOpen={Boolean(activeLedger)}
        onClose={() => setLedgerTarget(null)}
        title={`Ledger • ${activeLedger?.personName || ''}`}
        subtitle={
          activeLedger
            ? `Taken: ${formatCurrency(activeLedger.amountTaken)} • Paid: ${formatCurrency(
                getPaidTotal(activeLedger)
              )} • Remaining: ${formatCurrency(
                Math.max(0, activeLedger.amountTaken - getPaidTotal(activeLedger))
              )}`
            : ''
        }
      >
        {activeLedger && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
              <div>
                <strong>Date Taken:</strong> {formatDate(activeLedger.date)}
              </div>
              {activeLedger.phone && (
                <div>
                  <strong>Phone:</strong> {activeLedger.phone}
                </div>
              )}
              {activeLedger.address && (
                <div>
                  <strong>Address:</strong> {activeLedger.address}
                </div>
              )}
              {activeLedger.notes && (
                <div>
                  <strong>Notes:</strong> {activeLedger.notes}
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {(activeLedger.payments || []).map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Payment ({p.mode})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatDate(p.date)} {p.notes ? `• ${p.notes}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-[#266A15] tabular-nums">
                    - {formatCurrency(p.amount)}
                  </span>
                </div>
              ))}
              {(activeLedger.payments || []).length === 0 && (
                <p className="text-xs text-slate-500 py-5 text-center">
                  No payments recorded yet.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
