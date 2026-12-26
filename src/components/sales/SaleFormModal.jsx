import React, { useState, useEffect } from 'react';
import { Plus, Trash2, UserPlus } from 'lucide-react';
import { Modal } from '../common/Modal';
import { QuickPartyModal, QuickProductModal } from '../common/QuickAddModals';
import { useApp } from '../../context/AppContext';
import { formatCurrency, getTodayISO } from '../../utils/formatters';

export const SaleFormModal = ({
  isOpen,
  onClose,
  editingSale = null,
  openInvoiceOnSave = false,
  onInvoiceGenerated,
}) => {
  const { customers, items, saveSale } = useApp();
  const [customerId, setCustomerId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [lines, setLines] = useState([{ itemId: '', name: '', qty: 1, rate: 0, total: 0 }]);
  const [advanceAdjusted, setAdvanceAdjusted] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('Cash');

  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [quickProdIdx, setQuickProdIdx] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingSale) {
      setCustomerId(editingSale.customerId);
      setDate(editingSale.date);
      setLines(editingSale.items || []);
      setAdvanceAdjusted(editingSale.advanceAdjusted || 0);
      setPaidAmount(editingSale.paidAmount || 0);
      setPaymentMode(editingSale.paymentMode || 'Cash');
    } else {
      const firstCust = customers[0];
      const firstItem = items[0];
      setCustomerId(firstCust?.id || '');
      setDate(getTodayISO());
      setLines(
        firstItem
          ? [
              {
                itemId: firstItem.id,
                name: firstItem.name,
                qty: 1,
                rate: firstItem.saleRate,
                total: firstItem.saleRate,
              },
            ]
          : [{ itemId: '', name: '', qty: 1, rate: 0, total: 0 }]
      );
      setAdvanceAdjusted(0);
      setPaidAmount(0);
      setPaymentMode('Cash');
    }
  }, [isOpen, editingSale]);

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const grandTotal = lines.reduce((sum, l) => sum + Number(l.total || 0), 0);
  const balance = Math.max(0, grandTotal - Number(advanceAdjusted || 0) - Number(paidAmount || 0));

  const updateLine = (idx, patch) => {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, ...patch };
        next.total = (Number(next.qty) || 0) * (Number(next.rate) || 0);
        return next;
      })
    );
  };

  const handleSelectItem = (idx, val) => {
    if (val === '__ADD_NEW__') {
      setQuickProdIdx(idx);
      return;
    }
    const found = items.find((it) => it.id === val);
    if (!found) return;
    updateLine(idx, { itemId: found.id, name: found.name, rate: found.saleRate });
  };

  const handleCustomerChange = (val) => {
    if (val === '__ADD_NEW__') {
      setQuickCustOpen(true);
      return;
    }
    setCustomerId(val);
    setAdvanceAdjusted(0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerId || lines.length === 0) return;
    const saved = await saveSale({
      ...(editingSale || {}),
      customerId,
      customerName: selectedCustomer?.name || 'Walk-in Customer',
      date,
      items: lines.filter((l) => l.name && l.qty > 0),
      advanceAdjusted: Number(advanceAdjusted) || 0,
      paidAmount: Number(paidAmount) || 0,
      paymentMode,
    });
    onClose();
    if (openInvoiceOnSave && saved && onInvoiceGenerated) {
      onInvoiceGenerated(saved);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={editingSale ? `Edit Sale (${editingSale.invoiceNo})` : 'Add New Sale'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer</label>
              <div className="flex gap-1.5">
                <select
                  value={customerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  required
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}{' '}
                      {c.advanceBalance > 0 ? `(Adv: ${formatCurrency(c.advanceBalance)})` : ''}
                    </option>
                  ))}
                  <option value="__ADD_NEW__">+ Add New Customer...</option>
                </select>
                <button
                  type="button"
                  onClick={() => setQuickCustOpen(true)}
                  className="px-2.5 rounded-xl bg-blue-50 border border-blue-200 text-brand-navy hover:bg-blue-100 shrink-0"
                  title="Add New Customer"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sale Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">Items (Admin sets price)</label>
              <button
                type="button"
                onClick={() =>
                  setLines((p) => [...p, { itemId: '', name: '', qty: 1, rate: 0, total: 0 }])
                }
                className="text-xs font-bold text-brand-navy hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Line
              </button>
            </div>

            {lines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200/70"
              >
                <div className="col-span-12 sm:col-span-5">
                  <select
                    value={line.itemId}
                    onChange={(e) => handleSelectItem(idx, e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                    required
                  >
                    <option value="">Select item...</option>
                    {items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name} (Stock: {it.stockQty})
                      </option>
                    ))}
                    <option value="__ADD_NEW__">+ Add New Product...</option>
                  </select>
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="1"
                    value={line.qty}
                    onChange={(e) => updateLine(idx, { qty: Number(e.target.value) })}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-right tabular-nums"
                    required
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="0"
                    value={line.rate}
                    onChange={(e) => updateLine(idx, { rate: Number(e.target.value) })}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-right tabular-nums"
                    required
                  />
                </div>
                <div className="col-span-3 sm:col-span-2 text-right text-xs font-bold text-slate-800 tabular-nums">
                  {formatCurrency(line.total)}
                </div>
                <div className="col-span-1 text-right">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setLines((p) => p.filter((_, i) => i !== idx))}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-sm font-bold text-slate-900">
              <span>Grand Total</span>
              <span className="tabular-nums">{formatCurrency(grandTotal)}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Adjust Advance (Avail: {formatCurrency(selectedCustomer?.advanceBalance || 0)})
                </label>
                <input
                  type="number"
                  min="0"
                  max={Math.min(grandTotal, selectedCustomer?.advanceBalance || 0)}
                  value={advanceAdjusted}
                  onChange={(e) => setAdvanceAdjusted(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Amount Paid Now (₹)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="0"
                    max={grandTotal}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPaidAmount(Math.max(0, grandTotal - Number(advanceAdjusted || 0)))
                    }
                    className="px-2.5 py-1 rounded-xl bg-emerald-100 text-brand-green-dark text-[11px] font-bold shrink-0"
                  >
                    Full
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option>Cash</option>
                  <option>UPI / PhonePe</option>
                  <option>Bank Transfer</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-bold pt-1 border-t border-slate-200">
              <span className="text-slate-600">Remaining Balance</span>
              <span className={`tabular-nums ${balance > 0 ? 'text-rose-600' : 'text-brand-green'}`}>
                {formatCurrency(balance)}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-brand-navy hover:bg-brand-navy-dark text-white text-xs font-bold"
            >
              {editingSale ? 'Update Sale' : openInvoiceOnSave ? 'Save & Generate Invoice' : 'Save Sale'}
            </button>
          </div>
        </form>
      </Modal>

      <QuickPartyModal
        isOpen={quickCustOpen}
        onClose={() => setQuickCustOpen(false)}
        kind="Customer"
        onCreated={(created) => {
          if (created?.id) {
            setCustomerId(created.id);
            setAdvanceAdjusted(0);
          }
        }}
      />

      <QuickProductModal
        isOpen={quickProdIdx !== null}
        onClose={() => setQuickProdIdx(null)}
        onCreated={(created) => {
          if (created?.id && quickProdIdx !== null) {
            updateLine(quickProdIdx, {
              itemId: created.id,
              name: created.name,
              rate: created.saleRate || 0,
            });
          }
        }}
      />
    </>
  );
};
