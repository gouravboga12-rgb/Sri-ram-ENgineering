import React, { useState, useMemo } from 'react';
import { TrendingUp, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeTradingProfit, formatCurrency, formatDate, getTodayISO, isWithinDatePreset } from '../../utils/formatters';
import { Modal } from '../common/Modal';

export const ProfitLossPage = () => {
  const { sales, purchases, expenses, items, addExpense, deleteExpense } = useApp();
  const [preset, setPreset] = useState('This Month');
  const [expOpen, setExpOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    date: getTodayISO(),
    category: 'Transport & Loading',
    description: '',
    amount: '',
  });

  const fSales = useMemo(() => sales.filter((s) => isWithinDatePreset(s.date, preset)), [sales, preset]);
  const fPurchases = useMemo(
    () => purchases.filter((p) => isWithinDatePreset(p.date, preset)),
    [purchases, preset]
  );
  const fExpenses = useMemo(
    () => expenses.filter((e) => isWithinDatePreset(e.date, preset)),
    [expenses, preset]
  );

  const {
    revenue,
    soldGoodsCost,
    grossProfit,
    marginPct,
    operatingExpenses: totalExpenses,
    netProfit,
    inventoryValue,
  } = computeTradingProfit(fSales, items, fExpenses);
  const totalPurchased = fPurchases.reduce((s, x) => s + Number(x.total || 0), 0);
  const custDue = fSales.reduce((s, x) => s + Number(x.balance || 0), 0);
  const supDue = fPurchases.reduce((s, x) => s + Number(x.balance || 0), 0);

  const handleAddExpense = (e) => {
    e.preventDefault();
    if (
      !window.confirm(
        `Confirm Record Expense?\n\nCategory: ${expForm.category}\nDescription: ${expForm.description}\nAmount: ${formatCurrency(expForm.amount)}\nDate: ${formatDate(expForm.date)}`
      )
    ) {
      return;
    }
    addExpense(expForm);
    setExpForm({ date: getTodayISO(), category: 'Transport & Loading', description: '', amount: '' });
    setExpOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-brand-navy to-brand-navy-light p-4 sm:p-5 text-white flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">Profit & Loss</h1>
            <p className="text-xs text-blue-100">Sales, COGS & operating expenses</p>
          </div>
        </div>
        <button
          onClick={() => setExpOpen(true)}
          className="px-4 py-2 rounded-xl bg-brand-green-bright hover:bg-brand-green text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Add Expense
        </button>
      </div>

      <div className="flex gap-2">
        {['Today', 'This Week', 'This Month', 'All'].map((p) => (
          <button
            key={p}
            onClick={() => setPreset(p)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
              preset === p
                ? 'bg-brand-green text-white border-brand-green'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Trading P&L Statement Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
        <p className="text-xs font-extrabold uppercase tracking-wider text-brand-navy">
          Trading Profit & Loss
        </p>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600 font-medium">Total Sales Revenue</span>
          <span className="font-bold text-slate-900 tabular-nums">{formatCurrency(revenue)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600 font-medium">Less: Cost of Sold Goods</span>
          <span className="font-bold text-rose-600 tabular-nums">- {formatCurrency(soldGoodsCost)}</span>
        </div>
        <div className="flex justify-between text-sm pt-2 border-t border-slate-100">
          <span className="font-bold text-slate-800">Gross Profit ({marginPct.toFixed(1)}%)</span>
          <span className="font-extrabold text-brand-navy tabular-nums">{formatCurrency(grossProfit)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600 font-medium">Less: Operating Expenses (Petty Cash)</span>
          <span className="font-bold text-rose-600 tabular-nums">- {formatCurrency(totalExpenses)}</span>
        </div>
        <div className="flex justify-between text-base pt-3 border-t border-slate-200">
          <span className="font-extrabold text-slate-900">Net Trading Profit / Loss</span>
          <span
            className={`font-extrabold tabular-nums ${
              netProfit >= 0 ? 'text-brand-green' : 'text-rose-600'
            }`}
          >
            {formatCurrency(netProfit)}
          </span>
        </div>
      </div>

      {/* Stock & Cash Position Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-2.5">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Stock & Cash Position
        </p>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600 font-medium">Total Stock Purchased</span>
          <span className="font-bold text-slate-900 tabular-nums">{formatCurrency(totalPurchased)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600 font-medium">Unsold Inventory Value</span>
          <span className="font-bold text-brand-navy tabular-nums">{formatCurrency(inventoryValue)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600 font-medium">Customer Pending Due</span>
          <span className="font-bold text-amber-700 tabular-nums">{formatCurrency(custDue)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600 font-medium">Supplier Pending Due</span>
          <span className="font-bold text-rose-600 tabular-nums">{formatCurrency(supDue)}</span>
        </div>
      </div>

      {/* Expenses List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 text-xs font-extrabold text-slate-800">
          Recorded Expenses ({fExpenses.length})
        </div>
        <div className="divide-y divide-slate-100">
          {fExpenses.map((exp) => (
            <div key={exp.id} className="px-4 py-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">{exp.category}</p>
                <p className="text-[11px] text-slate-500">
                  {formatDate(exp.date)} • {exp.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-rose-600 tabular-nums">
                  {formatCurrency(exp.amount)}
                </span>
                <button
                  onClick={() => deleteExpense(exp.id)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal isOpen={expOpen} onClose={() => setExpOpen(false)} title="Record Business Expense">
        <form onSubmit={handleAddExpense} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={expForm.date}
                onChange={(e) => setExpForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                min="1"
                value={expForm.amount}
                onChange={(e) => setExpForm((f) => ({ ...f, amount: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <input
              type="text"
              value={expForm.category}
              onChange={(e) => setExpForm((f) => ({ ...f, category: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={expForm.description}
              onChange={(e) => setExpForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExpOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
            >
              Save Expense
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
