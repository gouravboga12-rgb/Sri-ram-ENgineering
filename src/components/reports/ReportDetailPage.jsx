import React from 'react';
import { ArrowLeft, Download, FileSpreadsheet } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { printCurrentView } from '../../utils/exportUtils';

export const ReportDetailPage = ({
  reportType,
  preset,
  sales,
  purchases,
  expenses,
  customers,
  suppliers,
  payments,
  onBack,
  onExportExcel,
}) => {
  const buildRows = () => {
    if (reportType === 'Sales Report') {
      return sales.map((s) => ({
        id: s.id,
        left: `${s.invoiceNo} • ${s.customerName}`,
        sub: `${formatDate(s.date)} • ${s.status}`,
        right: formatCurrency(s.total),
      }));
    }
    if (reportType === 'Purchase Report') {
      return purchases.map((p) => ({
        id: p.id,
        left: `${p.billNo} • ${p.supplierName}`,
        sub: `${formatDate(p.date)} • ${p.status}`,
        right: formatCurrency(p.total),
      }));
    }
    if (reportType === 'Profit & Loss') {
      const rev = sales.reduce((a, b) => a + Number(b.total || 0), 0);
      const cogs = purchases.reduce((a, b) => a + Number(b.total || 0), 0);
      const exp = expenses.reduce((a, b) => a + Number(b.amount || 0), 0);
      return [
        { id: 'r1', left: 'Total Sales Revenue', sub: `${sales.length} invoices`, right: formatCurrency(rev) },
        { id: 'r2', left: 'Total Purchases (COGS)', sub: `${purchases.length} bills`, right: `- ${formatCurrency(cogs)}` },
        { id: 'r3', left: 'Operating Expenses', sub: `${expenses.length} entries`, right: `- ${formatCurrency(exp)}` },
        { id: 'r4', left: 'Net Profit / Loss', sub: `Period: ${preset}`, right: formatCurrency(rev - cogs - exp) },
      ];
    }
    if (reportType === 'Advance Report') {
      return payments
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
        const due = sales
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
      const due = purchases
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

  const rows = buildRows();

  return (
    <div className="space-y-3">
      {/* Sub-page Header with Back Button */}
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
            <p className="text-[11px] text-blue-100">
              Period: {preset} • {rows.length} records
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => printCurrentView(reportType.replace(/\s+/g, '_'))}
            className="px-2.5 py-1.5 rounded-lg bg-white text-rose-700 text-xs font-bold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            onClick={onExportExcel}
            className="px-2.5 py-1.5 rounded-lg bg-[#66B933] text-white text-xs font-bold flex items-center gap-1"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>

      {/* Report Body */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100 print-area">
        {rows.map((r) => (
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
        {rows.length === 0 && (
          <p className="text-xs text-slate-500 py-8 text-center">
            No records found for this period.
          </p>
        )}
      </div>
    </div>
  );
};
