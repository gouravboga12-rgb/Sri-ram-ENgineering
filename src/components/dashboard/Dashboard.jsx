import React, { useMemo } from 'react';
import {
  ShoppingCart,
  PlusCircle,
  PackagePlus,
  IndianRupee,
  FileText,
  ChevronRight,
  Users,
  Truck,
  ArrowRight,
  User,
  HandCoins,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, compareNewestFirst } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export const Dashboard = ({
  onNavigate,
  onOpenNewSale,
  onOpenNewPurchase,
  onOpenRecordPayment,
  onOpenGenerateInvoice,
  onOpenInvoice,
}) => {
  const { businessProfile, sales, purchases, payments, customers, suppliers } = useApp();

  const recentTransactions = useMemo(() => {
    const sList = sales.map((s) => ({
      id: s.id,
      kind: 'Sale',
      ref: s.invoiceNo,
      party: `Customer: ${s.customerName}`,
      date: s.date,
      createdAt: s.createdAt,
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
      createdAt: p.createdAt,
      amount: p.total,
      status: p.status,
      raw: p,
    }));
    const payList = payments.map((pay) => ({
      id: pay.id,
      kind: pay.type === 'Advance' ? 'Advance' : 'Payment',
      ref: pay.refBillNo && pay.refBillNo !== '-' ? pay.refBillNo : pay.mode,
      party: `${pay.partyType}: ${pay.partyName}`,
      date: pay.date,
      createdAt: pay.createdAt,
      amount: pay.amount,
      status: 'Paid',
      raw: pay,
    }));
    return [...sList, ...pList, ...payList]
      .sort(compareNewestFirst)
      .slice(0, 6);
  }, [sales, purchases, payments]);

  return (
    <div className="space-y-3.5">
      {/* Welcome Row (Clean, without sales/profit KPIs) */}
      <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#DCEAF9] text-brand-navy flex items-center justify-center shrink-0">
            <User className="w-5 h-5" />
          </div>
          <span className="h-8 w-[1.5px] bg-slate-200 shrink-0" />
          <div className="leading-tight min-w-0">
            <p className="text-[11px] text-slate-500 font-medium">Welcome,</p>
            <p className="text-sm font-extrabold text-brand-navy truncate">
              {businessProfile.proprietor}
            </p>
            <p className="text-[11px] text-[#3B871A] font-semibold">Admin</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onNavigate('inventory')}
            className="px-2.5 py-1.5 rounded-xl bg-[#E8F2FC] text-brand-navy border border-[#C6DCF4] text-[11px] font-bold hover:brightness-95"
          >
            Inventory
          </button>
          <button
            onClick={() => onNavigate('account-ledger')}
            className="px-2.5 py-1.5 rounded-xl bg-[#EAF6E6] text-[#266A15] border border-[#CBE7C3] text-[11px] font-bold hover:brightness-95"
          >
            Account Ledger
          </button>
        </div>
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
            onClick={onOpenGenerateInvoice}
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
                tx.kind === 'Sale'
                  ? onOpenInvoice(tx.raw)
                  : tx.kind === 'Purchase'
                  ? onNavigate('purchases')
                  : onNavigate('payments')
              }
              className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                    tx.kind === 'Sale'
                      ? 'bg-emerald-50 border-emerald-200 text-[#3B871A]'
                      : tx.kind === 'Purchase'
                      ? 'bg-blue-50 border-blue-200 text-brand-navy'
                      : 'bg-purple-50 border-purple-200 text-purple-700'
                  }`}
                >
                  {tx.kind === 'Sale' ? (
                    <ShoppingCart className="w-4 h-4" />
                  ) : tx.kind === 'Purchase' ? (
                    <Truck className="w-4 h-4" />
                  ) : (
                    <HandCoins className="w-4 h-4" />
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
