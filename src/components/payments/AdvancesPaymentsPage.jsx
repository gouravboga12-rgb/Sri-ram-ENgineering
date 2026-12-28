import React, { useState } from 'react';
import { HandCoins, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';

export const AdvancesPaymentsPage = ({ onOpenRecordPayment }) => {
  const { payments, customers, suppliers, deletePayment } = useApp();
  const [tab, setTab] = useState('All');

  const custAdvances = customers.reduce((s, c) => s + Number(c.advanceBalance || 0), 0);
  const supAdvances = suppliers.reduce((s, sup) => s + Number(sup.advancePaid || 0), 0);

  const filtered = payments.filter((p) => (tab === 'All' ? true : p.partyType === tab));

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
            <div>
              <div className="flex items-center gap-2">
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
                {formatDate(p.date)} • {p.mode} {p.refBillNo !== '-' ? `• Ref: ${p.refBillNo}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(p.amount)}
              </span>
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
      </div>
    </div>
  );
};
