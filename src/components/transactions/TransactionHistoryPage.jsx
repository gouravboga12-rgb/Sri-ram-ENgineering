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
import { formatCurrency, formatDate, formatQtyUnit, getTodayISO, compareNewestFirst, resolveItemUnit } from '../../utils/formatters';
import { downloadCSV, exportElementToPdf } from '../../utils/exportUtils';
import { StatusBadge } from '../common/StatusBadge';

export const TransactionHistoryPage = ({ onOpenSaleDetail, onOpenPurchaseDetail }) => {
  const { allSales = [], allPurchases = [], allPayments = [], items = [], showToast } = useApp();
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

    const sRows = allSales
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Sale',
        ref: x.invoiceNo,
        partyLabel: `Sold to Customer: ${x.customerName}`,
        items: x.items || [],
        detail: (x.items || [])
          .map((i) => `${i.name}: ${formatQtyUnit(i.qty, resolveItemUnit(i, items))} × ${formatCurrency(i.rate)} = ${formatCurrency(i.total)}`)
          .join(' | '),
        date: x.date,
        time: x.time,
        createdAt: x.createdAt,
        amount: x.total,
        balance: x.balance,
        status: x.status,
        isDeleted: Boolean(x.isDeleted),
      }));

    const pRows = allPurchases
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Purchase',
        ref: x.billNo,
        partyLabel: `Purchased from Supplier: ${x.supplierName}`,
        items: x.items || [],
        detail: (x.items || [])
          .map((i) => `${i.name}: ${formatQtyUnit(i.qty, resolveItemUnit(i, items))} × ${formatCurrency(i.rate)} = ${formatCurrency(i.total)}`)
          .join(' | '),
        date: x.date,
        time: x.time,
        createdAt: x.createdAt,
        amount: x.total,
        balance: x.balance,
        status: x.status,
        isDeleted: Boolean(x.isDeleted),
      }));

    const payRows = allPayments
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Payment',
        ref: x.type,
        partyLabel: `${x.partyType}: ${x.partyName}`,
        items: [],
        detail: `${x.mode}${x.refBillNo && x.refBillNo !== '-' ? ` • Ref: ${x.refBillNo}` : ''}`,
        date: x.date,
        time: x.time,
        createdAt: x.createdAt,
        amount: x.amount,
        balance: 0,
        status: 'Paid',
        partyType: x.partyType,
        isDeleted: Boolean(x.isDeleted),
      }));

    // Active totals ONLY (exclude deleted transactions)
    const tSales = sRows.filter((r) => !r.isDeleted).reduce((s, r) => s + Number(r.amount || 0), 0);
    const tPur = pRows.filter((r) => !r.isDeleted).reduce((s, r) => s + Number(r.amount || 0), 0);
    const inflow = payRows
      .filter((r) => !r.isDeleted && r.partyType === 'Customer')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const outflow = payRows
      .filter((r) => !r.isDeleted && r.partyType === 'Supplier')
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    const combined = [...sRows, ...pRows, ...payRows]
      .filter((r) => typeFilter === 'All' || r.kind === typeFilter)
      .sort(compareNewestFirst);

    return {
      logs: combined,
      totalSales: tSales,
      totalPurchases: tPur,
      cashInflow: inflow,
      cashOutflow: outflow,
    };
  }, [allSales, allPurchases, allPayments, items, dateBounds, typeFilter]);

  const handleExportCSV = () => {
    downloadCSV(
      `Transaction_History_${dateMode}`,
      ['Date', 'Type', 'Reference', 'Party', 'Itemized Breakdown', 'Total Amount', 'Balance', 'Status'],
      logs.map((l) => [
        l.date,
        l.kind,
        l.ref,
        l.partyLabel,
        l.detail,
        l.isDeleted ? 0 : l.amount,
        l.isDeleted ? 0 : l.balance,
        l.isDeleted ? 'Deleted by Admin' : l.status,
      ])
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
            <p className="text-[11px] text-blue-100">Read-only Day Book & audit trail</p>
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
        {/* 4-Card Period Summary (Active Only) */}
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

        {/* Detailed Audit Logs (No Delete Button) */}
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {logs.map((tx) => {
            const del = tx.isDeleted;
            return (
              <div
                key={tx.id}
                onClick={() => {
                  if (del) return;
                  if (tx.kind === 'Sale') onOpenSaleDetail?.(tx.id);
                  if (tx.kind === 'Purchase') onOpenPurchaseDetail?.(tx.id);
                }}
                className={`p-3 space-y-1.5 ${
                  del
                    ? 'bg-rose-50/40 opacity-85'
                    : tx.kind !== 'Payment'
                    ? 'hover:bg-slate-50 cursor-pointer'
                    : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        del ? 'bg-rose-100 text-rose-600' : 'bg-slate-100'
                      }`}
                    >
                      {tx.kind === 'Sale' ? (
                        <ShoppingCart className={`w-4 h-4 ${del ? 'text-rose-600' : 'text-[#3B871A]'}`} />
                      ) : tx.kind === 'Purchase' ? (
                        <Package className={`w-4 h-4 ${del ? 'text-rose-600' : 'text-brand-navy'}`} />
                      ) : (
                        <HandCoins className={`w-4 h-4 ${del ? 'text-rose-600' : 'text-purple-600'}`} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p
                          className={`text-xs font-extrabold truncate ${
                            del ? 'line-through decoration-rose-600 text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {tx.kind} • {tx.ref}
                        </p>
                        {del && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-[10px] font-extrabold text-rose-700">
                            Deleted by Admin
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[11px] font-bold truncate ${
                          del ? 'line-through decoration-rose-500 text-rose-600' : 'text-brand-navy'
                        }`}
                      >
                        {tx.partyLabel}
                      </p>
                      {del && (
                        <p className="text-[10px] font-semibold text-rose-600">
                          This transaction has been deleted — stock & balance reversed
                        </p>
                      )}
                      <p className="text-[10px] text-slate-400">
                        {formatDate(tx.date)} {tx.time ? `• ${tx.time}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                        del ? 'line-through decoration-rose-600 text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {formatCurrency(tx.amount)}
                    </p>
                    {!del &&
                      (tx.balance > 0 ? (
                        <p className="text-[10px] font-bold text-rose-600 tabular-nums">
                          Bal: {formatCurrency(tx.balance)}
                        </p>
                      ) : (
                        <StatusBadge status={tx.status} />
                      ))}
                  </div>
                </div>

                {/* Itemized Qty x Rate = Total */}
                {tx.items && tx.items.length > 0 ? (
                  <div className="pl-10 space-y-0.5">
                    {tx.items.map((item, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center justify-between text-[11px] px-2 py-1 rounded ${
                          del
                            ? 'bg-rose-50 text-rose-600 line-through decoration-rose-500'
                            : 'bg-slate-50 text-slate-600'
                        }`}
                      >
                        <span className="truncate pr-2">
                          {item.name} ({formatQtyUnit(item.qty, resolveItemUnit(item, items))} × {formatCurrency(item.rate)})
                        </span>
                        <span className="font-bold tabular-nums shrink-0">
                          {formatCurrency(item.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p
                    className={`pl-10 text-[11px] ${
                      del ? 'line-through decoration-rose-500 text-rose-600' : 'text-slate-500'
                    }`}
                  >
                    {tx.detail}
                  </p>
                )}
              </div>
            );
          })}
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
