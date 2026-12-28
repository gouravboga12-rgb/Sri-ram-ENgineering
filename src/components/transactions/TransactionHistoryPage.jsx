import React, { useState, useMemo, useRef } from 'react';
import {
  History,
  ShoppingCart,
  Package,
  HandCoins,
  Download,
  FileSpreadsheet,
  Calendar,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/formatters';
import { downloadCSV, exportElementToPdf } from '../../utils/exportUtils';
import { StatusBadge } from '../common/StatusBadge';

export const TransactionHistoryPage = ({ onOpenSaleDetail, onOpenPurchaseDetail }) => {
  const { sales, purchases, payments, showToast } = useApp();
  const [dateMode, setDateMode] = useState('All');
  const [singleDate, setSingleDate] = useState(getTodayISO());
  const [fromDate, setFromDate] = useState('2026-12-01');
  const [toDate, setToDate] = useState(getTodayISO());
  const [typeFilter, setTypeFilter] = useState('All');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const reportRef = useRef(null);

  const dateBounds = useMemo(() => {
    const today = getTodayISO();
    const ref = new Date(today + 'T00:00:00');
    if (dateMode === 'Today') return { start: today, end: today };
    if (dateMode === 'Yesterday') {
      const y = new Date(ref);
      y.setDate(ref.getDate() - 1);
      const yStr = y.toISOString().split('T')[0];
      return { start: yStr, end: yStr };
    }
    if (dateMode === 'This Week') {
      const w = new Date(ref);
      w.setDate(ref.getDate() - 7);
      return { start: w.toISOString().split('T')[0], end: today };
    }
    if (dateMode === 'This Month') {
      return { start: `${today.slice(0, 7)}-01`, end: today };
    }
    if (dateMode === 'Single') return { start: singleDate, end: singleDate };
    if (dateMode === 'Custom') return { start: fromDate || '2000-01-01', end: toDate || '2099-12-31' };
    return { start: '2000-01-01', end: '2099-12-31' };
  }, [dateMode, singleDate, fromDate, toDate]);

  const { logs, totalSales, totalPurchases, cashInflow, cashOutflow } = useMemo(() => {
    const inRange = (d) => d >= dateBounds.start && d <= dateBounds.end;

    const sRows = sales
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Sale',
        ref: x.invoiceNo,
        partyLabel: `Sold to Customer: ${x.customerName}`,
        party: x.customerName,
        items: x.items || [],
        detail: (x.items || [])
          .map((i) => `${i.name}: ${i.qty} × ${formatCurrency(i.rate)} = ${formatCurrency(i.total)}`)
          .join(' | '),
        date: x.date,
        time: x.time,
        amount: x.total,
        balance: x.balance,
        status: x.status,
      }));

    const pRows = purchases
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Purchase',
        ref: x.billNo,
        partyLabel: `Purchased from Supplier: ${x.supplierName}`,
        party: x.supplierName,
        items: x.items || [],
        detail: (x.items || [])
          .map((i) => `${i.name}: ${i.qty} × ${formatCurrency(i.rate)} = ${formatCurrency(i.total)}`)
          .join(' | '),
        date: x.date,
        time: x.time,
        amount: x.total,
        balance: x.balance,
        status: x.status,
      }));

    const payRows = payments
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Payment',
        ref: x.type,
        partyLabel: `${x.partyType}: ${x.partyName}`,
        party: x.partyName,
        items: [],
        detail: `${x.mode}${x.refBillNo && x.refBillNo !== '-' ? ` • Ref: ${x.refBillNo}` : ''}`,
        date: x.date,
        time: x.time,
        amount: x.amount,
        balance: 0,
        status: 'Paid',
        partyType: x.partyType,
      }));

    const tSales = sRows.reduce((s, r) => s + Number(r.amount || 0), 0);
    const tPur = pRows.reduce((s, r) => s + Number(r.amount || 0), 0);
    const inflow = payRows
      .filter((r) => r.partyType === 'Customer')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const outflow = payRows
      .filter((r) => r.partyType === 'Supplier')
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    const combined = [...sRows, ...pRows, ...payRows]
      .filter((r) => typeFilter === 'All' || r.kind === typeFilter)
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    return {
      logs: combined,
      totalSales: tSales,
      totalPurchases: tPur,
      cashInflow: inflow,
      cashOutflow: outflow,
    };
  }, [sales, purchases, payments, dateBounds, typeFilter]);

  const handleExportCSV = () => {
    downloadCSV(
      `Transaction_History_${dateMode}`,
      ['Date', 'Type', 'Reference', 'Party', 'Itemized Breakdown', 'Total Amount', 'Balance', 'Status'],
      logs.map((l) => [l.date, l.kind, l.ref, l.partyLabel, l.detail, l.amount, l.balance, l.status])
    );
    showToast('Transaction History exported as Excel/CSV');
  };

  const handleDownloadPdf = async () => {
    if (!reportRef.current || downloadingPdf) return;
    try {
      setDownloadingPdf(true);
      await exportElementToPdf({
        element: reportRef.current,
        filename: `Transaction_History_${dateMode}.pdf`,
      });
      showToast('Transaction History PDF downloaded');
    } catch (err) {
      showToast(err.message || 'PDF download failed', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Header Banner */}
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow no-print">
        <div className="flex items-center gap-2.5">
          <History className="w-6 h-6" />
          <div>
            <h1 className="text-lg font-extrabold leading-tight">Transaction History</h1>
            <p className="text-[11px] text-blue-100">Day Book & itemized logs</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="px-2.5 py-1.5 rounded-lg bg-white text-rose-700 text-xs font-bold flex items-center gap-1 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingPdf ? '...' : 'PDF'}
          </button>
          <button
            onClick={handleExportCSV}
            className="px-2.5 py-1.5 rounded-lg bg-[#66B933] text-white text-xs font-bold flex items-center gap-1"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>

      {/* Date-Wise Filter Pills */}
      <div className="flex flex-wrap gap-1.5 no-print">
        {['All', 'Today', 'Yesterday', 'This Week', 'This Month', 'Single', 'Custom'].map((m) => (
          <button
            key={m}
            onClick={() => setDateMode(m)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center gap-1 ${
              dateMode === m
                ? 'bg-[#3B871A] text-white border-[#3B871A]'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {(m === 'Single' || m === 'Custom') && <Calendar className="w-3 h-3" />}
            {m === 'Single' ? 'Pick Date' : m}
          </button>
        ))}
      </div>

      {dateMode === 'Single' && (
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center gap-2 no-print">
          <span className="text-xs font-semibold text-slate-600">Date:</span>
          <input
            type="date"
            value={singleDate}
            onChange={(e) => setSingleDate(e.target.value)}
            className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
          />
        </div>
      )}

      {dateMode === 'Custom' && (
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center gap-2 no-print">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="flex-1 px-2 py-1 rounded-lg border border-slate-200 text-xs"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="flex-1 px-2 py-1 rounded-lg border border-slate-200 text-xs"
          />
        </div>
      )}

      {/* Type Filter */}
      <div className="grid grid-cols-4 gap-1.5 no-print">
        {['All', 'Sale', 'Purchase', 'Payment'].map((f) => (
          <button
            key={f}
            onClick={() => setTypeFilter(f)}
            className={`py-1.5 rounded-xl text-[11px] font-bold border ${
              typeFilter === f
                ? 'bg-brand-navy text-white border-brand-navy'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* PDF Exportable Section */}
      <div ref={reportRef} className="space-y-3">
        {/* 4-Card Period Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
            <p className="text-[10px] font-semibold text-slate-600">Sales</p>
            <p className="text-xs sm:text-sm font-extrabold text-[#266A15] tabular-nums">
              {formatCurrency(totalSales)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
            <p className="text-[10px] font-semibold text-slate-600">Purchases</p>
            <p className="text-xs sm:text-sm font-extrabold text-brand-navy tabular-nums">
              {formatCurrency(totalPurchases)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <p className="text-[10px] font-semibold text-slate-600">Cash Inflow</p>
            <p className="text-xs sm:text-sm font-extrabold text-[#266A15] tabular-nums">
              {formatCurrency(cashInflow)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#FFF6E5] border border-[#F3DFB4]">
            <p className="text-[10px] font-semibold text-slate-600">Cash Outflow</p>
            <p className="text-xs sm:text-sm font-extrabold text-amber-900 tabular-nums">
              {formatCurrency(cashOutflow)}
            </p>
          </div>
        </div>

        {/* Detailed Logs with Clear Itemized Qty x Rate = Total */}
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {logs.map((tx) => (
            <div
              key={tx.id}
              onClick={() => {
                if (tx.kind === 'Sale') onOpenSaleDetail?.(tx.id);
                if (tx.kind === 'Purchase') onOpenPurchaseDetail?.(tx.id);
              }}
              className={`p-3 space-y-1.5 ${
                tx.kind !== 'Payment' ? 'hover:bg-slate-50 cursor-pointer' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    {tx.kind === 'Sale' ? (
                      <ShoppingCart className="w-4 h-4 text-[#3B871A]" />
                    ) : tx.kind === 'Purchase' ? (
                      <Package className="w-4 h-4 text-brand-navy" />
                    ) : (
                      <HandCoins className="w-4 h-4 text-purple-600" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {tx.kind} • {tx.ref}
                    </p>
                    <p className="text-[11px] font-bold text-brand-navy truncate">
                      {tx.partyLabel}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {formatDate(tx.date)} {tx.time ? `• ${tx.time}` : ''}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatCurrency(tx.amount)}
                  </p>
                  {tx.balance > 0 ? (
                    <p className="text-[10px] font-bold text-rose-600 tabular-nums">
                      Bal: {formatCurrency(tx.balance)}
                    </p>
                  ) : (
                    <StatusBadge status={tx.status} />
                  )}
                </div>
              </div>

              {/* Itemized Qty x Rate = Total */}
              {tx.items && tx.items.length > 0 ? (
                <div className="pl-10 space-y-0.5">
                  {tx.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50 px-2 py-1 rounded"
                    >
                      <span className="truncate pr-2">
                        {item.name} ({item.qty} × {formatCurrency(item.rate)})
                      </span>
                      <span className="font-bold text-slate-800 tabular-nums shrink-0">
                        {formatCurrency(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="pl-10 text-[11px] text-slate-500">{tx.detail}</p>
              )}
            </div>
          ))}
          {logs.length === 0 && (
            <p className="text-xs text-slate-500 py-8 text-center">
              No transactions found for the selected date filter.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
