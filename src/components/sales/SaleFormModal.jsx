import React, { useState, useEffect } from 'react';
import { Plus, Trash2, UserPlus, Check, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, getTodayISO, resolveItemUnit } from '../../utils/formatters';

export const SaleFormModal = ({
  isOpen,
  onClose,
  editingSale = null,
  openInvoiceOnSave = false,
  onInvoiceGenerated,
}) => {
  const { customers, items, sales, payments, saveSale, saveCustomer, saveItem } = useApp();
  const [customerId, setCustomerId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [lines, setLines] = useState([{ itemId: '', name: '', unit: '', qty: 1, rate: 0, total: 0 }]);
  const [advanceAdjusted, setAdvanceAdjusted] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [gstPercent, setGstPercent] = useState(0);

  // Inline Customer & Product creation (no stacked popups)
  const [showInlineCust, setShowInlineCust] = useState(false);
  const [inlineCust, setInlineCust] = useState({ name: '', phone: '', address: '', advance: 0 });
  const [savingCust, setSavingCust] = useState(false);

  const [inlineProdIdx, setInlineProdIdx] = useState(null);
  const [inlineProd, setInlineProd] = useState({
    name: '',
    brand: 'NESA',
    sku: '',
    unit: 'pcs',
    purchaseRate: '',
    saleRate: '',
  });
  const [savingProd, setSavingProd] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setShowInlineCust(false);
    setInlineProdIdx(null);
    if (editingSale) {
      const linkedSurplus = payments
        .filter((p) => p.refBillId === editingSale.id && p.partyType === 'Customer' && p.type === 'Advance')
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      setCustomerId(editingSale.customerId);
      setDate(editingSale.date);
      setLines(editingSale.items || []);
      setAdvanceAdjusted(editingSale.advanceAdjusted || 0);
      setPaidAmount((Number(editingSale.paidAmount) || 0) + linkedSurplus);
      setPaymentMode(editingSale.paymentMode || 'Cash');
      setGstPercent(editingSale.gstPercent || 0);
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
                unit: firstItem.unit || '',
                qty: 1,
                rate: firstItem.saleRate,
                total: firstItem.saleRate,
              },
            ]
          : [{ itemId: '', name: '', unit: '', qty: 1, rate: 0, total: 0 }]
      );
      setAdvanceAdjusted(0);
      setPaidAmount(0);
      setPaymentMode('Cash');
      setGstPercent(0);
    }
  }, [isOpen, editingSale]);

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const restoredAdvForEdit =
    editingSale && editingSale.customerId === customerId
      ? Number(editingSale.advanceAdjusted || 0)
      : 0;
  const availAdvance = Number(selectedCustomer?.advanceBalance || 0) + restoredAdvForEdit;
  const oldPendingDue = sales
    .filter((s) => s.customerId === customerId && s.id !== editingSale?.id && s.balance > 0)
    .reduce((sum, s) => sum + Number(s.balance || 0), 0);

  const subtotal = lines.reduce((sum, l) => sum + Number(l.total || 0), 0);
  const gstAmount = Math.round(subtotal * ((Number(gstPercent) || 0) / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmount) * 100) / 100;
  const effectiveAdv = availAdvance > 0 ? Math.min(Number(advanceAdjusted) || 0, availAdvance, grandTotal) : 0;
  const dueAfterAdv = Math.max(0, grandTotal - effectiveAdv);
  const numPaidNow = Number(paidAmount) || 0;
  const surplusAdvance = Math.round(Math.max(0, numPaidNow - dueAfterAdv) * 100) / 100;
  const balance = Math.round(Math.max(0, dueAfterAdv - numPaidNow) * 100) / 100;
  const remainingCustAdv = Math.round(Math.max(0, availAdvance - effectiveAdv + surplusAdvance) * 100) / 100;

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
      setInlineProdIdx(idx);
      return;
    }
    const found = items.find((it) => it.id === val);
    if (!found) return;
    updateLine(idx, {
      itemId: found.id,
      name: found.name,
      unit: found.unit || '',
      rate: found.saleRate,
    });
  };

  const handleCustomerChange = (val) => {
    if (val === '__ADD_NEW__') {
      setShowInlineCust(true);
      return;
    }
    setShowInlineCust(false);
    setCustomerId(val);
    setAdvanceAdjusted(0);
  };

  const handleSaveInlineCustomer = async () => {
    if (!inlineCust.name.trim() || !inlineCust.phone.trim()) return;
    try {
      setSavingCust(true);
      const saved = await saveCustomer({
        ...inlineCust,
        advanceBalance: Number(inlineCust.advance) || 0,
      });
      if (saved?.id) {
        setCustomerId(saved.id);
        setAdvanceAdjusted(0);
      }
      setInlineCust({ name: '', phone: '', address: '', advance: 0 });
      setShowInlineCust(false);
    } finally {
      setSavingCust(false);
    }
  };

  const handleSaveInlineProduct = async () => {
    if (!inlineProd.name.trim() || inlineProdIdx === null) return;
    try {
      setSavingProd(true);
      const saved = await saveItem({
        ...inlineProd,
        purchaseRate: Number(inlineProd.purchaseRate) || 0,
        saleRate: Number(inlineProd.saleRate) || 0,
        stockQty: 0,
        minStock: 5,
        imageUrl: '',
      });
      if (saved?.id) {
        updateLine(inlineProdIdx, {
          itemId: saved.id,
          name: saved.name,
          unit: saved.unit || '',
          rate: saved.saleRate || 0,
        });
      }
      setInlineProd({ name: '', brand: 'NESA', sku: '', unit: 'pcs', purchaseRate: '', saleRate: '' });
      setInlineProdIdx(null);
    } finally {
      setSavingProd(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validLines = lines.filter((l) => l.name && l.qty > 0);
    if (!customerId || validLines.length === 0) return;
    const summaryLine =
      surplusAdvance > 0
        ? `Surplus Adv Credit: +${formatCurrency(surplusAdvance)}\nNet Customer Advance: ${formatCurrency(remainingCustAdv)}`
        : `Remaining Balance: ${formatCurrency(balance)}`;
    if (
      !window.confirm(
        `${editingSale ? `Update Sale (${editingSale.invoiceNo})` : 'Confirm Save Sale'}?\n\nCustomer: ${selectedCustomer?.name || 'Walk-in Customer'}\nDate: ${formatDate(date)} • Items: ${validLines.length}\nGrand Total: ${formatCurrency(grandTotal)}${effectiveAdv > 0 ? `\nAdvance Applied: ${formatCurrency(effectiveAdv)}` : ''}\nPaid Now: ${formatCurrency(paidAmount)} (${paymentMode})\n${summaryLine}`
      )
    ) {
      return;
    }
    const saved = await saveSale({
      ...(editingSale || {}),
      customerId,
      customerName: selectedCustomer?.name || 'Walk-in Customer',
      date,
      items: validLines,
      advanceAdjusted: effectiveAdv,
      paidAmount: Number(paidAmount) || 0,
      paymentMode,
      gstPercent: Number(gstPercent) || 0,
    });
    onClose();
    if (openInvoiceOnSave && saved && onInvoiceGenerated) {
      onInvoiceGenerated(saved);
    }
  };

  return (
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
                required={!showInlineCust}
              >
                {customers.length === 0 && <option value="">Select or add customer...</option>}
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
                onClick={() => setShowInlineCust((v) => !v)}
                className={`px-2.5 rounded-xl border shrink-0 transition ${
                  showInlineCust
                    ? 'bg-brand-navy text-white border-brand-navy'
                    : 'bg-blue-50 border-blue-200 text-brand-navy hover:bg-blue-100'
                }`}
                title="Add New Customer Inline"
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

        {/* Inline Add Customer Card (No Stacked Pop-up) */}
        {showInlineCust && (
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-brand-navy">New Customer Details</span>
              <button
                type="button"
                onClick={() => setShowInlineCust(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={inlineCust.name}
                onChange={(e) => setInlineCust((f) => ({ ...f, name: e.target.value }))}
                placeholder="Customer Name *"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={inlineCust.phone}
                onChange={(e) => setInlineCust((f) => ({ ...f, phone: e.target.value }))}
                placeholder="Phone Number *"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={inlineCust.address}
                onChange={(e) => setInlineCust((f) => ({ ...f, address: e.target.value }))}
                placeholder="Address (Optional)"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="number"
                min="0"
                value={inlineCust.advance}
                onChange={(e) => setInlineCust((f) => ({ ...f, advance: e.target.value }))}
                placeholder="Opening Advance (₹)"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowInlineCust(false)}
                className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingCust || !inlineCust.name.trim() || !inlineCust.phone.trim()}
                onClick={handleSaveInlineCustomer}
                className="px-3.5 py-1 rounded-lg bg-brand-navy text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                {savingCust ? 'Saving...' : 'Save & Select'}
              </button>
            </div>
          </div>
        )}

        {/* Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700">Items (Admin sets price)</label>
            <button
              type="button"
              onClick={() =>
                setLines((p) => [...p, { itemId: '', name: '', unit: '', qty: 1, rate: 0, total: 0 }])
              }
              className="text-xs font-bold text-brand-navy hover:underline flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Line
            </button>
          </div>

          {lines.map((line, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 gap-2 items-end bg-slate-50 p-2.5 rounded-xl border border-slate-200/70"
            >
              <div className="col-span-12 sm:col-span-5">
                <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">Item</span>
                <select
                  value={line.itemId}
                  onChange={(e) => handleSelectItem(idx, e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  required
                >
                  <option value="">Select item...</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} (Stock: {it.stockQty}{it.unit ? ` ${it.unit}` : ''})
                    </option>
                  ))}
                  <option value="__ADD_NEW__">+ Add New Product...</option>
                </select>
              </div>
              <div className="col-span-4 sm:col-span-2">
                <span className="block text-[10px] font-semibold text-slate-500 mb-0.5 truncate">
                  Qty{resolveItemUnit(line, items) ? ` (${resolveItemUnit(line, items)})` : ''}
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={line.qty === 0 || line.qty === '' ? '' : line.qty}
                  onChange={(e) =>
                    updateLine(idx, { qty: e.target.value === '' ? 0 : Number(e.target.value) })
                  }
                  placeholder="1"
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-right tabular-nums bg-white"
                  required
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">Rate (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={line.rate || ''}
                  onChange={(e) =>
                    updateLine(idx, { rate: e.target.value === '' ? 0 : Number(e.target.value) })
                  }
                  placeholder="0"
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-right tabular-nums bg-white"
                  required
                />
              </div>
              <div className="col-span-3 sm:col-span-2 text-right pb-1.5 text-xs font-bold text-slate-800 tabular-nums">
                {formatCurrency(line.total)}
              </div>
              <div className="col-span-1 text-right pb-1">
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

          {/* Inline Add Product Card */}
          {inlineProdIdx !== null && (
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#266A15]">New Product Details</span>
                <button
                  type="button"
                  onClick={() => setInlineProdIdx(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Product Name *</label>
                  <input
                    type="text"
                    value={inlineProd.name}
                    onChange={(e) => setInlineProd((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. 2HP Submersible Pump"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Brand</label>
                  <input
                    type="text"
                    value={inlineProd.brand}
                    onChange={(e) => setInlineProd((f) => ({ ...f, brand: e.target.value }))}
                    placeholder="NESA"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Unit</label>
                  <input
                    type="text"
                    value={inlineProd.unit}
                    onChange={(e) => setInlineProd((f) => ({ ...f, unit: e.target.value }))}
                    placeholder="pcs, meters, kg..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">SKU / Code</label>
                  <input
                    type="text"
                    value={inlineProd.sku}
                    onChange={(e) => setInlineProd((f) => ({ ...f, sku: e.target.value }))}
                    placeholder="Optional"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Purchase ₹</label>
                  <input
                    type="number"
                    min="0"
                    value={inlineProd.purchaseRate}
                    onChange={(e) => setInlineProd((f) => ({ ...f, purchaseRate: e.target.value }))}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Sale ₹</label>
                  <input
                    type="number"
                    min="0"
                    value={inlineProd.saleRate}
                    onChange={(e) => setInlineProd((f) => ({ ...f, saleRate: e.target.value }))}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInlineProdIdx(null)}
                  className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingProd || !inlineProd.name.trim()}
                  onClick={handleSaveInlineProduct}
                  className="px-3.5 py-1 rounded-lg bg-[#3B871A] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  {savingProd ? 'Saving...' : 'Save & Select'}
                </button>
              </div>
            </div>
          )}
        </div>

          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700">GST:</span>
                <button
                  type="button"
                  onClick={() => setGstPercent(0)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    Number(gstPercent) === 0
                      ? 'bg-brand-navy text-white border-brand-navy'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  No GST
                </button>
                <button
                  type="button"
                  onClick={() => setGstPercent(18)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    Number(gstPercent) === 18
                      ? 'bg-[#3B871A] text-white border-[#3B871A]'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  18% GST
                </button>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={gstPercent || ''}
                  onChange={(e) => setGstPercent(e.target.value === '' ? 0 : Number(e.target.value))}
                  placeholder="%"
                  className="w-14 px-2 py-1 rounded-lg border border-slate-200 text-xs text-right bg-white"
                />
              </div>
              <div className="text-right">
                {gstAmount > 0 && (
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Sub: {formatCurrency(subtotal)} + GST: {formatCurrency(gstAmount)}
                  </p>
                )}
                <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                  Total: {formatCurrency(grandTotal)}
                </p>
              </div>
            </div>

          {availAdvance > 0 && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-extrabold text-[#266A15]">
                  Available Advance Balance: {formatCurrency(availAdvance)}
                </p>
                <p className="text-[11px] text-slate-600">
                  Use available balance for this bill?
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdvanceAdjusted(Math.min(availAdvance, grandTotal))}
                  className="px-2.5 py-1 rounded-lg bg-[#3B871A] text-white text-[11px] font-bold"
                >
                  Apply ({formatCurrency(Math.min(availAdvance, grandTotal))})
                </button>
                <button
                  type="button"
                  onClick={() => setAdvanceAdjusted(0)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold"
                >
                  Skip (₹0)
                </button>
              </div>
            </div>
          )}

          <div className={`grid grid-cols-1 ${availAdvance > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
            {availAdvance > 0 && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Advance Applied (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  max={Math.min(grandTotal, availAdvance)}
                  value={advanceAdjusted || ''}
                  onChange={(e) =>
                    setAdvanceAdjusted(
                      e.target.value === ''
                        ? 0
                        : Math.min(Number(e.target.value), availAdvance, grandTotal)
                    )
                  }
                  placeholder="0"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Amount Paid Now (₹)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={paidAmount || ''}
                  onChange={(e) =>
                    setPaidAmount(e.target.value === '' ? 0 : Number(e.target.value))
                  }
                  placeholder="0"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setPaidAmount(Math.max(0, grandTotal - effectiveAdv))}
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

          <div className="space-y-1 pt-1.5 border-t border-slate-200 text-xs">
            {oldPendingDue > 0 && (
              <div className="flex items-center justify-between text-slate-500">
                <span>Previous Unpaid Bills Due</span>
                <span className="font-bold text-rose-600 tabular-nums">{formatCurrency(oldPendingDue)}</span>
              </div>
            )}
            {effectiveAdv > 0 && (
              <div className="flex items-center justify-between text-[#266A15]">
                <span>Deducted from Existing Advance</span>
                <span className="font-bold tabular-nums">- {formatCurrency(effectiveAdv)}</span>
              </div>
            )}
            {surplusAdvance > 0 && (
              <div className="flex items-center justify-between text-[#266A15] font-extrabold bg-emerald-100/70 px-2 py-1 rounded-lg">
                <span>Surplus Advance Credit (Added to Customer Advance)</span>
                <span className="tabular-nums">+ {formatCurrency(surplusAdvance)} Adv</span>
              </div>
            )}
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-600">
                {surplusAdvance > 0 ? 'Net Advance Credit After Bill' : 'Remaining Balance'}
              </span>
              <span
                className={`tabular-nums ${
                  surplusAdvance > 0
                    ? 'text-[#266A15]'
                    : balance > 0
                    ? 'text-rose-600'
                    : 'text-brand-green'
                }`}
              >
                {surplusAdvance > 0
                  ? `${formatCurrency(remainingCustAdv)} Advance`
                  : formatCurrency(balance)}
              </span>
            </div>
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
            disabled={!customerId}
            className="px-5 py-2 rounded-xl bg-brand-navy hover:bg-brand-navy-dark text-white text-xs font-bold disabled:opacity-50"
          >
            {editingSale ? 'Update Sale' : openInvoiceOnSave ? 'Save & Generate Invoice' : 'Save Sale'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
