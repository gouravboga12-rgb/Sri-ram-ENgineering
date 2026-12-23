import React from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Modal } from '../common/Modal';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { printCurrentView } from '../../utils/exportUtils';

export const ReportPreviewModal = ({
  isOpen,
  onClose,
  reportType,
  preset,
  sales,
  purchases,
  expenses,
  customers,
  suppliers,
  payments,
  onExportExcel,
}) => {
  if (!isOpen || !reportType) return null;

  const renderRows = () => {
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

  const rows = renderRows();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={reportType}
      subtitle={`Period: ${preset} (${rows.length} records)`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        <div className="flex justify-end gap-2 no-print">
          <button
            onClick={() => printCurrentView(reportType.replace(/\s+/g, '_'))}
            className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            onClick={onExportExcel}
            className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-[#266A15] text-xs font-bold flex items-center gap-1"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl px-3 print-area">
          {rows.map((r) => (
            <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{r.left}</p>
                <p className="text-[11px] text-slate-500 truncate">{r.sub}</p>
              </div>
              <span className="text-xs font-extrabold text-brand-navy tabular-nums shrink-0">
                {r.right}
              </span>
            </div>
          ))}
          {rows.length === 0 && (
            <p className="text-xs text-slate-500 py-6 text-center">
              No records found for this period.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
};
