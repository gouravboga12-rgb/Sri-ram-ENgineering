import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  Download,
  ShoppingCart,
  Package,
  TrendingUp,
  Hourglass,
  Coins,
  HandCoins,
  Users,
  Truck,
  Boxes,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Check,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../utils/api';
import {
  buildInventoryReportData,
  computeTradingProfit,
  formatCurrency,
  getTodayISO,
  isWithinDatePreset,
} from '../../utils/formatters';
import { downloadCSV, printCurrentView } from '../../utils/exportUtils';
import { ReportDetailPage } from './ReportDetailPage';

export const ReportsPage = ({
  onOpenSaleDetail,
  onOpenPurchaseDetail,
  onOpenCustomerProfile,
  onOpenSupplierProfile,
}) => {
  const {
    sales,
    purchases,
    expenses,
    items,
    stockMovements = [],
    customers,
    suppliers,
    payments,
    showToast,
  } = useApp();
  const [preset, setPreset] = useState('This Month');
  const [customRange, setCustomRange] = useState({ start: '2026-12-01', end: '2026-12-31' });
  const [activeReport, setActiveReport] = useState(null);

  const filteredSales = useMemo(
    () => sales.filter((s) => isWithinDatePreset(s.date, preset, customRange)),
    [sales, preset, customRange]
  );
  const filteredPurchases = useMemo(
    () => purchases.filter((p) => isWithinDatePreset(p.date, preset, customRange)),
    [purchases, preset, customRange]
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => isWithinDatePreset(e.date, preset, customRange)),
    [expenses, preset, customRange]
  );

  const totalPurchases = filteredPurchases.reduce((s, x) => s + Number(x.total || 0), 0);
  const {
    revenue: totalSales,
    soldGoodsCost,
    grossProfit,
    operatingExpenses: totalExp,
    netProfit,
    inventoryValue,
  } = computeTradingProfit(filteredSales, items, filteredExpenses);
  const pendingAmt = filteredSales.reduce((s, x) => s + Number(x.balance || 0), 0);

  const exportSalesCSV = () => {
    downloadCSV(
      `Sales_Report_${preset.replace(/\s+/g, '_')}`,
      ['Invoice No', 'Date', 'Customer', 'Total', 'Paid', 'Due', 'Status'],
      filteredSales.map((s) => [
        s.invoiceNo,
        s.date,
        s.customerName,
        s.total,
        Number(s.paidAmount || 0) + Number(s.advanceAdjusted || 0),
        s.balance,
        s.status,
      ])
    );
    showToast('Sales Report exported as Excel/CSV');
  };

  const exportPurchasesCSV = () => {
    downloadCSV(
      `Purchase_Report_${preset.replace(/\s+/g, '_')}`,
      ['Bill No', 'Date', 'Supplier', 'Total', 'Advance Adjusted', 'Paid', 'Balance', 'Status'],
      filteredPurchases.map((p) => [
        p.billNo,
        p.date,
        p.supplierName,
        p.total,
        p.advanceAdjusted,
        p.paidAmount,
        p.balance,
        p.status,
      ])
    );
    showToast('Purchase Report exported as Excel/CSV');
  };

  const exportPLCSV = () => {
    downloadCSV(
      `Profit_Loss_${preset.replace(/\s+/g, '_')}`,
      ['Metric', 'Amount (INR)'],
      [
        ['Total Sales Revenue', totalSales],
        ['Cost of Sold Goods', soldGoodsCost],
        ['Gross Profit', grossProfit],
        ['Operating Expenses (Petty Cash)', totalExp],
        ['Net Trading Profit / Loss', netProfit],
        ['Total Stock Purchased', totalPurchases],
        ['Unsold Inventory Value', inventoryValue],
      ]
    );
    showToast('Profit & Loss Report exported');
  };

  const getPresetBounds = () => {
    const today = getTodayISO();
    const ref = new Date(today + 'T00:00:00');
    if (preset === 'Today') return { start: today, end: today };
    if (preset === 'This Week') {
      const w = new Date(ref);
      w.setDate(ref.getDate() - 7);
      return { start: w.toISOString().split('T')[0], end: today };
    }
    if (preset === 'This Month') return { start: `${today.slice(0, 7)}-01`, end: today };
    if (preset === 'This Year') return { start: `${today.slice(0, 4)}-01-01`, end: today };
    if (preset === 'Custom' && customRange?.start && customRange?.end) {
      return { start: customRange.start, end: customRange.end };
    }
    return { start: '2000-01-01', end: '2099-12-31' };
  };

  const exportInventoryCSV = () => {
    const bounds = getPresetBounds();
    const inv = buildInventoryReportData({
      items,
      purchases,
      sales,
      stockMovements,
      startDate: bounds.start,
      endDate: bounds.end,
    });
    const moved = inv.rows.filter((r) => r.inQty > 0 || r.outQty > 0);
    const outRows = moved.length > 0 ? moved : inv.rows;
    downloadCSV(
      `Inventory_Report_${preset.replace(/\s+/g, '_')}`,
      ['Product', 'Brand', 'SKU', 'Unit', 'Stock In', 'In Value', 'Stock Out', 'Out Value', 'Net Change', 'Closing Stock', 'Movements'],
      outRows.map((r) => [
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
    showToast('Inventory Report exported as Excel/CSV');
  };

  const exportInventoryPDF = async () => {
    try {
      const bounds = getPresetBounds();
      const inv = buildInventoryReportData({
        items,
        purchases,
        sales,
        stockMovements,
        startDate: bounds.start,
        endDate: bounds.end,
      });
      const moved = inv.rows.filter((r) => r.inQty > 0 || r.outQty > 0);
      const res = await apiRequest('/export/inventory-pdf', {
        method: 'POST',
        body: JSON.stringify({
          periodLabel: preset === 'Custom' ? `${customRange.start} to ${customRange.end}` : preset,
          rows: moved.length > 0 ? moved : inv.rows,
          flatLogs: inv.flatLogs,
          summary: inv.summary,
        }),
      });
      const byteChars = atob(res.base64);
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i += 1) byteNumbers[i] = byteChars.charCodeAt(i);
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename || `Inventory_Report_${preset.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Inventory Report PDF downloaded');
    } catch (err) {
      showToast(err.message || 'Inventory PDF download failed', 'error');
    }
  };

  const reportCards = [
    {
      title: 'Inventory Report',
      desc: `${items.length} items • In, Out & stock`,
      icon: Boxes,
      bg: 'bg-[#E6F7F5] border-[#B2E3DC]',
      iconColor: 'text-teal-700',
      action: () => setActiveReport('Inventory Report'),
    },
    {
      title: 'Sales Report',
      desc: 'Sales summary, items & payments',
      icon: ShoppingCart,
      bg: 'bg-[#EAF6E6] border-[#CBE7C3]',
      iconColor: 'text-[#3B871A]',
      action: () => setActiveReport('Sales Report'),
    },
    {
      title: 'Purchase Report',
      desc: 'Purchase summary & payments',
      icon: Package,
      bg: 'bg-[#E8F2FC] border-[#C6DCF4]',
      iconColor: 'text-brand-navy',
      action: () => setActiveReport('Purchase Report'),
    },
    {
      title: 'Profit & Loss',
      desc: 'Income, cost & net profit',
      icon: Coins,
      bg: 'bg-[#F4EEFC] border-[#DFCEF5]',
      iconColor: 'text-purple-700',
      action: () => setActiveReport('Profit & Loss'),
    },
    {
      title: 'Advance Report',
      desc: 'Customer & supplier advances',
      icon: HandCoins,
      bg: 'bg-[#FFF5E8] border-[#F4DBBA]',
      iconColor: 'text-amber-700',
      action: () => setActiveReport('Advance Report'),
    },
    {
      title: 'Customer Report',
      desc: `${customers.length} customers & dues`,
      icon: Users,
      bg: 'bg-[#EAF6E6] border-[#CBE7C3]',
      iconColor: 'text-[#3B871A]',
      action: () => setActiveReport('Customer Report'),
    },
    {
      title: 'Supplier Report',
      desc: `${suppliers.length} suppliers & dues`,
      icon: Truck,
      bg: 'bg-[#E8F2FC] border-[#C6DCF4]',
      iconColor: 'text-brand-navy',
      action: () => setActiveReport('Supplier Report'),
    },
  ];

  const recentReports = [
    { name: 'Inventory Report', onPdf: exportInventoryPDF, onExcel: exportInventoryCSV },
    { name: 'Profit & Loss Report', onExcel: exportPLCSV },
    { name: 'Sales Report', onExcel: exportSalesCSV },
    { name: 'Purchase Report', onExcel: exportPurchasesCSV },
  ];

  if (activeReport) {
    return (
      <ReportDetailPage
        reportType={activeReport}
        preset={preset}
        customRange={customRange}
        sales={sales}
        purchases={purchases}
        expenses={expenses}
        items={items}
        stockMovements={stockMovements}
        customers={customers}
        suppliers={suppliers}
        payments={payments}
        onBack={() => setActiveReport(null)}
        onShowToast={showToast}
        onOpenSaleDetail={onOpenSaleDetail}
        onOpenPurchaseDetail={onOpenPurchaseDetail}
        onOpenCustomerProfile={onOpenCustomerProfile}
        onOpenSupplierProfile={onOpenSupplierProfile}
      />
    );
  }

  return (
    <div className="space-y-3">
      {/* Banner Matching Reference Screen */}
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow no-print">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6" />
          <div>
            <h1 className="text-lg font-extrabold leading-tight">Reports</h1>
            <p className="text-[11px] text-blue-100">View, analyse and download reports</p>
          </div>
        </div>
      </div>

      {/* Time Range Pills */}
      <div className="grid grid-cols-5 gap-1 no-print">
        {['Today', 'This Week', 'This Month', 'This Year', 'Custom'].map((p) => (
          <button
            key={p}
            onClick={() => setPreset(p)}
            className={`py-1.5 px-1 rounded-lg text-[10px] sm:text-[11px] font-bold border flex items-center justify-center gap-0.5 truncate ${
              preset === p
                ? 'bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white border-[#3B871A]'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {preset === p && <Check className="w-3 h-3 shrink-0" />}
            <span className="truncate">{p}</span>
          </button>
        ))}
      </div>

      {preset === 'Custom' && (
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center gap-2 no-print">
          <input
            type="date"
            value={customRange.start}
            onChange={(e) => setCustomRange((r) => ({ ...r, start: e.target.value }))}
            className="flex-1 px-2 py-1 rounded-lg border border-slate-200 text-xs"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={customRange.end}
            onChange={(e) => setCustomRange((r) => ({ ...r, end: e.target.value }))}
            className="flex-1 px-2 py-1 rounded-lg border border-slate-200 text-xs"
          />
        </div>
      )}

      {/* 4 KPI Cards in One Row */}
      <div className="grid grid-cols-4 gap-1.5">
        <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
          <ShoppingCart className="w-4 h-4 text-brand-navy mb-1" />
          <p className="text-[10px] font-semibold text-slate-600 truncate">Total Sales</p>
          <p className="text-xs sm:text-sm font-extrabold text-brand-navy tabular-nums truncate">
            {formatCurrency(totalSales)}
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#FFF6E5] border border-[#F3DFB4]">
          <Package className="w-4 h-4 text-amber-700 mb-1" />
          <p className="text-[10px] font-semibold text-slate-600 truncate">Purchases</p>
          <p className="text-xs sm:text-sm font-extrabold text-amber-900 tabular-nums truncate">
            {formatCurrency(totalPurchases)}
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
          <TrendingUp className="w-4 h-4 text-[#3B871A] mb-1" />
          <p className="text-[10px] font-semibold text-slate-600 truncate">Net Profit</p>
          <p className="text-xs sm:text-sm font-extrabold text-[#266A15] tabular-nums truncate">
            {formatCurrency(netProfit)}
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#F5C6C6]">
          <Hourglass className="w-4 h-4 text-rose-600 mb-1" />
          <p className="text-[10px] font-semibold text-slate-600 truncate">Pending Due</p>
          <p className="text-xs sm:text-sm font-extrabold text-rose-700 tabular-nums truncate">
            {formatCurrency(pendingAmt)}
          </p>
        </div>
      </div>

      {/* Available Reports (3-column grid matching reference) */}
      <div>
        <h2 className="text-sm font-extrabold text-brand-navy mb-2 flex items-center gap-1.5">
          <span className="w-1 h-4 rounded-full bg-[#4C9A2A]" />
          Available Reports
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {reportCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                onClick={card.action}
                className={`p-3 rounded-xl border ${card.bg} flex items-center justify-between text-left hover:brightness-95 transition`}
              >
                <div className="min-w-0">
                  <Icon className={`w-5 h-5 ${card.iconColor} mb-1.5`} />
                  <p className="text-xs font-extrabold text-brand-navy truncate">{card.title}</p>
                  <p className="text-[10px] text-slate-600 leading-tight mt-0.5 line-clamp-2">
                    {card.desc}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Reports */}
      <div className="no-print">
        <h2 className="text-sm font-extrabold text-brand-navy mb-2 flex items-center gap-1.5">
          <span className="w-1 h-4 rounded-full bg-[#4C9A2A]" />
          Recent Reports
        </h2>
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {recentReports.map((rep) => (
            <div key={rep.name} className="p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{rep.name}</p>
                  <p className="text-[10px] text-slate-500">Period: {preset}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => (rep.onPdf ? rep.onPdf() : printCurrentView(rep.name))}
                  className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-bold flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  PDF
                </button>
                <button
                  onClick={rep.onExcel}
                  className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-[#266A15] text-[11px] font-bold flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  Excel
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
