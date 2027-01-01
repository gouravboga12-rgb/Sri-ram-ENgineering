import React, { useState } from 'react';
import {
  Boxes,
  Plus,
  Search,
  Edit3,
  Trash2,
  AlertTriangle,
  History,
  Upload,
  Image as ImageIcon,
  Minus,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, formatQtyUnit, UNIT_SUGGESTIONS } from '../../utils/formatters';
import { uploadImageToCloudinary } from '../../utils/cloudinary';

export const InventoryPage = () => {
  const { items, stockMovements = [], saveItem, deleteItem, adjustStock, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [view, setView] = useState('list'); // 'list' | 'form' | 'ledger'
  const [editing, setEditing] = useState(null);
  const [ledgerItemId, setLedgerItemId] = useState(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [form, setForm] = useState({
    sku: '',
    name: '',
    brand: '',
    unit: 'pcs',
    purchaseRate: '',
    saleRate: '',
    stockQty: 0,
    minStock: 5,
    imageUrl: '',
  });

  const openForm = (item = null) => {
    setEditing(item);
    setForm(
      item
        ? {
            ...item,
            sku: item.sku || '',
            brand: item.brand || '',
          }
        : {
            sku: '',
            name: '',
            brand: '',
            unit: 'pcs',
            purchaseRate: '',
            saleRate: '',
            stockQty: 0,
            minStock: 5,
            imageUrl: '',
          }
    );
    setView('form');
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImg(true);
      const url = await uploadImageToCloudinary(file);
      setForm((f) => ({ ...f, imageUrl: url }));
      showToast('Product photo uploaded');
    } catch (err) {
      showToast(err.message || 'Image upload failed', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!String(form.name || '').trim()) {
      showToast('Product Name is required', 'error');
      return;
    }
    const qty = Number(form.stockQty) || 0;
    if (!editing && qty > 0) {
      const ok = window.confirm(
        `Warning: Stock should normally be added via Purchases from a supplier.\n\nYou entered an opening stock of ${qty} ${form.unit}. Do you still want to add this product with ${qty} stock?`
      );
      if (!ok) return;
    }
    await saveItem({
      ...(editing || {}),
      ...form,
      sku: String(form.sku || '').trim(),
      brand: String(form.brand || '').trim(),
      name: String(form.name || '').trim(),
      purchaseRate: Number(form.purchaseRate) || 0,
      saleRate: Number(form.saleRate) || 0,
      stockQty: qty,
      minStock: Number(form.minStock) || 0,
    });
    setView('list');
  };

  const filtered = items.filter((i) => {
    const q = search.trim().toLowerCase();
    const matches =
      !q ||
      (i.name || '').toLowerCase().includes(q) ||
      (i.brand || '').toLowerCase().includes(q) ||
      (i.sku || '').toLowerCase().includes(q);
    if (!matches) return false;
    if (lowOnly) return Number(i.stockQty || 0) <= Number(i.minStock || 5);
    return true;
  });

  const totalCostValue = items.reduce(
    (sum, i) => sum + Number(i.stockQty || 0) * Number(i.purchaseRate || 0),
    0
  );
  const lowCount = items.filter((i) => Number(i.stockQty || 0) <= Number(i.minStock || 5)).length;

  const ledgerItem = items.find((i) => i.id === ledgerItemId) || null;
  const itemMovements = ledgerItem
    ? stockMovements.filter((m) => m.itemId === ledgerItem.id)
    : [];

  // --- Sub-Page: Add / Edit Product ---
  if (view === 'form') {
    return (
      <div className="space-y-3">
        <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center gap-2.5 shadow">
          <button
            onClick={() => setView('list')}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-extrabold leading-tight">
              {editing ? 'Edit Product' : 'Add Product'}
            </h1>
            <p className="text-[11px] text-blue-100">Inventory catalog</p>
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm space-y-3"
        >
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            {form.imageUrl ? (
              <img
                src={form.imageUrl}
                alt="Preview"
                className="w-14 h-14 rounded-lg object-cover border border-slate-200"
              />
            ) : (
              <div className="w-14 h-14 rounded-lg bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                <ImageIcon className="w-6 h-6" />
              </div>
            )}
            <div className="flex-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-navy text-white text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingImg ? 'Uploading...' : 'Upload Product Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={uploadingImg}
                  className="hidden"
                />
              </label>
              {form.imageUrl && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, imageUrl: '' }))}
                  className="ml-2 text-xs text-rose-600 font-semibold"
                >
                  Remove
                </button>
              )}
              <p className="text-[10px] text-slate-500 mt-1">Motor, pump or part image</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                SKU / Code <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Brand <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Product Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Enter product name"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purchase Rate (₹)
              </label>
              <input
                type="number"
                min="0"
                value={form.purchaseRate}
                onChange={(e) => setForm((f) => ({ ...f, purchaseRate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Sale Rate (₹)
              </label>
              <input
                type="number"
                min="0"
                value={form.saleRate}
                onChange={(e) => setForm((f) => ({ ...f, saleRate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 truncate">
                Stock Qty ({form.unit || 'unit'})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.stockQty}
                onChange={(e) => setForm((f) => ({ ...f, stockQty: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                placeholder="e.g. pcs, meters, 10m roll"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Low Alert</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.minStock}
                onChange={(e) => setForm((f) => ({ ...f, minStock: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 -mt-1">
            <span className="text-[10px] font-semibold text-slate-400 mr-0.5">Quick unit:</span>
            {UNIT_SUGGESTIONS.map((u) => {
              const active = String(form.unit || '').trim().toLowerCase() === u;
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, unit: u }))}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
                    active
                      ? 'bg-brand-navy text-white border-brand-navy'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {u}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setView('list')}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
            >
              Save Product
            </button>
          </div>
        </form>
      </div>
    );
  }

  // --- Sub-Page: Product Stock Ledger ---
  if (view === 'ledger' && ledgerItem) {
    return (
      <div className="space-y-3">
        <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center gap-2.5 shadow">
          <button
            onClick={() => setView('list')}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold leading-tight truncate">
              Stock Ledger • {ledgerItem.name}
            </h1>
            <p className="text-[11px] text-blue-100">
              Current Stock: {ledgerItem.stockQty} {ledgerItem.unit}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {itemMovements.map((m) => (
            <div key={m.id} className="p-3.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">{m.type}</p>
                <p className="text-[11px] text-slate-500">
                  {formatDate(m.date)} • Ref: {m.ref} • Rate: {formatCurrency(m.rate)}
                </p>
              </div>
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  m.delta >= 0 ? 'text-[#266A15]' : 'text-rose-600'
                }`}
              >
                {m.delta >= 0 ? `+${formatQtyUnit(m.delta, ledgerItem.unit)}` : formatQtyUnit(m.delta, ledgerItem.unit)}
              </span>
            </div>
          ))}
          {itemMovements.length === 0 && (
            <p className="text-xs text-slate-500 py-8 text-center">
              Stock movements from purchases and sales will appear here.
            </p>
          )}
        </div>
      </div>
    );
  }

  // --- Main List View ---
  return (
    <div className="space-y-3">
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow">
        <div className="flex items-center gap-2.5">
          <Boxes className="w-6 h-6" />
          <div>
            <h1 className="text-lg font-extrabold leading-tight">Inventory</h1>
            <p className="text-[11px] text-blue-100">Motors, pumps & electronics stock</p>
          </div>
        </div>
        <button
          onClick={() => openForm(null)}
          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white text-xs font-bold flex items-center gap-1 shadow-sm border border-white/25"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
          <p className="text-[10px] font-semibold text-slate-600">Products</p>
          <p className="text-sm font-extrabold text-brand-navy tabular-nums">{items.length}</p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
          <p className="text-[10px] font-semibold text-slate-600">Stock Value</p>
          <p className="text-sm font-extrabold text-[#266A15] tabular-nums truncate">
            {formatCurrency(totalCostValue)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#FFF6E5] border border-[#F3DFB4]">
          <p className="text-[10px] font-semibold text-slate-600">Low Stock</p>
          <p className="text-sm font-extrabold text-amber-800 tabular-nums">{lowCount}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search motor, pump, pipe or SKU..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-slate-200 text-xs sm:text-sm"
          />
        </div>
        <button
          onClick={() => setLowOnly((v) => !v)}
          className={`px-3 py-2 rounded-full text-[11px] font-bold border shrink-0 ${
            lowOnly
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          Low Stock
        </button>
      </div>

      <div className="space-y-2">
        {filtered.map((item) => {
          const low = Number(item.stockQty || 0) <= Number(item.minStock || 5);
          return (
            <div
              key={item.id}
              className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {item.brand ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-brand-navy border border-blue-200/70">
                          {item.brand}
                        </span>
                      ) : null}
                      {item.sku ? (
                        <span className="text-[10px] text-slate-400 font-medium">{item.sku}</span>
                      ) : null}
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5 ${
                          low
                            ? 'bg-rose-50 text-rose-600 border border-rose-200'
                            : 'bg-emerald-50 text-[#266A15] border border-emerald-200'
                        }`}
                      >
                        {low && <AlertTriangle className="w-3 h-3" />}
                        {low ? 'Low Stock' : 'In Stock'}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-brand-navy mt-1 truncate">
                      {item.name}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-base font-extrabold text-slate-900 tabular-nums">
                    {item.stockQty}{' '}
                    <span className="text-[11px] font-semibold text-slate-500">{item.unit}</span>
                  </p>
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <button
                      onClick={() => adjustStock(item.id, -1, 'Quick Stock Out')}
                      className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                      title="Decrease stock by 1"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => adjustStock(item.id, 1, 'Quick Stock In')}
                      className="w-6 h-6 rounded-md bg-emerald-50 hover:bg-emerald-100 flex items-center justify-center text-[#266A15]"
                      title="Increase stock by 1"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/70 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-slate-500">Purchase Rate</span>
                  <span className="text-xs font-bold text-slate-800 tabular-nums">
                    {formatCurrency(item.purchaseRate)}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50/60 border border-emerald-200/60 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-slate-600">Sale Rate</span>
                  <span className="text-xs font-bold text-[#266A15] tabular-nums">
                    {formatCurrency(item.saleRate)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                <button
                  onClick={() => {
                    setLedgerItemId(item.id);
                    setView('ledger');
                  }}
                  className="font-bold text-brand-navy hover:underline flex items-center gap-1"
                >
                  <History className="w-3.5 h-3.5" />
                  Stock Ledger
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openForm(item)}
                    className="font-semibold text-slate-600 hover:text-brand-navy flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete ${item.name}?`)) deleteItem(item.id);
                    }}
                    className="font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
