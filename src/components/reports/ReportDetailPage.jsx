import React, { useState, useMemo, useRef } from 'react';
import { ArrowLeft, Download, FileSpreadsheet, Calendar } from 'lucide-react';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/formatters';
import { downloadCSV, exportElementToPdf } from '../../utils/exportUtils';
import { StatusBadge } from '../common/StatusBadge';

export const ReportDetailPage = ({
  reportType,
  preset: initialPreset,
  sales,
  purchases,
  expenses,
  customers,
  suppliers,
  payments,
  onBack,
  onShowToast,
}) => {
  const [dateMode, setDateMode] = useState(
    initialPreset === 'Today' || initialPreset === 'This Week' || initialPreset === 'This Month'
      ? initialPreset
      : 'All'
  );
  const [singleDate, setSingleDate] = useState(getTodayISO());
  const [fromDate, setFromDate] = useState('2026-12-01');
  const [toDate, setToDate] = useState(getTodayISO());
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const reportRef = useRef(null);

  const handleDownloadPdf = async () => {
    if (!reportRef.current || downloadingPdf) return;
    try {
      setDownloadingPdf(true);
      await exportElementToPdf({
        element: reportRef.current,
        filename: `${reportType.replace(/\s+/g, '_')}_${dateMode}.pdf`,
      });
      onShowToast?.(`${reportType} PDF downloaded`);
    } catch (err) {
      onShowToast?.(err.message || 'PDF download failed', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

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
    if (dateMode === 'Custom') {
      return { start: fromDate || '2000-01-01', end: toDate || '2099-12-31' };
    }
    return { start: '2000-01-01', end: '2099-12-31' };
  }, [dateMode, singleDate, fromDate, toDate]);

  const inRange = (d) => d >= dateBounds.start && d <= dateBounds.end;

  const filteredSales = useMemo(() => sales.filter((s) => inRange(s.date)), [sales, dateBounds]);
  const filteredPurchases = useMemo(
    () => purchases.filter((p) => inRange(p.date)),
    [purchases, dateBounds]
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => inRange(e.date)),
    [expenses, dateBounds]
  );
  const filteredPayments = useMemo(
    () => payments.filter((p) => inRange(p.date)),
    [payments, dateBounds]
  );

  const handleExportExcel = () => {
    if (reportType === 'Sales Report') {
      downloadCSV(
        `Sales_Report_${dateMode}`,
        ['Invoice No', 'Date', 'Customer', 'Items', 'Total', 'Paid', 'Balance', 'Status'],
        filteredSales.map((s) => [
          s.invoiceNo,
          s.date,
          s.customerName,
          s.items.map((i) => `${i.name} (${i.qty})`).join('; '),
          s.total,
          Number(s.paidAmount || 0) + Number(s.advanceAdjusted || 0),
          s.balance,
          s.status,
        ])
      );
    } else if (reportType === 'Purchase Report') {
      downloadCSV(
        `Purchase_Report_${dateMode}`,
        ['Bill No', 'Date', 'Supplier', 'Items', 'Total', 'Paid', 'Balance', 'Status'],
        filteredPurchases.map((p) => [
          p.billNo,
          p.date,
          p.supplierName,
          p.items.map((i) => `${i.name} (${i.qty})`).join('; '),
          p.total,
          Number(p.paidAmount || 0) + Number(p.advanceAdjusted || 0),
          p.balance,
          p.status,
        ])
      );
    } else {
      downloadCSV(
        `${reportType.replace(/\s+/g, '_')}_${dateMode}`,
        ['Item', 'Details', 'Amount'],
        buildRows().map((r) => [r.left, r.sub, r.right])
      );
    }
    onShowToast?.(`${reportType} exported as Excel/CSV`);
  };

  const buildRows = () => {
    if (reportType === 'Profit & Loss') {
      const rev = filteredSales.reduce((a, b) => a + Number(b.total || 0), 0);
      const cogs = filteredPurchases.reduce((a, b) => a + Number(b.total || 0), 0);
      const exp = filteredExpenses.reduce((a, b) => a + Number(b.amount || 0), 0);
      return [
        { id: 'r1', left: 'Total Sales Revenue', sub: `${filteredSales.length} invoices`, right: formatCurrency(rev) },
        { id: 'r2', left: 'Total Purchases (COGS)', sub: `${filteredPurchases.length} bills`, right: `- ${formatCurrency(cogs)}` },
        { id: 'r3', left: 'Operating Expenses', sub: `${filteredExpenses.length} entries`, right: `- ${formatCurrency(exp)}` },
        { id: 'r4', left: 'Net Profit / Loss', sub: `Filter: ${dateMode}`, right: formatCurrency(rev - cogs - exp) },
      ];
    }
    if (reportType === 'Advance Report') {
      return filteredPayments
        .filter((p) => p.type === 'Advance')
        .map((p) => ({
          id: p.id,
          left: `${p.partyType}: ${p.partyName}`,
          sub: `${formatDate(p.date)} • ${p.mode}`,
          right: formatCurrency(p.amount),
        }));
    }
    if (reportType === 'Customer Report') {
      return customers.map((c) => {
        const due = filteredSales
          .filter((s) => s.customerId === c.id)
          .reduce((sum, s) => sum + Number(s.balance || 0), 0);
        return {
          id: c.id,
          left: c.name,
          sub: `${c.phone} • Adv: ${formatCurrency(c.advanceBalance || 0)}`,
          right: `Due: ${formatCurrency(due)}`,
        };
      });
    }
    return suppliers.map((sup) => {
      const due = filteredPurchases
        .filter((p) => p.supplierId === sup.id)
        .reduce((sum, p) => sum + Number(p.balance || 0), 0);
      return {
        id: sup.id,
        left: sup.name,
        sub: `${sup.phone} • Adv: ${formatCurrency(sup.advancePaid || 0)}`,
        right: `Due: ${formatCurrency(due)}`,
      };
    });
  };

  const isSales = reportType === 'Sales Report';
  const isPurchase = reportType === 'Purchase Report';

  const summaryStats = isSales
    ? {
        aLabel: 'Total Sales',
        aVal: filteredSales.reduce((s, x) => s + Number(x.total || 0), 0),
        bLabel: 'Received',
        bVal: filteredSales.reduce(
          (s, x) => s + Number(x.paidAmount || 0) + Number(x.advanceAdjusted || 0),
          0
        ),
        cLabel: 'Pending',
        cVal: filteredSales.reduce((s, x) => s + Number(x.balance || 0), 0),
      }
    : isPurchase
    ? {
        aLabel: 'Total Purchases',
        aVal: filteredPurchases.reduce((s, x) => s + Number(x.total || 0), 0),
        bLabel: 'Paid',
        bVal: filteredPurchases.reduce(
          (s, x) => s + Number(x.paidAmount || 0) + Number(x.advanceAdjusted || 0),
          0
        ),
        cLabel: 'Pending',
        cVal: filteredPurchases.reduce((s, x) => s + Number(x.balance || 0), 0),
      }
    : null;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition shrink-0"
            aria-label="Back to Reports"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold leading-tight truncate">
              {reportType}
            </h1>
            <p className="text-[11px] text-blue-100">Filter: {dateMode}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="px-2.5 py-1.5 rounded-lg bg-white text-rose-700 text-xs font-bold flex items-center gap-1 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingPdf ? '...' : 'PDF'}
          </button>
          <button
            onClick={handleExportExcel}
            className="px-2.5 py-1.5 rounded-lg bg-[#66B933] text-white text-xs font-bold flex items-center gap-1"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>

      {/* Dedicated Date-Wise Filter Bar */}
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

      {/* PDF Exportable Body */}
      <div ref={reportRef} className="space-y-3">
      {/* Summary Strip for Sales / Purchase Reports */}
      {summaryStats && (
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
            <p className="text-[10px] font-semibold text-slate-600">{summaryStats.aLabel}</p>
            <p className="text-sm font-extrabold text-brand-navy tabular-nums">
              {formatCurrency(summaryStats.aVal)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
            <p className="text-[10px] font-semibold text-slate-600">{summaryStats.bLabel}</p>
            <p className="text-sm font-extrabold text-[#266A15] tabular-nums">
              {formatCurrency(summaryStats.bVal)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#FFF6E5] border border-[#F3DFB4]">
            <p className="text-[10px] font-semibold text-slate-600">{summaryStats.cLabel}</p>
            <p className="text-sm font-extrabold text-amber-900 tabular-nums">
              {formatCurrency(summaryStats.cVal)}
            </p>
          </div>
        </div>
      )}

      {/* Dedicated Sales Report Rows */}
      {isSales && (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 print-area">
          {filteredSales.map((s) => (
            <div key={s.id} className="p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-brand-navy">
                  {s.invoiceNo} • {s.customerName}
                </span>
                <StatusBadge status={s.status} />
              </div>
              <p className="text-[11px] text-slate-500">
                {formatDate(s.date)} • {s.items.map((i) => `${i.name} (${i.qty})`).join(', ')}
              </p>
              <div className="flex items-center justify-between text-xs pt-1 tabular-nums">
                <span className="text-slate-600">
                  Paid: <strong className="text-[#266A15]">{formatCurrency(s.paidAmount + s.advanceAdjusted)}</strong>
                </span>
                <span className="text-slate-600">
                  Bal: <strong className="text-rose-600">{formatCurrency(s.balance)}</strong>
                </span>
                <span className="font-extrabold text-slate-900">{formatCurrency(s.total)}</span>
              </div>
            </div>
          ))}
          {filteredSales.length === 0 && (
            <p className="text-xs text-slate-500 py-8 text-center">No sales in this date range.</p>
          )}
        </div>
      )}

      {/* Dedicated Purchase Report Rows */}
      {isPurchase && (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 print-area">
          {filteredPurchases.map((p) => (
            <div key={p.id} className="p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-brand-navy">
                  {p.billNo} • {p.supplierName}
                </span>
                <StatusBadge status={p.status} />
              </div>
              <p className="text-[11px] text-slate-500">
                {formatDate(p.date)} • {p.items.map((i) => `${i.name} (${i.qty})`).join(', ')}
              </p>
              <div className="flex items-center justify-between text-xs pt-1 tabular-nums">
                <span className="text-slate-600">
                  Paid: <strong className="text-[#266A15]">{formatCurrency(p.paidAmount + p.advanceAdjusted)}</strong>
                </span>
                <span className="text-slate-600">
                  Bal: <strong className="text-rose-600">{formatCurrency(p.balance)}</strong>
                </span>
                <span className="font-extrabold text-slate-900">{formatCurrency(p.total)}</span>
              </div>
            </div>
          ))}
          {filteredPurchases.length === 0 && (
            <p className="text-xs text-slate-500 py-8 text-center">
              No purchases in this date range.
            </p>
          )}
        </div>
      )}

      {/* Other Report Types */}
      {!isSales && !isPurchase && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100 print-area">
          {buildRows().map((r) => (
            <div key={r.id} className="p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{r.left}</p>
                <p className="text-[11px] text-slate-500 truncate">{r.sub}</p>
              </div>
              <span className="text-xs sm:text-sm font-extrabold text-brand-navy tabular-nums shrink-0">
                {r.right}
              </span>
            </div>
          ))}
        </div>
      )}
      </div>
    </div>
  );
};
