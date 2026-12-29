import React, { useState, useMemo, useRef } from 'react';
import { Wallet, ArrowLeft, Plus, Download, FileSpreadsheet, Search, Edit3, Trash2, Check, Calendar } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/formatters';
import { downloadCSV, exportElementToPdf } from '../../utils/exportUtils';
import { BrandLogo } from '../common/BrandLogo';

const DATE_MODES = ['Today', 'Yesterday', 'This Week', 'This Month', 'Single', 'Custom', 'All'];
const QUICK_TAGS = ['Tea & Snacks', 'Auto / Transport', 'Loading / Coolie', 'Fuel / Petrol', 'Electricity / EB'];

export const PettyCashPage = () => {
  const { expenses, addExpense, updateExpense, deleteExpense, businessProfile, showToast } = useApp();
  const todayStr = getTodayISO();
  const printRef = useRef(null);

  const [dateMode, setDateMode] = useState('This Month');
  const [singleDate, setSingleDate] = useState(todayStr);
  const [fromDate, setFromDate] = useState(`${todayStr.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(todayStr);
  const [search, setSearch] = useState('');
  const [view, setView] = useState('list'); // 'list' | 'form'

  const [editingId, setEditingId] = useState(null);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayStr);
  const [category, setCategory] = useState('Petty Cash');
  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const dateBounds = useMemo(() => {
    const ref = new Date(todayStr + 'T00:00:00');
    if (dateMode === 'Today') return { start: todayStr, end: todayStr };
    if (dateMode === 'Yesterday') {
      const y = new Date(ref);
      y.setDate(ref.getDate() - 1);
      const yStr = y.toISOString().split('T')[0];
      return { start: yStr, end: yStr };
    }
    if (dateMode === 'This Week') {
      const w = new Date(ref);
      w.setDate(ref.getDate() - 7);
      return { start: w.toISOString().split('T')[0], end: todayStr };
    }
    if (dateMode === 'This Month') {
      return { start: `${todayStr.slice(0, 7)}-01`, end: todayStr };
    }
    if (dateMode === 'Single') return { start: singleDate, end: singleDate };
    if (dateMode === 'Custom') {
      return { start: fromDate || '2000-01-01', end: toDate || '2099-12-31' };
    }
    return { start: '2000-01-01', end: '2099-12-31' };
  }, [dateMode, singleDate, fromDate, toDate, todayStr]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      const d = e.date || '';
      if (d && (d < dateBounds.start || d > dateBounds.end)) return false;
      if (!q) return true;
      return (
        (e.description || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, dateBounds, search]);

  const periodTotal = filteredExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const todayTotal = expenses
    .filter((e) => e.date === todayStr)
    .reduce((s, e) => s + Number(e.amount || 0), 0);
  const monthTotal = expenses
    .filter((e) => (e.date || '').startsWith(todayStr.slice(0, 7)))
    .reduce((s, e) => s + Number(e.amount || 0), 0);

  const resetForm = () => {
    setEditingId(null);
    setDescription('');
    setAmount('');
    setDate(todayStr);
    setCategory('Petty Cash');
  };

  const openAddForm = () => {
    resetForm();
    setView('form');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numAmt = Number(amount) || 0;
    if (!description.trim() || numAmt <= 0) {
      showToast('Enter particular expense details and amount', 'error');
      return;
    }
    if (
      !window.confirm(
        `${editingId ? 'Confirm Update Expense' : 'Confirm Petty Cash Expense'}?\n\nParticular: ${description.trim()}\nAmount: ${formatCurrency(numAmt)}\nDate: ${formatDate(date || todayStr)}`
      )
    ) {
      return;
    }
    try {
      setSaving(true);
      const payload = {
        date: date || todayStr,
        category: category.trim() || 'Petty Cash',
        description: description.trim(),
        amount: numAmt,
      };
      if (editingId) {
        await updateExpense(editingId, payload);
      } else {
        await addExpense(payload);
      }
      resetForm();
      setView('list');
    } catch (err) {
      showToast(err?.message || 'Could not save expense', 'error');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setDescription(item.description || '');
    setAmount(String(item.amount || ''));
    setDate(item.date || todayStr);
    setCategory(item.category || 'Petty Cash');
    setView('form');
  };

  const handleDownloadPdf = async () => {
    if (!printRef.current || downloadingPdf) return;
    try {
      setDownloadingPdf(true);
      await exportElementToPdf({
        element: printRef.current,
        filename: `Petty_Cash_${dateMode}.pdf`,
      });
      showToast('Petty Cash PDF downloaded');
    } catch (err) {
      showToast(err?.message || 'PDF download failed', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleExportCsv = () => {
    downloadCSV(
      `Petty_Cash_${dateMode}`,
      ['Date', 'Category', 'Particular Expense', 'Amount'],
      filteredExpenses.map((e) => [
        e.date,
        e.category || 'Petty Cash',
        e.description || '',
        e.amount,
      ])
    );
    showToast('Petty Cash exported as Excel/CSV');
  };

  // --- Sub-Page: Add / Edit Petty Cash Record ---
  if (view === 'form') {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] p-4 text-white flex items-center gap-3 shadow no-print">
          <button
            type="button"
            onClick={() => {
              resetForm();
              setView('list');
            }}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition shrink-0"
            aria-label="Back to Petty Cash"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold leading-tight truncate">
              {editingId ? 'Edit Petty Cash Record' : 'Add Petty Cash Record'}
            </h1>
            <p className="text-xs text-blue-100 truncate">Record daily operating expense</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Particular Expense (Custom Description) *
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Tea & snacks, auto fare, loading coolie, petrol, EB bill..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              required
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setCategory(tag);
                  if (!description.trim()) setDescription(`${tag} - `);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  category === tag
                    ? 'bg-[#E8F2FC] text-brand-navy border-brand-navy'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                + {tag}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 250"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Expense Date *</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setView('list');
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#3B871A] hover:bg-[#2E7D32] text-white text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              {saving
                ? 'Saving...'
                : editingId
                ? 'Update Expense'
                : 'Save Petty Cash Expense'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // --- Main List View ---
  return (
    <div className="space-y-4">
      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] p-4 text-white flex items-center justify-between gap-3 shadow no-print">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold leading-tight truncate">Petty Cash</h1>
            <p className="text-xs text-blue-100 truncate">Daily operating expenses</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="px-3.5 py-2 rounded-xl bg-[#4C9A2A] hover:bg-[#3B871A] text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 border border-white/25"
        >
          <Plus className="w-4 h-4" />
          Add Record
        </button>
      </div>

      {/* Date Filter Bar */}
      <div className="flex flex-wrap gap-1.5 no-print">
        {DATE_MODES.map((m) => (
          <button
            key={m}
            onClick={() => setDateMode(m)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1 ${
              dateMode === m
                ? 'bg-[#3B871A] text-white border-[#3B871A]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {(m === 'Single' || m === 'Custom') && <Calendar className="w-3.5 h-3.5" />}
            {m === 'Single' ? 'Pick Date' : m}
          </button>
        ))}
      </div>

      {dateMode === 'Single' && (
        <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center gap-2 max-w-xs no-print">
          <span className="text-xs font-bold text-slate-600">Date:</span>
          <input
            type="date"
            value={singleDate}
            onChange={(e) => setSingleDate(e.target.value)}
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
          />
        </div>
      )}

      {dateMode === 'Custom' && (
        <div className="bg-white p-3 rounded-xl border border-slate-200 grid grid-cols-2 gap-2 max-w-md no-print">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative no-print">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search expense details or category..."
          className="w-full pl-9 pr-3 py-2 rounded-full border border-slate-200 bg-white text-xs"
        />
      </div>

      {/* Printable Ledger & Summary */}
      <div ref={printRef} className="space-y-3 bg-white rounded-2xl border border-slate-200 p-4 print-area">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo className="h-9 w-auto shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-brand-navy truncate">
                {businessProfile.storeName} — Petty Cash ({filteredExpenses.length})
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                Filter: {dateMode} • Synced with Profit &amp; Loss
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 no-print">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingPdf ? '...' : 'PDF'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-1.5 rounded-lg bg-[#3B871A] text-white text-xs font-bold flex items-center gap-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#F5C6C6]">
            <p className="text-[10px] font-bold text-slate-600">{dateMode} Spent</p>
            <p className="text-sm font-extrabold text-rose-700 tabular-nums">
              {formatCurrency(periodTotal)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
            <p className="text-[10px] font-bold text-slate-600">Today Spent</p>
            <p className="text-sm font-extrabold text-brand-navy tabular-nums">
              {formatCurrency(todayTotal)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
            <p className="text-[10px] font-bold text-slate-600">Month Total</p>
            <p className="text-sm font-extrabold text-[#266A15] tabular-nums">
              {formatCurrency(monthTotal)}
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredExpenses.map((exp) => (
            <div key={exp.id} className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900">{exp.description || exp.category}</p>
                <p className="text-[11px] text-slate-500">
                  {formatDate(exp.date)} • {exp.category || 'Petty Cash'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-extrabold text-rose-700 tabular-nums">
                  {formatCurrency(exp.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => startEdit(exp)}
                  className="p-1.5 rounded-lg bg-slate-100 text-brand-navy no-print"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete "${exp.description || exp.category}" expense?`)) {
                      deleteExpense(exp.id);
                    }
                  }}
                  className="p-1.5 rounded-lg bg-rose-50 text-rose-600 no-print"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          {filteredExpenses.length === 0 && (
            <p className="text-xs text-slate-500 py-8 text-center">
              No petty cash expenses in this date filter.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
