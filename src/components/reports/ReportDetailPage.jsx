import React, { useState, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Calendar,
  Receipt,
  User,
  Truck,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Search,
} from 'lucide-react';
import { apiRequest } from '../../utils/api';
import {
  buildInventoryReportData,
  computeTradingProfit,
  formatCurrency,
  formatDate,
  formatItemsBreakdown,
  formatQtyUnit,
  getTodayISO,
} from '../../utils/formatters';
import { downloadCSV, exportElementToPdf } from '../../utils/exportUtils';
import { StatusBadge } from '../common/StatusBadge';

export const ReportDetailPage = ({
  reportType,
  preset: initialPreset,
  customRange: initialCustomRange,
  sales,
  purchases,
  expenses,
  items = [],
  stockMovements = [],
  customers,
  suppliers,
  payments,
  onBack,
  onShowToast,
  onOpenSaleDetail,
  onOpenPurchaseDetail,
  onOpenCustomerProfile,
  onOpenSupplierProfile,
}) => {
  const [dateMode, setDateMode] = useState(
    initialPreset === 'Today' ||
      initialPreset === 'This Week' ||
      initialPreset === 'This Month' ||
      initialPreset === 'Custom'
      ? initialPreset
      : 'All'
  );
  const [singleDate, setSingleDate] = useState(getTodayISO());
  const [fromDate, setFromDate] = useState(initialCustomRange?.start || '2026-12-01');
  const [toDate, setToDate] = useState(initialCustomRange?.end || getTodayISO());
  const [moveFilter, setMoveFilter] = useState('moved');
  const [invSearch, setInvSearch] = useState('');
  const [expandedProdIds, setExpandedProdIds] = useState({});
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const reportRef = useRef(null);

  const isInventory = reportType === 'Inventory Report';

  const getPeriodLabel = () => {
    if (dateMode === 'Single') return formatDate(singleDate);
    if (dateMode === 'Custom') return `${formatDate(fromDate)} to ${formatDate(toDate)}`;
    return dateMode;
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    try {
      setDownloadingPdf(true);
      if (isInventory) {
        const res = await apiRequest('/export/inventory-pdf', {
          method: 'POST',
          body: JSON.stringify({
            periodLabel: getPeriodLabel(),
            rows: filteredInvRows,
            flatLogs: invReport.flatLogs,
            summary: invReport.summary,
          }),
        });
        const byteChars = atob(res.base64);
        const byteNumbers = new Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i += 1) byteNumbers[i] = byteChars.charCodeAt(i);
        const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = res.filename || `Inventory_Report_${dateMode}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        onShowToast?.('Inventory Report PDF downloaded (with photos)');
        return;
      }
      if (!reportRef.current) return;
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

  const invReport = useMemo(
    () =>
      buildInventoryReportData({
        items,
        purchases,
        sales,
        stockMovements,
        startDate: dateBounds.start,
        endDate: dateBounds.end,
      }),
    [items, purchases, sales, stockMovements, dateBounds]
  );

  const filteredInvRows = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return invReport.rows.filter((r) => {
      if (
        q &&
        !(r.name || '').toLowerCase().includes(q) &&
        !(r.brand || '').toLowerCase().includes(q) &&
        !(r.sku || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (moveFilter === 'moved') return r.inQty > 0 || r.outQty > 0;
      if (moveFilter === 'in') return r.inQty > 0;
      if (moveFilter === 'out') return r.outQty > 0;
      return true;
    });
  }, [invReport.rows, invSearch, moveFilter]);

  const handleExportExcel = () => {
    if (isInventory) {
      downloadCSV(
        `Inventory_Report_${dateMode}`,
        ['Product', 'Brand', 'SKU', 'Unit', 'Stock In', 'In Value', 'Stock Out', 'Out Value', 'Net Change', 'Closing Stock', 'Movements'],
        filteredInvRows.map((r) => [
          r.name,
          r.brand,
          r.sku,
          r.unit,
          r.inQty,
          r.inValue,
          r.outQty,
          r.outValue,
          r.netChange,
          r.stockQty,
          (r.logs || []).map((l) => `${l.type} ${l.ref} ${l.party} (${l.qty} ${r.unit})`).join(' | '),
        ])
      );
      onShowToast?.('Inventory Report exported as Excel/CSV');
      return;
    }
    if (reportType === 'Sales Report') {
      downloadCSV(
        `Sales_Report_${dateMode}`,
        ['Invoice No', 'Date', 'Customer', 'Items Breakdown', 'Total', 'Paid', 'Due', 'Status'],
        filteredSales.map((s) => [
          s.invoiceNo,
          s.date,
          s.customerName,
          formatItemsBreakdown(s.items, items).text,
          s.total,
          Number(s.paidAmount || 0) + Number(s.advanceAdjusted || 0),
          s.balance,
          s.status,
        ])
      );
    } else if (reportType === 'Purchase Report') {
      downloadCSV(
        `Purchase_Report_${dateMode}`,
        ['Bill No', 'Date', 'Supplier', 'Items Breakdown', 'Total', 'Paid', 'Balance', 'Status'],
        filteredPurchases.map((p) => [
          p.billNo,
          p.date,
          p.supplierName,
          formatItemsBreakdown(p.items, items).text,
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
      const pl = computeTradingProfit(filteredSales, items, filteredExpenses);
      const totalPurchased = filteredPurchases.reduce((a, b) => a + Number(b.total || 0), 0);
      const custDue = filteredSales.reduce((a, b) => a + Number(b.balance || 0), 0);
      const supDue = filteredPurchases.reduce((a, b) => a + Number(b.balance || 0), 0);
      return [
        { id: 'r1', left: 'Total Sales Revenue', sub: `${filteredSales.length} invoices`, right: formatCurrency(pl.revenue) },
        { id: 'r2', left: 'Less: Cost of Sold Goods', sub: 'Qty sold × inventory purchase rate', right: `- ${formatCurrency(pl.soldGoodsCost)}` },
        { id: 'r3', left: 'Gross Profit', sub: `Margin: ${pl.marginPct.toFixed(1)}%`, right: formatCurrency(pl.grossProfit), highlight: true },
        { id: 'r4', left: 'Less: Operating Expenses (Petty Cash)', sub: `${filteredExpenses.length} entries`, right: `- ${formatCurrency(pl.operatingExpenses)}` },
        { id: 'r5', left: 'Net Trading Profit / Loss', sub: `Filter: ${dateMode}`, right: formatCurrency(pl.netProfit), highlight: true, profit: pl.netProfit },
        { id: 'r6', left: 'Total Stock Purchased', sub: `${filteredPurchases.length} supplier bills (Stock & Cash Position)`, right: formatCurrency(totalPurchased) },
        { id: 'r7', left: 'Unsold Inventory Value', sub: 'Current shelf stock at purchase rate', right: formatCurrency(pl.inventoryValue) },
        { id: 'r8', left: 'Customer Pending Due', sub: 'Receivable in this period', right: formatCurrency(custDue) },
        { id: 'r9', left: 'Supplier Pending Due', sub: 'Payable in this period', right: formatCurrency(supDue) },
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
          sub: c.phone || 'Customer',
          right: `Due: ${formatCurrency(due)}`,
          onClick: onOpenCustomerProfile ? () => onOpenCustomerProfile(c.id) : undefined,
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
        onClick: onOpenSupplierProfile ? () => onOpenSupplierProfile(sup.id) : undefined,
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
            <div key={s.id} className="p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-brand-navy">
                  {s.invoiceNo} • {s.customerName}
                </span>
                <StatusBadge status={s.status} />
              </div>
              <p className="text-[11px] text-slate-500">
                {formatDate(s.date)} • {formatItemsBreakdown(s.items, items).text}
              </p>
              <div className="flex items-center justify-between text-xs pt-0.5 tabular-nums">
                <span className="text-slate-600">
                  Paid: <strong className="text-[#266A15]">{formatCurrency(Number(s.paidAmount || 0) + Number(s.advanceAdjusted || 0))}</strong>
                </span>
                <span className="text-slate-600">
                  Due: <strong className="text-rose-600">{formatCurrency(s.balance)}</strong>
                </span>
                <span className="font-extrabold text-slate-900">{formatCurrency(s.total)}</span>
              </div>
              {(onOpenSaleDetail || onOpenCustomerProfile) && (
                <div className="flex items-center gap-2 pt-1 no-print">
                  {onOpenSaleDetail && (
                    <button
                      onClick={() => onOpenSaleDetail(s.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#E8F2FC] border border-[#C6DCF4] text-brand-navy text-[11px] font-bold flex items-center gap-1 hover:brightness-95 transition"
                    >
                      <Receipt className="w-3 h-3" />
                      View Bill
                    </button>
                  )}
                  {onOpenCustomerProfile && s.customerId && (
                    <button
                      onClick={() => onOpenCustomerProfile(s.customerId)}
                      className="px-2.5 py-1 rounded-lg bg-[#EAF6E6] border border-[#CBE7C3] text-[#266A15] text-[11px] font-bold flex items-center gap-1 hover:brightness-95 transition"
                    >
                      <User className="w-3 h-3" />
                      Customer Profile
                    </button>
                  )}
                </div>
              )}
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
            <div key={p.id} className="p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-brand-navy">
                  {p.billNo} • {p.supplierName}
                </span>
                <StatusBadge status={p.status} />
              </div>
              <p className="text-[11px] text-slate-500">
                {formatDate(p.date)} • {formatItemsBreakdown(p.items, items).text}
              </p>
              <div className="flex items-center justify-between text-xs pt-0.5 tabular-nums">
                <span className="text-slate-600">
                  Paid: <strong className="text-[#266A15]">{formatCurrency(Number(p.paidAmount || 0) + Number(p.advanceAdjusted || 0))}</strong>
                </span>
                <span className="text-slate-600">
                  Due: <strong className="text-rose-600">{formatCurrency(p.balance)}</strong>
                </span>
                <span className="font-extrabold text-slate-900">{formatCurrency(p.total)}</span>
              </div>
              {(onOpenPurchaseDetail || onOpenSupplierProfile) && (
                <div className="flex items-center gap-2 pt-1 no-print">
                  {onOpenPurchaseDetail && (
                    <button
                      onClick={() => onOpenPurchaseDetail(p.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#E8F2FC] border border-[#C6DCF4] text-brand-navy text-[11px] font-bold flex items-center gap-1 hover:brightness-95 transition"
                    >
                      <Receipt className="w-3 h-3" />
                      View Bill
                    </button>
                  )}
                  {onOpenSupplierProfile && p.supplierId && (
                    <button
                      onClick={() => onOpenSupplierProfile(p.supplierId)}
                      className="px-2.5 py-1 rounded-lg bg-[#FFF6E5] border border-[#F3DFB4] text-amber-800 text-[11px] font-bold flex items-center gap-1 hover:brightness-95 transition"
                    >
                      <Truck className="w-3 h-3" />
                      Supplier Profile
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
          {filteredPurchases.length === 0 && (
            <p className="text-xs text-slate-500 py-8 text-center">
              No purchases in this date range.
            </p>
          )}
        </div>
      )}

      {/* Dedicated Inventory Report View */}
      {isInventory && (
        <div className="space-y-3 print-area">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
              <p className="text-[10px] font-semibold text-slate-600">Products Moved</p>
              <p className="text-sm font-extrabold text-brand-navy tabular-nums">
                {invReport.summary.movedCount}{' '}
                <span className="text-[11px] font-semibold text-slate-500">
                  / {invReport.summary.totalProducts}
                </span>
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
              <p className="text-[10px] font-semibold text-slate-600">
                Stock In ({invReport.summary.inItemCount} items)
              </p>
              <p className="text-sm font-extrabold text-[#266A15] tabular-nums">
                {formatCurrency(invReport.summary.totalInValue)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#F5C6C6]">
              <p className="text-[10px] font-semibold text-slate-600">
                Stock Out ({invReport.summary.outItemCount} items)
              </p>
              <p className="text-sm font-extrabold text-rose-700 tabular-nums">
                {formatCurrency(invReport.summary.totalOutValue)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-semibold text-slate-600">Closing Stock Value</p>
              <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(invReport.summary.closingStockValue)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'moved', label: 'Moved Only' },
                { key: 'all', label: 'All Products' },
                { key: 'in', label: 'Stock In' },
                { key: 'out', label: 'Stock Out' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => setMoveFilter(opt.key)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                    moveFilter === opt.key
                      ? 'bg-brand-navy text-white border-brand-navy'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Search product..."
                className="w-full pl-8 pr-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredInvRows.map((row) => {
              const low = Number(row.stockQty || 0) <= Number(row.minStock ?? 5);
              const isExp = Boolean(expandedProdIds[row.id]);
              return (
                <div
                  key={row.id}
                  className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 space-y-2.5"
                >
                  <div className="flex items-start gap-3">
                    {row.imageUrl ? (
                      <img
                        src={row.imageUrl}
                        alt={row.name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-extrabold text-brand-navy truncate">
                          {row.name}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 border tabular-nums ${
                            low
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-emerald-50 text-[#266A15] border-emerald-200'
                          }`}
                        >
                          Stock: {formatQtyUnit(row.stockQty, row.unit)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {[row.brand, row.sku, row.unit ? `Unit: ${row.unit}` : '']
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-[#EAF6E6]/70 border border-[#CBE7C3] px-2.5 py-1.5">
                      <p className="text-[10px] font-semibold text-slate-600">Stock In</p>
                      <p className="font-extrabold text-[#266A15] tabular-nums">
                        {row.inQty > 0 ? `+${formatQtyUnit(row.inQty, row.unit)}` : '-'}
                      </p>
                      {row.inQty > 0 && (
                        <p className="text-[10px] text-slate-500 tabular-nums">
                          {formatCurrency(row.inValue)}
                        </p>
                      )}
                    </div>
                    <div className="rounded-lg bg-[#FDECEC]/70 border border-[#F5C6C6] px-2.5 py-1.5">
                      <p className="text-[10px] font-semibold text-slate-600">Stock Out</p>
                      <p className="font-extrabold text-rose-700 tabular-nums">
                        {row.outQty > 0 ? `-${formatQtyUnit(row.outQty, row.unit)}` : '-'}
                      </p>
                      {row.outQty > 0 && (
                        <p className="text-[10px] text-slate-500 tabular-nums">
                          {formatCurrency(row.outValue)}
                        </p>
                      )}
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                      <p className="text-[10px] font-semibold text-slate-600">Net Change</p>
                      <p
                        className={`font-extrabold tabular-nums ${
                          row.netChange >= 0 ? 'text-[#266A15]' : 'text-rose-700'
                        }`}
                      >
                        {row.netChange >= 0 ? '+' : ''}
                        {formatQtyUnit(row.netChange, row.unit)}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {row.logs.length} {row.logs.length === 1 ? 'entry' : 'entries'}
                      </p>
                    </div>
                  </div>

                  {row.logs.length > 0 ? (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProdIds((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                        }
                        className="text-[11px] font-bold text-brand-navy hover:underline flex items-center gap-1"
                      >
                        {isExp ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        {isExp ? 'Hide' : 'Show'} Day Breakdown ({row.logs.length})
                      </button>
                      {isExp && (
                        <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                          {row.logs.map((l, lIdx) => (
                            <div
                              key={lIdx}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="truncate text-slate-700">
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-extrabold mr-1.5 ${
                                    l.type === 'IN'
                                      ? 'bg-emerald-50 text-[#266A15]'
                                      : 'bg-rose-50 text-rose-700'
                                  }`}
                                >
                                  {l.type}
                                </span>
                                {formatDate(l.date)} • {l.ref} • {l.party}
                              </span>
                              <span
                                className={`font-bold tabular-nums shrink-0 ${
                                  l.type === 'IN' ? 'text-[#266A15]' : 'text-rose-700'
                                }`}
                              >
                                {l.type === 'IN' ? '+' : '-'}
                                {formatQtyUnit(l.qty, row.unit)} ({formatCurrency(l.amount)})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      No Stock In or Stock Out in this period.
                    </p>
                  )}
                </div>
              );
            })}
            {filteredInvRows.length === 0 && (
              <div className="bg-white rounded-xl border border-slate-200 py-8 text-center text-xs text-slate-500">
                No product movements match this filter. Try switching to{' '}
                <button
                  type="button"
                  onClick={() => setMoveFilter('all')}
                  className="text-brand-navy font-bold underline"
                >
                  All Products
                </button>{' '}
                or another date.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Other Report Types */}
      {!isSales && !isPurchase && !isInventory && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100 print-area">
          {buildRows().map((r) => {
            const Wrapper = r.onClick ? 'button' : 'div';
            return (
              <Wrapper
                key={r.id}
                onClick={r.onClick}
                className={`w-full text-left p-3.5 flex items-center justify-between gap-2 ${
                  r.onClick ? 'hover:bg-slate-50 transition cursor-pointer' : ''
                } ${r.highlight ? 'bg-slate-50/80' : ''}`}
              >
                <div className="min-w-0">
                  <p className={`text-xs sm:text-sm truncate ${r.highlight ? 'font-extrabold text-brand-navy' : 'font-bold text-slate-900'}`}>
                    {r.left}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{r.sub}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                      typeof r.profit === 'number'
                        ? r.profit >= 0
                          ? 'text-[#266A15]'
                          : 'text-rose-600'
                        : 'text-brand-navy'
                    }`}
                  >
                    {r.right}
                  </span>
                  {r.onClick && <ChevronRight className="w-4 h-4 text-slate-400 no-print" />}
                </div>
              </Wrapper>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
};
