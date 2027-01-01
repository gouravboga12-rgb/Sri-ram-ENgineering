import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2, UserPlus, Check, X, CheckSquare, Square } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, getTodayISO, resolveItemUnit } from '../../utils/formatters';

export const PurchaseFormModal = ({ isOpen, onClose, editingPurchase = null }) => {
  const { suppliers, items, payments, savePurchase, saveSupplier, saveItem } = useApp();
  const [supplierId, setSupplierId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [lines, setLines] = useState([{ itemId: '', name: '', unit: '', qty: 1, rate: 0, total: 0 }]);
  const [advanceAdjusted, setAdvanceAdjusted] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [showAllProducts, setShowAllProducts] = useState(false);

  // Inline Supplier & Product creation (no stacked popups)
  const [showInlineSup, setShowInlineSup] = useState(false);
  const [inlineSup, setInlineSup] = useState({
    name: '',
    phone: '',
    address: '',
    advance: 0,
    productIds: [],
  });
  const [savingSup, setSavingSup] = useState(false);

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

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);
  const mappedIds = selectedSupplier?.productIds || [];

  const availableItems = useMemo(() => {
    if (showAllProducts || mappedIds.length === 0) return items;
    return items.filter((it) => mappedIds.includes(it.id));
  }, [items, mappedIds, showAllProducts]);

  useEffect(() => {
    if (!isOpen) return;
    setShowInlineSup(false);
    setInlineProdIdx(null);
    setShowAllProducts(false);
    if (editingPurchase) {
      const linkedSurplus = payments
        .filter((p) => p.refBillId === editingPurchase.id && p.partyType === 'Supplier' && p.type === 'Advance')
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      setSupplierId(editingPurchase.supplierId);
      setDate(editingPurchase.date);
      setLines(editingPurchase.items || []);
      setAdvanceAdjusted(editingPurchase.advanceAdjusted || 0);
      setPaidAmount((Number(editingPurchase.paidAmount) || 0) + linkedSurplus);
    } else {
      const firstSup = suppliers[0];
      const supMapped = firstSup?.productIds || [];
      const supItems =
        supMapped.length > 0 ? items.filter((i) => supMapped.includes(i.id)) : items;
      const firstItem = supItems[0] || items[0];
      setSupplierId(firstSup?.id || '');
      setDate(getTodayISO());
      setLines(
        firstItem
          ? [
              {
                itemId: firstItem.id,
                name: firstItem.name,
                unit: firstItem.unit || '',
                qty: 1,
                rate: firstItem.purchaseRate,
                total: firstItem.purchaseRate,
              },
            ]
          : [{ itemId: '', name: '', unit: '', qty: 1, rate: 0, total: 0 }]
      );
      setAdvanceAdjusted(0);
      setPaidAmount(0);
    }
  }, [isOpen, editingPurchase]);

  const restoredAdvForEdit =
    editingPurchase && editingPurchase.supplierId === supplierId
      ? Number(editingPurchase.advanceAdjusted || 0)
      : 0;
  const availAdvance = Number(selectedSupplier?.advancePaid || 0) + restoredAdvForEdit;
  const grandTotal = Math.round(lines.reduce((sum, l) => sum + Number(l.total || 0), 0) * 100) / 100;
  const effectiveAdv =
    availAdvance > 0 ? Math.min(Number(advanceAdjusted) || 0, availAdvance, grandTotal) : 0;
  const dueAfterAdv = Math.max(0, grandTotal - effectiveAdv);
  const numPaidNow = Number(paidAmount) || 0;
  const surplusAdvance = Math.round(Math.max(0, numPaidNow - dueAfterAdv) * 100) / 100;
  const balance = Math.round(Math.max(0, dueAfterAdv - numPaidNow) * 100) / 100;
  const remainingSupAdv = Math.round(Math.max(0, availAdvance - effectiveAdv + surplusAdvance) * 100) / 100;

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
      rate: found.purchaseRate,
    });
  };

  const handleSupplierChange = (val) => {
    if (val === '__ADD_NEW__') {
      setShowInlineSup(true);
      return;
    }
    setShowInlineSup(false);
    setSupplierId(val);
    setAdvanceAdjusted(0);
    setShowAllProducts(false);
  };

  const toggleInlineSupProduct = (prodId) => {
    setInlineSup((f) => ({
      ...f,
      productIds: f.productIds.includes(prodId)
        ? f.productIds.filter((id) => id !== prodId)
        : [...f.productIds, prodId],
    }));
  };

  const handleSaveInlineSupplier = async () => {
    if (!inlineSup.name.trim() || !inlineSup.phone.trim()) return;
    try {
      setSavingSup(true);
      const saved = await saveSupplier({
        ...inlineSup,
        advancePaid: Number(inlineSup.advance) || 0,
        productIds: inlineSup.productIds || [],
      });
      if (saved?.id) {
        setSupplierId(saved.id);
        setAdvanceAdjusted(0);
      }
      setInlineSup({ name: '', phone: '', address: '', advance: 0, productIds: [] });
      setShowInlineSup(false);
    } finally {
      setSavingSup(false);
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
          rate: saved.purchaseRate || 0,
        });
        if (selectedSupplier && (selectedSupplier.productIds || []).length > 0 && !selectedSupplier.productIds.includes(saved.id)) {
          await saveSupplier({
            ...selectedSupplier,
            productIds: [...(selectedSupplier.productIds || []), saved.id],
          });
        }
      }
      setInlineProd({
        name: '',
        brand: 'NESA',
        sku: '',
        unit: 'pcs',
        purchaseRate: '',
        saleRate: '',
      });
      setInlineProdIdx(null);
    } finally {
      setSavingProd(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validLines = lines.filter((l) => l.name && l.qty > 0);
    if (!supplierId || validLines.length === 0) return;
    const summaryLine =
      surplusAdvance > 0
        ? `Surplus Adv Credit: +${formatCurrency(surplusAdvance)}\nNet Supplier Advance: ${formatCurrency(remainingSupAdv)}`
        : `Payable Balance: ${formatCurrency(balance)}`;
    if (
      !window.confirm(
        `${editingPurchase ? `Update Purchase (${editingPurchase.billNo})` : 'Confirm Save Purchase'}?\n\nSupplier: ${selectedSupplier?.name || 'Supplier'}\nDate: ${formatDate(date)} • Items: ${validLines.length}\nGrand Total: ${formatCurrency(grandTotal)}${effectiveAdv > 0 ? `\nAdvance Applied: ${formatCurrency(effectiveAdv)}` : ''}\nPaid Now: ${formatCurrency(paidAmount)}\n${summaryLine}`
      )
    ) {
      return;
    }
    await savePurchase({
      ...(editingPurchase || {}),
      supplierId,
      supplierName: selectedSupplier?.name || 'Supplier',
      date,
      items: validLines,
      advanceAdjusted: effectiveAdv,
      paidAmount: Number(paidAmount) || 0,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingPurchase ? `Edit Purchase (${editingPurchase.billNo})` : 'Add New Purchase'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier</label>
            <div className="flex gap-1.5">
              <select
                value={supplierId}
                onChange={(e) => handleSupplierChange(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                required={!showInlineSup}
              >
                {suppliers.length === 0 && <option value="">Select or add supplier...</option>}
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}{' '}
                    {s.advancePaid > 0 ? `(Adv: ${formatCurrency(s.advancePaid)})` : ''}
                  </option>
                ))}
                <option value="__ADD_NEW__">+ Add New Supplier...</option>
              </select>
              <button
                type="button"
                onClick={() => setShowInlineSup((v) => !v)}
                className={`px-2.5 rounded-xl border shrink-0 transition ${
                  showInlineSup
                    ? 'bg-[#3B871A] text-white border-[#3B871A]'
                    : 'bg-emerald-50 border-emerald-200 text-[#266A15] hover:bg-emerald-100'
                }`}
                title="Add New Supplier Inline"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Purchase Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
        </div>

        {/* Inline Add Supplier Card with Product Assignment */}
        {showInlineSup && (
          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#266A15]">New Supplier Details</span>
              <button
                type="button"
                onClick={() => setShowInlineSup(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={inlineSup.name}
                onChange={(e) => setInlineSup((f) => ({ ...f, name: e.target.value }))}
                placeholder="Supplier Name *"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={inlineSup.phone}
                onChange={(e) => setInlineSup((f) => ({ ...f, phone: e.target.value }))}
                placeholder="Phone Number *"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={inlineSup.address}
                onChange={(e) => setInlineSup((f) => ({ ...f, address: e.target.value }))}
                placeholder="Address (Optional)"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="number"
                min="0"
                value={inlineSup.advance || ''}
                onChange={(e) =>
                  setInlineSup((f) => ({
                    ...f,
                    advance: e.target.value === '' ? 0 : Number(e.target.value),
                  }))
                }
                placeholder="Opening Advance (₹)"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>

            <div>
              <p className="text-[11px] font-bold text-[#266A15] mb-1">
                Assign Products Available from this Supplier ({inlineSup.productIds.length} selected)
              </p>
              <div className="max-h-32 overflow-y-auto bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
                {items.map((it) => {
                  const checked = inlineSup.productIds.includes(it.id);
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => toggleInlineSupProduct(it.id)}
                      className="w-full px-2.5 py-1.5 flex items-center justify-between text-left hover:bg-slate-50 text-xs"
                    >
                      <span className="truncate font-medium text-slate-800">{it.name}</span>
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#3B871A] shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowInlineSup(false)}
                className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingSup || !inlineSup.name.trim() || !inlineSup.phone.trim()}
                onClick={handleSaveInlineSupplier}
                className="px-3.5 py-1 rounded-lg bg-[#3B871A] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                {savingSup ? 'Saving...' : 'Save & Select'}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-bold text-slate-700">
              Items {mappedIds.length > 0 && !showAllProducts ? '(Supplier Products)' : '(All Products)'}
            </label>
            <div className="flex items-center gap-3">
              {mappedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllProducts((v) => !v)}
                  className="text-[11px] font-bold text-[#266A15] underline"
                >
                  {showAllProducts ? 'Filter Supplier Products' : 'Show All Products'}
                </button>
              )}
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
                  {availableItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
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
                <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                  Rate (₹)
                </span>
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
            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-brand-navy">New Product Details</span>
                <button
                  type="button"
                  onClick={() => setInlineProdIdx(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="col-span-2 sm:col-span-2">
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
                  className="px-3.5 py-1 rounded-lg bg-brand-navy text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  {savingProd ? 'Saving...' : 'Save & Select'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between text-sm font-bold text-slate-900">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatCurrency(grandTotal)}</span>
          </div>

          {availAdvance > 0 && (
            <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-extrabold text-brand-navy">
                  Available Supplier Advance: {formatCurrency(availAdvance)}
                </p>
                <p className="text-[11px] text-slate-600">
                  Adjust available advance on this purchase?
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdvanceAdjusted(Math.min(availAdvance, grandTotal))}
                  className="px-2.5 py-1 rounded-lg bg-brand-navy text-white text-[11px] font-bold"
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

          <div className={`grid grid-cols-1 ${availAdvance > 0 ? 'sm:grid-cols-2' : ''} gap-3`}>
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
          </div>

          <div className="space-y-1 pt-1.5 border-t border-slate-200 text-xs">
            {surplusAdvance > 0 && (
              <div className="flex items-center justify-between text-brand-navy font-extrabold bg-blue-100/70 px-2 py-1 rounded-lg">
                <span>Surplus Advance Credit (Added to Supplier Advance)</span>
                <span className="tabular-nums">+ {formatCurrency(surplusAdvance)} Adv</span>
              </div>
            )}
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-600">
                {surplusAdvance > 0 ? 'Net Supplier Advance After Bill' : 'Payable Balance'}
              </span>
              <span
                className={`tabular-nums ${
                  surplusAdvance > 0
                    ? 'text-brand-navy'
                    : balance > 0
                    ? 'text-rose-600'
                    : 'text-brand-green'
                }`}
              >
                {surplusAdvance > 0
                  ? `${formatCurrency(remainingSupAdv)} Advance`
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
            disabled={!supplierId}
            className="px-5 py-2 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold disabled:opacity-50"
          >
            {editingPurchase ? 'Update Purchase' : 'Save Purchase'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
