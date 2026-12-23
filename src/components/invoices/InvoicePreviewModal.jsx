import React from 'react';
import { Printer, Share2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { BrandLogo } from '../common/BrandLogo';
import { printCurrentView } from '../../utils/exportUtils';

export const InvoicePreviewModal = ({ isOpen, onClose, sale }) => {
  const { businessProfile, customers, showToast } = useApp();
  if (!sale) return null;

  const customer = customers.find((c) => c.id === sale.customerId);

  const handleShare = async () => {
    const summary = `${businessProfile.storeName}\nInvoice: ${sale.invoiceNo}\nCustomer: ${sale.customerName}\nTotal: ${formatCurrency(sale.total)}\nPaid: ${formatCurrency(sale.paidAmount)}\nBalance: ${formatCurrency(sale.balance)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Invoice ${sale.invoiceNo}`, text: summary });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(summary);
    showToast('Invoice summary copied to clipboard for sharing');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Invoice • ${sale.invoiceNo}`} maxWidth="max-w-2xl">
      <div className="space-y-4">
        {/* Action Bar */}
        <div className="flex items-center justify-end gap-2 no-print">
          <button
            onClick={handleShare}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
          <button
            onClick={() => printCurrentView(`Invoice_${sale.invoiceNo}`)}
            className="px-4 py-2 rounded-xl bg-brand-navy hover:bg-brand-navy-dark text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Download / Print PDF
          </button>
        </div>

        {/* Printable Invoice Sheet */}
        <div className="border border-slate-200 rounded-2xl p-5 bg-white space-y-5 print-area">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              <BrandLogo size="md" />
              <div>
                <h2 className="text-lg font-extrabold text-brand-navy">{businessProfile.storeName}</h2>
                <p className="text-xs font-semibold text-brand-green">Prop: {businessProfile.proprietor}</p>
                <p className="text-[11px] text-slate-600 mt-0.5">{businessProfile.address}</p>
                <p className="text-[11px] text-slate-600">
                  {businessProfile.phone} • {businessProfile.email}
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <span className="inline-block px-3 py-1 rounded-lg bg-brand-navy text-white text-xs font-extrabold">
                INVOICE
              </span>
              <p className="text-sm font-extrabold text-slate-900 mt-1.5">{sale.invoiceNo}</p>
              <p className="text-xs text-slate-500">
                Date: {formatDate(sale.date)} ({sale.time})
              </p>
            </div>
          </div>

          {/* Bill To */}
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Bill To</p>
            <p className="text-sm font-bold text-slate-900 mt-0.5">{sale.customerName}</p>
            {customer && (
              <p className="text-xs text-slate-600">
                {customer.phone} • {customer.address}
              </p>
            )}
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="text-left p-2.5 rounded-l-lg font-bold">#</th>
                  <th className="text-left p-2.5 font-bold">Item Description</th>
                  <th className="text-right p-2.5 font-bold">Qty</th>
                  <th className="text-right p-2.5 font-bold">Rate</th>
                  <th className="text-right p-2.5 rounded-r-lg font-bold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sale.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5 text-slate-500">{idx + 1}</td>
                    <td className="p-2.5 font-semibold text-slate-900">{item.name}</td>
                    <td className="p-2.5 text-right tabular-nums">{item.qty}</td>
                    <td className="p-2.5 text-right tabular-nums">{formatCurrency(item.rate)}</td>
                    <td className="p-2.5 text-right font-bold tabular-nums">
                      {formatCurrency(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Breakdown */}
          <div className="flex justify-end">
            <div className="w-full sm:w-64 space-y-1.5 text-xs border-t border-slate-200 pt-3">
              <div className="flex justify-between text-slate-600">
                <span>Bill Total</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatCurrency(sale.total)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Advance Adjusted</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatCurrency(sale.advanceAdjusted)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Amount Paid</span>
                <span className="font-semibold text-brand-green tabular-nums">
                  {formatCurrency(sale.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold pt-2 border-t border-slate-200">
                <span>Balance Due</span>
                <span className={`tabular-nums ${sale.balance > 0 ? 'text-rose-600' : 'text-brand-green'}`}>
                  {formatCurrency(sale.balance)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-500">
            Authorized Dealers: {businessProfile.brands.join(' • ')}
          </div>
        </div>
      </div>
    </Modal>
  );
};
