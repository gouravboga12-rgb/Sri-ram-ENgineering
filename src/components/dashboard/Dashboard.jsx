import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  ShoppingCart,
  Coins,
  HandCoins,
  FileClock,
  PlusCircle,
  PackagePlus,
  IndianRupee,
  FileText,
  ChevronRight,
  Users,
  Truck,
  ArrowRight,
  User,
  Check,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, isWithinDatePreset } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export const Dashboard = ({
  onNavigate,
  onOpenNewSale,
  onOpenNewPurchase,
  onOpenRecordPayment,
  onOpenInvoice,
}) => {
  const { businessProfile, sales, purchases, customers, suppliers, expenses } = useApp();
  const [dateFilter, setDateFilter] = useState('This Month');

  const filteredSales = useMemo(
    () => sales.filter((s) => isWithinDatePreset(s.date, dateFilter)),
    [sales, dateFilter]
  );
  const filteredPurchases = useMemo(
    () => purchases.filter((p) => isWithinDatePreset(p.date, dateFilter)),
    [purchases, dateFilter]
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => isWithinDatePreset(e.date, dateFilter)),
    [expenses, dateFilter]
  );

  const totalSales = filteredSales.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const totalPurchases = filteredPurchases.reduce((sum, p) => sum + Number(p.total || 0), 0);
  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const netProfit = totalSales - totalPurchases - totalExpenses;

  const totalAdvances =
    customers.reduce((sum, c) => sum + Number(c.advanceBalance || 0), 0) +
    suppliers.reduce((sum, s) => sum + Number(s.advancePaid || 0), 0);

  const totalPendingBalances =
    sales.reduce((sum, s) => sum + Number(s.balance || 0), 0) +
    purchases.reduce((sum, p) => sum + Number(p.balance || 0), 0);

  const recentTransactions = useMemo(() => {
    const sList = sales.map((s) => ({
      id: s.id,
      kind: 'Sale',
      ref: s.invoiceNo,
      party: `Customer: ${s.customerName}`,
      date: s.date,
      amount: s.total,
      status: s.status,
      raw: s,
    }));
    const pList = purchases.map((p) => ({
      id: p.id,
      kind: 'Purchase',
      ref: p.billNo,
      party: `Supplier: ${p.supplierName}`,
      date: p.date,
      amount: p.total,
      status: p.status,
      raw: p,
    }));
    return [...sList, ...pList]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 3);
  }, [sales, purchases]);

  return (
    <div className="space-y-3">
      {/* Welcome Row (Matches Reference Home Screen) */}
      <div className="flex items-center justify-between gap-2 px-1 py-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#DCEAF9] text-brand-navy flex items-center justify-center shrink-0">
            <User className="w-5 h-5" />
          </div>
          <span className="h-9 w-[1.5px] bg-slate-300 shrink-0" />
          <div className="leading-tight min-w-0">
            <p className="text-[11px] text-slate-600 font-medium">Welcome,</p>
            <p className="text-sm font-extrabold text-brand-navy truncate">
              {businessProfile.proprietor}
            </p>
            <p className="text-[11px] text-slate-500 font-medium">Admin</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setDateFilter('Today')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
              dateFilter === 'Today'
                ? 'bg-brand-navy text-white border-brand-navy'
                : 'bg-white text-slate-700 border-slate-200 shadow-sm'
            }`}
          >
            Today
          </button>
          <button
            onClick={() => setDateFilter(dateFilter === 'This Month' ? 'All' : 'This Month')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-sm transition ${
              dateFilter !== 'Today'
                ? 'bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white'
                : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            <Check className="w-3 h-3" />
            {dateFilter === 'All' ? 'All Time' : 'This Month'}
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* 3 Primary KPI Cards in One Horizontal Row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl p-3 bg-gradient-to-br from-[#0B4A8B] to-[#06244D] text-white shadow-md">
          <TrendingUp className="w-5 h-5 text-white/90 mb-1.5" />
          <p className="text-[11px] font-medium text-blue-100 leading-tight">Total Sales</p>
          <p className="text-sm sm:text-base font-extrabold mt-0.5 tabular-nums truncate">
            {formatCurrency(totalSales)}
          </p>
        </div>

        <div className="rounded-xl p-3 bg-white border border-slate-200 shadow-sm">
          <ShoppingCart className="w-5 h-5 text-[#4C9A2A] mb-1.5" />
          <p className="text-[11px] font-semibold text-slate-600 leading-tight">Total Purchases</p>
          <p className="text-sm sm:text-base font-extrabold text-brand-navy mt-0.5 tabular-nums truncate">
            {formatCurrency(totalPurchases)}
          </p>
        </div>

        <div className="rounded-xl p-3 bg-gradient-to-br from-[#5DB532] to-[#266A15] text-white shadow-md">
          <Coins className="w-5 h-5 text-white/90 mb-1.5" />
          <p className="text-[11px] font-medium text-emerald-100 leading-tight">Net Profit</p>
          <p className="text-sm sm:text-base font-extrabold mt-0.5 tabular-nums truncate">
            {formatCurrency(netProfit)}
          </p>
        </div>
      </div>

      {/* Advances & Pending Balances */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => onNavigate('payments')}
          className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3] text-left hover:brightness-95 transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <HandCoins className="w-6 h-6 text-[#3B871A] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-700">Advances</p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate">
                {formatCurrency(totalAdvances)}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-brand-navy shrink-0" />
        </button>

        <button
          onClick={() => onNavigate('sales')}
          className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4] text-left hover:brightness-95 transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <FileClock className="w-6 h-6 text-brand-navy shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-700 truncate">Pending Balances</p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate">
                {formatCurrency(totalPendingBalances)}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-brand-navy shrink-0" />
        </button>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-extrabold text-brand-navy mb-2 flex items-center gap-1.5">
          <span className="w-1 h-4 rounded-full bg-[#4C9A2A]" />
          Quick Actions
        </h2>
        <div className="grid grid-cols-4 gap-2">
          <button
            onClick={onOpenNewSale}
            className="py-3 px-1.5 rounded-xl bg-gradient-to-b from-[#0B4A8B] to-[#06244D] text-white flex flex-col items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition"
          >
            <PlusCircle className="w-5 h-5" />
            <span className="text-[11px] font-bold text-center leading-tight">Add Sale</span>
          </button>

          <button
            onClick={onOpenNewPurchase}
            className="py-3 px-1.5 rounded-xl bg-gradient-to-b from-[#5DB532] to-[#266A15] text-white flex flex-col items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition"
          >
            <PackagePlus className="w-5 h-5" />
            <span className="text-[11px] font-bold text-center leading-tight">Add Purchase</span>
          </button>

          <button
            onClick={onOpenRecordPayment}
            className="py-3 px-1.5 rounded-xl bg-gradient-to-b from-[#0B4A8B] to-[#06244D] text-white flex flex-col items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition"
          >
            <IndianRupee className="w-5 h-5" />
            <span className="text-[11px] font-bold text-center leading-tight">Record Payment</span>
          </button>

          <button
            onClick={() => onNavigate('invoices')}
            className="py-3 px-1.5 rounded-xl bg-gradient-to-b from-[#5DB532] to-[#266A15] text-white flex flex-col items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition"
          >
            <FileText className="w-5 h-5" />
            <span className="text-[11px] font-bold text-center leading-tight">Generate Invoice</span>
          </button>
        </div>
      </div>

      {/* Recent Transactions */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-extrabold text-brand-navy flex items-center gap-1.5">
            <span className="w-1 h-4 rounded-full bg-[#4C9A2A]" />
            Recent Transactions
          </h2>
          <button
            onClick={() => onNavigate('transactions')}
            className="text-xs font-bold text-[#3B871A] hover:underline flex items-center gap-1"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {recentTransactions.map((tx) => (
            <div
              key={tx.id}
              onClick={() =>
                tx.kind === 'Sale' ? onOpenInvoice(tx.raw) : onNavigate('purchases')
              }
              className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                    tx.kind === 'Sale'
                      ? 'bg-emerald-50 border-emerald-200 text-[#3B871A]'
                      : 'bg-blue-50 border-blue-200 text-brand-navy'
                  }`}
                >
                  {tx.kind === 'Sale' ? (
                    <ShoppingCart className="w-4 h-4" />
                  ) : (
                    <Truck className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {tx.kind} - {tx.ref}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{tx.party}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline text-[11px] text-slate-500">
                  {formatDate(tx.date)}
                </span>
                <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                  {formatCurrency(tx.amount)}
                </span>
                <StatusBadge status={tx.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Customers & Suppliers Row */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => onNavigate('customers')}
          className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3] text-left hover:brightness-95 transition"
        >
          <div className="flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[#3B871A] shrink-0" />
            <span className="h-6 w-[1px] bg-[#B4D8AB]" />
            <div>
              <p className="text-xs font-extrabold text-brand-navy">Customers</p>
              <p className="text-[11px] text-slate-600 font-medium">Total: {customers.length}</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#3B871A]" />
        </button>

        <button
          onClick={() => onNavigate('suppliers')}
          className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4] text-left hover:brightness-95 transition"
        >
          <div className="flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-brand-navy shrink-0" />
            <span className="h-6 w-[1px] bg-[#B8D2EC]" />
            <div>
              <p className="text-xs font-extrabold text-brand-navy">Suppliers</p>
              <p className="text-[11px] text-slate-600 font-medium">Total: {suppliers.length}</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-brand-navy" />
        </button>
      </div>
    </div>
  );
};
