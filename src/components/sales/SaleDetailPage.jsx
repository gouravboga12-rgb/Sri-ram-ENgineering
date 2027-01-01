import React, { useState } from 'react';
import {
  ArrowLeft,
  FileText,
  Plus,
  IndianRupee,
  Phone,
  MapPin,
  CreditCard,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, formatQtyUnit, getTodayISO, resolveItemUnit } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export const SaleDetailPage = ({ saleId, onBack, onOpenInvoice }) => {
  const { sales, customers, items, payments, recordPayment } = useApp();
  const sale = sales.find((s) => s.id === saleId);

  const [showPayForm, setShowPayForm] = useState(false);
  const [payForm, setPayForm] = useState({
    date: getTodayISO(),
    amount: '',
    mode: 'UPI / PhonePe',
    notes: '',
  });

  if (!sale) {
    return (
      <div className="p-6 text-center text-sm text-slate-500">
        Sale not found.{' '}
        <button onClick={onBack} className="text-brand-navy font-bold underline">
          Back to Sales
        </button>
      </div>
    );
  }

  const customer = customers.find((c) => c.id === sale.customerId);
  const billPayments = payments.filter(
    (p) => p.partyType === 'Customer' && (p.refBillId === sale.id || p.refBillNo === sale.invoiceNo)
  );

  const handleAddInstallment = (e) => {
    e.preventDefault();
    const amt = Number(payForm.amount) || 0;
    if (amt <= 0) return;
    const curBal = Number(sale.balance || 0);
    const balLine =
      amt > curBal
        ? `Excess ${formatCurrency(amt - curBal)} → Customer Advance`
        : `New Balance Due: ${formatCurrency(Math.max(0, curBal - amt))}`;
    if (
      !window.confirm(
        `Confirm Partial / Bill Payment?\n\nInvoice: ${sale.invoiceNo}\nCustomer: ${sale.customerName}\nPayment Now: ${formatCurrency(amt)}\n${balLine}\nMode: ${payForm.mode} • Date: ${formatDate(payForm.date)}`
      )
    ) {
      return;
    }
    recordPayment({
      partyType: 'Customer',
      partyId: sale.customerId,
      partyName: sale.customerName,
      type: 'Bill Payment',
      refBillId: sale.id,
      refBillNo: sale.invoiceNo,
      amount: amt,
      mode: payForm.mode,
      date: payForm.date,
      notes: payForm.notes || 'Installment payment',
    });
    setPayForm({ date: getTodayISO(), amount: '', mode: 'UPI / PhonePe', notes: '' });
    setShowPayForm(false);
  };

  return (
    <div className="space-y-3">
      {/* Header with Back & View Invoice */}
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition shrink-0"
            aria-label="Back to Sales"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold leading-tight truncate">
              {sale.invoiceNo}
            </h1>
            <p className="text-[11px] text-blue-100 truncate">
              {sale.customerName} • {formatDate(sale.date)}
            </p>
          </div>
        </div>

        <button
          onClick={() => onOpenInvoice(sale)}
          className="px-3 py-1.5 rounded-xl bg-white text-brand-navy text-xs font-extrabold flex items-center gap-1 shadow-sm shrink-0"
        >
          <FileText className="w-3.5 h-3.5 text-[#3B871A]" />
          Invoice
        </button>
      </div>

      {/* Customer & Status Card */}
      <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-sm flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-extrabold text-brand-navy">{sale.customerName}</p>
          {customer?.phone && (
            <p className="text-[11px] text-slate-600 flex items-center gap-1">
              <Phone className="w-3 h-3 text-slate-400" /> {customer.phone}
            </p>
          )}
          {customer?.address && (
            <p className="text-[11px] text-slate-600 flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> {customer.address}
            </p>
          )}
        </div>
        <StatusBadge status={sale.status} />
      </div>

      {/* 4-Stat Payment Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
          <p className="text-[10px] font-semibold text-slate-600">Bill Total</p>
          <p className="text-sm font-extrabold text-brand-navy tabular-nums">
            {formatCurrency(sale.total)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#F4EEFC] border border-[#DFCEF5]">
          <p className="text-[10px] font-semibold text-slate-600">Advance Adj.</p>
          <p className="text-sm font-extrabold text-purple-700 tabular-nums">
            {formatCurrency(sale.advanceAdjusted)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
          <p className="text-[10px] font-semibold text-slate-600">Total Paid</p>
          <p className="text-sm font-extrabold text-[#266A15] tabular-nums">
            {formatCurrency(sale.paidAmount)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#F5C6C6]">
          <p className="text-[10px] font-semibold text-slate-600">Balance Due</p>
          <p className="text-sm font-extrabold text-rose-700 tabular-nums">
            {formatCurrency(sale.balance)}
          </p>
        </div>
      </div>

      {/* Quotation / Itemized Breakdown */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-brand-navy">
          Quotation / Items ({sale.items.length})
        </div>
        <div className="divide-y divide-slate-100">
          {sale.items.map((item, idx) => (
            <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">{item.name}</p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {formatQtyUnit(item.qty, resolveItemUnit(item, items))} × {formatCurrency(item.rate)}
                </p>
              </div>
              <span className="font-extrabold text-slate-900 tabular-nums shrink-0">
                {formatCurrency(item.total)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Installment Payment Ledger */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-brand-navy flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-[#3B871A]" />
            Payment Ledger ({billPayments.length})
          </span>
          {sale.balance > 0 && !showPayForm && (
            <button
              onClick={() => {
                setPayForm({
                  date: getTodayISO(),
                  amount: String(sale.balance),
                  mode: 'UPI / PhonePe',
                  notes: '',
                });
                setShowPayForm(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#3B871A] text-white text-[11px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Remaining Payment
            </button>
          )}
        </div>

        {/* Inline Add Remaining Payment Form */}
        {showPayForm && (
          <form onSubmit={handleAddInstallment} className="p-3.5 bg-emerald-50/50 border-b border-emerald-200 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={payForm.amount}
                  onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white tabular-nums"
                  required
                />
                {Number(payForm.amount) > Number(sale.balance || 0) && (
                  <p className="text-[10px] font-bold text-[#266A15] mt-1">
                    + {formatCurrency(Number(payForm.amount) - Number(sale.balance || 0))} excess will credit to Customer Advance
                  </p>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={payForm.date}
                  onChange={(e) => setPayForm((f) => ({ ...f, date: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Mode</label>
                <select
                  value={payForm.mode}
                  onChange={(e) => setPayForm((f) => ({ ...f, mode: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                >
                  <option>UPI / PhonePe</option>
                  <option>Cash</option>
                  <option>Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={payForm.notes}
                  onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Optional"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPayForm(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-[#3B871A] text-white text-xs font-bold flex items-center gap-1"
              >
                <IndianRupee className="w-3.5 h-3.5" />
                Save Payment
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100">
          {billPayments.map((p) => (
            <div key={p.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {p.type === 'Advance' ? 'Surplus Advance Credit' : p.mode} • {formatDate(p.date)}
                </p>
                <p className="text-[11px] text-slate-500">{p.notes || 'Bill payment'}</p>
              </div>
              <span className="text-xs font-extrabold text-[#266A15] tabular-nums">
                + {formatCurrency(p.amount)}
              </span>
            </div>
          ))}
          {billPayments.length === 0 && (
            <p className="text-xs text-slate-500 py-5 text-center">
              No payments recorded yet against this bill.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
