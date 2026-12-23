import React, { useState, useMemo } from 'react';
import { History, ShoppingCart, Package, HandCoins } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export const TransactionHistoryPage = () => {
  const { sales, purchases, payments } = useApp();
  const [filter, setFilter] = useState('All');

  const all = useMemo(() => {
    const s = sales.map((x) => ({
      id: x.id,
      kind: 'Sale',
      ref: x.invoiceNo,
      party: x.customerName,
      date: x.date,
      amount: x.total,
      status: x.status,
    }));
    const p = purchases.map((x) => ({
      id: x.id,
      kind: 'Purchase',
      ref: x.billNo,
      party: x.supplierName,
      date: x.date,
      amount: x.total,
      status: x.status,
    }));
    const pay = payments.map((x) => ({
      id: x.id,
      kind: 'Payment',
      ref: x.type,
      party: `${x.partyType}: ${x.partyName}`,
      date: x.date,
      amount: x.amount,
      status: 'Paid',
    }));
    return [...s, ...p, ...pay]
      .filter((item) => filter === 'All' || item.kind === filter)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [sales, purchases, payments, filter]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-brand-navy to-brand-navy-light p-4 sm:p-5 text-white flex items-center gap-3 shadow-md">
        <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
          <History className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold">Transaction History</h1>
          <p className="text-xs text-blue-100">All sales, purchases & payments</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {['All', 'Sale', 'Purchase', 'Payment'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
              filter === f
                ? 'bg-brand-navy text-white border-brand-navy'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
        {all.map((tx) => (
          <div key={tx.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-brand-navy flex items-center justify-center shrink-0">
                {tx.kind === 'Sale' ? (
                  <ShoppingCart className="w-4 h-4 text-brand-green" />
                ) : tx.kind === 'Purchase' ? (
                  <Package className="w-4 h-4 text-brand-navy" />
                ) : (
                  <HandCoins className="w-4 h-4 text-purple-600" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                  {tx.kind} • {tx.ref}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {tx.party} • {formatDate(tx.date)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(tx.amount)}
              </span>
              <StatusBadge status={tx.status} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
