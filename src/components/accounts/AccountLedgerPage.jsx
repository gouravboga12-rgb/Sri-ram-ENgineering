import React, { useState, useRef } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  Phone,
  MapPin,
  IndianRupee,
  History,
  Trash2,
  Edit3,
  Download,
  Printer,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/formatters';
import { exportElementToPdf, printCurrentView } from '../../utils/exportUtils';
import { BrandLogo } from '../common/BrandLogo';

export const AccountLedgerPage = () => {
  const {
    accountEntries = [],
    businessProfile,
    saveAccountEntry,
    recordAccountInstallment,
    deleteAccountEntry,
    showToast,
  } = useApp();

  const printRef = useRef(null);
  const [search, setSearch] = useState('');
  const [view, setView] = useState('list'); // 'list' | 'add' | 'pay' | 'ledger'
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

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

  const selectedEntry = accountEntries.find((e) => e.id === selectedId) || null;

  const resetEntryForm = () => {
    setEditingId(null);
    setEntryForm({
      personName: '',
      amountTaken: '',
      date: getTodayISO(),
      phone: '',
      address: '',
      notes: '',
    });
  };

  const openAddForm = () => {
    resetEntryForm();
    setView('add');
  };

  const openEditForm = (entry) => {
    setEditingId(entry.id);
    setEntryForm({
      personName: entry.personName || '',
      amountTaken: String(entry.amountTaken ?? ''),
      date: entry.date || getTodayISO(),
      phone: entry.phone || '',
      address: entry.address || '',
      notes: entry.notes || '',
    });
    setView('add');
  };

  const handleCreateEntry = async (e) => {
    e.preventDefault();
    const trimmedName = entryForm.personName.trim();
    if (!trimmedName || !(Number(entryForm.amountTaken) > 0)) {
      showToast?.('Person Name and Amount Taken are required', 'error');
      return;
    }
    const isDuplicate = accountEntries.some(
      (en) =>
        en.id !== editingId &&
        String(en.personName || '').trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDuplicate) {
      window.alert('A record with this name has already been saved. Please use another name.');
      return;
    }
    if (
      !window.confirm(
        `${editingId ? 'Update Account Entry' : 'Confirm Account Entry'}?\n\nPerson: ${trimmedName}\nAmount Taken: ${formatCurrency(entryForm.amountTaken)}\nDate: ${formatDate(entryForm.date)}`
      )
    ) {
      return;
    }
    const existing = editingId ? accountEntries.find((en) => en.id === editingId) : null;
    try {
      await saveAccountEntry({
        ...(existing || {}),
        ...entryForm,
        id: editingId || undefined,
        personName: trimmedName,
      });
      resetEntryForm();
      setView('list');
    } catch (err) {
      window.alert(err?.message || 'Could not save account entry');
    }
  };

  const handleDownloadLedgerPdf = async (entry) => {
    if (!printRef.current || downloadingPdf) return;
    try {
      setDownloadingPdf(true);
      const safeName = String(entry.personName || 'Account').replace(/[^a-zA-Z0-9._-]+/g, '_');
      await exportElementToPdf({
        element: printRef.current,
        filename: `Account_Ledger_${safeName}.pdf`,
      });
      showToast?.('Account Ledger PDF downloaded');
    } catch (err) {
      showToast?.(err?.message || 'PDF download failed', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleRecordPayment = (e) => {
    e.preventDefault();
    if (!selectedEntry) return;
    const amt = Number(payForm.amount) || 0;
    const curRemaining = Math.max(0, Number(selectedEntry.amountTaken || 0) - getPaidTotal(selectedEntry));
    if (
      !window.confirm(
        `Confirm Ledger Payment?\n\nPerson: ${selectedEntry.personName}\nPaid Now: ${formatCurrency(amt)}\nRemaining After Payment: ${formatCurrency(Math.max(0, curRemaining - amt))}\nMode: ${payForm.mode} • Date: ${formatDate(payForm.date)}`
      )
    ) {
      return;
    }
    recordAccountInstallment(selectedEntry.id, payForm);
    setPayForm({ date: getTodayISO(), amount: '', mode: 'Cash', notes: '' });
    setView('ledger');
  };

  // --- Sub-Page: Add New Entry ---
  if (view === 'add') {
    return (
      <div className="space-y-3">
        <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center gap-2.5 shadow">
          <button
            onClick={() => {
              resetEntryForm();
              setView('list');
            }}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-extrabold leading-tight">
              {editingId ? 'Edit Account Entry' : 'Add Account Entry'}
            </h1>
            <p className="text-[11px] text-blue-100">Record party credit details</p>
          </div>
        </div>

        <form
          onSubmit={handleCreateEntry}
          className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm space-y-3.5"
        >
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
              onClick={() => {
                resetEntryForm();
                setView('list');
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
            >
              {editingId ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // --- Sub-Page: Record Installment Payment ---
  if (view === 'pay' && selectedEntry) {
    const paid = getPaidTotal(selectedEntry);
    const remaining = Math.max(0, Number(selectedEntry.amountTaken || 0) - paid);
    return (
      <div className="space-y-3">
        <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center gap-2.5 shadow">
          <button
            onClick={() => setView('list')}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-extrabold leading-tight">Record Payment</h1>
            <p className="text-[11px] text-blue-100">
              {selectedEntry.personName} • Remaining: {formatCurrency(remaining)}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleRecordPayment}
          className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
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
              onClick={() => setView('list')}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#3B871A] text-white text-xs font-bold"
            >
              Save Payment
            </button>
          </div>
        </form>
      </div>
    );
  }

  // --- Sub-Page: Full Per-Person Ledger ---
  if (view === 'ledger' && selectedEntry) {
    const paid = getPaidTotal(selectedEntry);
    const remaining = Math.max(0, Number(selectedEntry.amountTaken || 0) - paid);
    return (
      <div className="space-y-3">
        <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setView('list')}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold leading-tight truncate">
                Ledger • {selectedEntry.personName}
              </h1>
              <p className="text-[11px] text-blue-100">
                Date Taken: {formatDate(selectedEntry.date)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadLedgerPdf(selectedEntry)}
              disabled={downloadingPdf}
              className="px-2.5 py-1.5 rounded-xl bg-white text-rose-700 text-xs font-bold flex items-center gap-1 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingPdf ? '...' : 'PDF'}
            </button>
            <button
              type="button"
              onClick={() => printCurrentView(`Account_Ledger_${selectedEntry.personName}`)}
              className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            {remaining > 0 && (
              <button
                onClick={() => {
                  setPayForm({ date: getTodayISO(), amount: '', mode: 'Cash', notes: '' });
                  setView('pay');
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Pay
              </button>
            )}
          </div>
        </div>

        <div ref={printRef} className="space-y-3 bg-white rounded-2xl border border-slate-200 p-4 print-area">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="h-9 w-auto" />
              <div>
                <p className="text-sm font-extrabold text-brand-navy">
                  {businessProfile.storeName} — Account Ledger
                </p>
                <p className="text-[11px] text-slate-600">
                  {selectedEntry.personName} • Date Taken: {formatDate(selectedEntry.date)}
                </p>
              </div>
            </div>
            <span
              className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                remaining === 0 ? 'bg-emerald-50 text-[#266A15]' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {remaining === 0 ? 'Settled' : 'Active'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
              <p className="text-[10px] font-semibold text-slate-600">Taken</p>
              <p className="text-sm font-extrabold text-brand-navy tabular-nums">
                {formatCurrency(selectedEntry.amountTaken)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
              <p className="text-[10px] font-semibold text-slate-600">Paid</p>
              <p className="text-sm font-extrabold text-[#266A15] tabular-nums">
                {formatCurrency(paid)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#F5C6C6]">
              <p className="text-[10px] font-semibold text-slate-600">Remaining</p>
              <p className="text-sm font-extrabold text-rose-700 tabular-nums">
                {formatCurrency(remaining)}
              </p>
            </div>
          </div>

          {(selectedEntry.phone || selectedEntry.address || selectedEntry.notes) && (
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs text-slate-600 space-y-1">
              {selectedEntry.phone && (
                <div>
                  <strong>Phone:</strong> {selectedEntry.phone}
                </div>
              )}
              {selectedEntry.address && (
                <div>
                  <strong>Address:</strong> {selectedEntry.address}
                </div>
              )}
              {selectedEntry.notes && (
                <div>
                  <strong>Notes:</strong> {selectedEntry.notes}
                </div>
              )}
            </div>
          )}

          <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
            {(selectedEntry.payments || []).map((p) => (
              <div key={p.id} className="p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">Payment ({p.mode})</p>
                  <p className="text-[11px] text-slate-500">
                    {formatDate(p.date)} {p.notes ? `• ${p.notes}` : ''}
                  </p>
                </div>
                <span className="text-xs font-extrabold text-[#266A15] tabular-nums">
                  - {formatCurrency(p.amount)}
                </span>
              </div>
            ))}
            {(selectedEntry.payments || []).length === 0 && (
              <p className="text-xs text-slate-500 py-8 text-center">No payments recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- Main List View ---
  return (
    <div className="space-y-3">
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-6 h-6" />
          <div>
            <h1 className="text-lg font-extrabold leading-tight">Account Ledger</h1>
            <p className="text-[11px] text-blue-100">Party credit & installment records</p>
          </div>
        </div>
        <button
          onClick={openAddForm}
          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white text-xs font-bold flex items-center gap-1 shadow-sm border border-white/25"
        >
          <Plus className="w-4 h-4" />
          Add Entry
        </button>
      </div>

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
                        settled ? 'bg-emerald-50 text-[#266A15]' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {settled ? 'Settled' : 'Active'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">Date: {formatDate(entry.date)}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEditForm(entry)}
                    className="p-1.5 rounded-lg text-brand-navy hover:bg-blue-50"
                    title="Edit Entry"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete account entry for ${entry.personName}?`)) {
                        deleteAccountEntry(entry.id);
                      }
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Delete Entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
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

              <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setSelectedId(entry.id);
                      setView('ledger');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                  >
                    <History className="w-3.5 h-3.5" />
                    View Ledger ({(entry.payments || []).length})
                  </button>
                  <button
                    onClick={() => {
                      setSelectedId(entry.id);
                      setView('ledger');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1"
                    title="Open Ledger to Print / PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
                {remaining > 0 && (
                  <button
                    onClick={() => {
                      setSelectedId(entry.id);
                      setPayForm({ date: getTodayISO(), amount: '', mode: 'Cash', notes: '' });
                      setView('pay');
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
    </div>
  );
};
