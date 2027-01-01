import React, { useState, useRef } from 'react';
import { Download, Printer, Share2, Edit3, Check, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, formatItemsBreakdown, formatQtyUnit, resolveItemUnit } from '../../utils/formatters';
import { BrandLogo } from '../common/BrandLogo';
import { exportElementToPdf, printCurrentView } from '../../utils/exportUtils';

export const InvoicePreviewModal = ({ isOpen, onClose, sale: saleProp }) => {
  const { businessProfile, customers, sales, items, saveSale, showToast } = useApp();
  const invoiceRef = useRef(null);

  const sale = sales.find((s) => s.id === saleProp?.id) || saleProp;
  const [isEditing, setIsEditing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [editNo, setEditNo] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editGst, setEditGst] = useState(0);
  const [editLines, setEditLines] = useState([]);

  if (!sale) return null;

  const customer = customers.find((c) => c.id === sale.customerId);
  const subtotal = (isEditing ? editLines : sale.items).reduce(
    (sum, i) => sum + Number(i.total || 0),
    0
  );
  const activeGstPercent = isEditing ? Number(editGst) || 0 : Number(sale.gstPercent) || 0;
  const gstAmount = Math.round(subtotal * (activeGstPercent / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmount) * 100) / 100;
  const balanceDue = Math.max(
    0,
    grandTotal - Number(sale.advanceAdjusted || 0) - Number(sale.paidAmount || 0)
  );

  const startEdit = () => {
    setEditNo(sale.invoiceNo);
    setEditDate(sale.date);
    setEditGst(Number(sale.gstPercent) || 0);
    setEditLines(sale.items.map((i) => ({ ...i })));
    setIsEditing(true);
  };

  const updateEditLine = (idx, patch) => {
    setEditLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, ...patch };
        next.total = (Number(next.qty) || 0) * (Number(next.rate) || 0);
        return next;
      })
    );
  };

  const handleSaveEdit = async () => {
    await saveSale({
      ...sale,
      invoiceNo: editNo.trim() || sale.invoiceNo,
      date: editDate || sale.date,
      items: editLines,
      gstPercent: Number(editGst) || 0,
    });
    setIsEditing(false);
  };

  const handleDownloadPdf = async () => {
    if (!invoiceRef.current || downloading) return;
    try {
      setDownloading(true);
      await exportElementToPdf({
        element: invoiceRef.current,
        filename: `Invoice_${sale.invoiceNo}.pdf`,
      });
      showToast(`Downloaded Invoice_${sale.invoiceNo}.pdf`);
    } catch (err) {
      showToast(err.message || 'PDF download failed', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    const summary = `${businessProfile.storeName}\nInvoice: ${sale.invoiceNo}\nCustomer: ${sale.customerName}\nTotal: ${formatCurrency(grandTotal)}\nPaid: ${formatCurrency(sale.paidAmount)}\nBalance: ${formatCurrency(balanceDue)}`;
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
        <div className="flex flex-wrap items-center justify-between gap-2 no-print">
          <div>
            {!isEditing ? (
              <button
                onClick={startEdit}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-brand-navy" />
                Edit Invoice / GST
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleSaveEdit}
                  className="px-3 py-1.5 rounded-xl bg-[#3B871A] text-white text-xs font-bold flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Changes
                </button>
                <button
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleShare}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
            <button
              onClick={() => printCurrentView(`Invoice_${sale.invoiceNo}`)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="px-3.5 py-1.5 rounded-xl bg-brand-navy hover:bg-brand-navy-dark text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Saving...' : 'Download PDF'}
            </button>
          </div>
        </div>

        {/* Inline Edit GST & Header Controls */}
        {isEditing && (
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5 no-print">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Invoice No
                </label>
                <input
                  type="text"
                  value={editNo}
                  onChange={(e) => setEditNo(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">Date</label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-700">GST Option:</span>
              <button
                type="button"
                onClick={() => setEditGst(0)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  Number(editGst) === 0
                    ? 'bg-brand-navy text-white border-brand-navy'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Remove GST (0%)
              </button>
              <button
                type="button"
                onClick={() => setEditGst(18)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  Number(editGst) === 18
                    ? 'bg-[#3B871A] text-white border-[#3B871A]'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Add 18% GST
              </button>
              <input
                type="number"
                min="0"
                max="100"
                value={editGst || ''}
                onChange={(e) => setEditGst(e.target.value === '' ? 0 : Number(e.target.value))}
                placeholder="Custom %"
                className="w-20 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs text-right"
              />
            </div>
          </div>
        )}

        {/* Printable / PDF Invoice Sheet */}
        <div
          ref={invoiceRef}
          className="border border-slate-200 rounded-2xl p-5 bg-white space-y-5 print-area"
        >
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              <BrandLogo className="h-12 w-auto" />
              <div>
                <h2 className="text-lg font-extrabold text-brand-navy">
                  {businessProfile.storeName}
                </h2>
                <p className="text-xs font-semibold text-brand-green">
                  Prop: {businessProfile.proprietor}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">{businessProfile.address}</p>
                <p className="text-[11px] text-slate-600">
                  {businessProfile.phone} • {businessProfile.email}
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <span className="inline-block px-3 py-1 rounded-lg bg-brand-navy text-white text-xs font-extrabold">
                {activeGstPercent > 0 ? 'TAX INVOICE' : 'INVOICE'}
              </span>
              <p className="text-sm font-extrabold text-slate-900 mt-1.5">
                {isEditing ? editNo : sale.invoiceNo}
              </p>
              <p className="text-xs text-slate-500">
                Date: {formatDate(isEditing ? editDate : sale.date)} ({sale.time})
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
          <div className="overflow-x-auto space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-brand-navy">
                Particulars / Items Breakdown
              </span>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#EAF6E6] border border-[#CBE7C3] text-[11px] font-bold text-[#266A15]">
                {formatItemsBreakdown(isEditing ? editLines : sale.items, items).summaryLabel}
              </span>
            </div>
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
                {(isEditing ? editLines : sale.items).map((item, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5 text-slate-500">{idx + 1}</td>
                    <td className="p-2.5 font-semibold text-slate-900">{item.name}</td>
                    <td className="p-2.5 text-right tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.qty === 0 || item.qty === '' ? '' : item.qty}
                          onChange={(e) =>
                            updateEditLine(idx, {
                              qty: e.target.value === '' ? 0 : Number(e.target.value),
                            })
                          }
                          className="w-14 px-1.5 py-1 rounded border border-slate-200 text-right"
                        />
                      ) : (
                        formatQtyUnit(item.qty, resolveItemUnit(item, items))
                      )}
                    </td>
                    <td className="p-2.5 text-right tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          min="0"
                          value={item.rate || ''}
                          onChange={(e) =>
                            updateEditLine(idx, {
                              rate: e.target.value === '' ? 0 : Number(e.target.value),
                            })
                          }
                          className="w-20 px-1.5 py-1 rounded border border-slate-200 text-right"
                        />
                      ) : (
                        formatCurrency(item.rate)
                      )}
                    </td>
                    <td className="p-2.5 text-right font-bold tabular-nums">
                      {formatCurrency(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 font-extrabold text-brand-navy border-t-2 border-slate-200">
                  <td colSpan={2} className="p-2.5">
                    Total ({(isEditing ? editLines : sale.items).length}{' '}
                    {(isEditing ? editLines : sale.items).length === 1 ? 'item' : 'items'})
                  </td>
                  <td className="p-2.5 text-right tabular-nums">
                    {formatItemsBreakdown(isEditing ? editLines : sale.items).totalQty}
                  </td>
                  <td className="p-2.5" />
                  <td className="p-2.5 text-right tabular-nums">
                    {formatCurrency(subtotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Totals Breakdown */}
          <div className="flex justify-end">
            <div className="w-full sm:w-64 space-y-1.5 text-xs border-t border-slate-200 pt-3">
              {activeGstPercent > 0 && (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST ({activeGstPercent / 2}%)</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {formatCurrency(gstAmount / 2)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST ({activeGstPercent / 2}%)</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {formatCurrency(gstAmount / 2)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Bill Total</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatCurrency(grandTotal)}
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
                <span
                  className={`tabular-nums ${
                    balanceDue > 0 ? 'text-rose-600' : 'text-brand-green'
                  }`}
                >
                  {formatCurrency(balanceDue)}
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
