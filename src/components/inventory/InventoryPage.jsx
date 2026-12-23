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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Modal } from '../common/Modal';

export const InventoryPage = () => {
  const { items, stockMovements = [], saveItem, deleteItem, adjustStock } = useApp();
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [ledgerItem, setLedgerItem] = useState(null);
  const [form, setForm] = useState({
    sku: '',
    name: '',
    brand: 'NESA',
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
      item || {
        sku: '',
        name: '',
        brand: 'NESA',
        unit: 'pcs',
        purchaseRate: '',
        saleRate: '',
        stockQty: 0,
        minStock: 5,
        imageUrl: '',
      }
    );
    setFormOpen(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({ ...f, imageUrl: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e) => {
    e.preventDefault();
    saveItem({
      ...(editing || {}),
      ...form,
      purchaseRate: Number(form.purchaseRate) || 0,
      saleRate: Number(form.saleRate) || 0,
      stockQty: Number(form.stockQty) || 0,
      minStock: Number(form.minStock) || 0,
    });
    setFormOpen(false);
  };

  const filtered = items.filter((i) => {
    const q = search.trim().toLowerCase();
    const matches =
      !q ||
      i.name.toLowerCase().includes(q) ||
      i.brand.toLowerCase().includes(q) ||
      i.sku.toLowerCase().includes(q);
    if (!matches) return false;
    if (lowOnly) return Number(i.stockQty || 0) <= Number(i.minStock || 5);
    return true;
  });

  const totalCostValue = items.reduce(
    (sum, i) => sum + Number(i.stockQty || 0) * Number(i.purchaseRate || 0),
    0
  );
  const lowCount = items.filter((i) => Number(i.stockQty || 0) <= Number(i.minStock || 5)).length;

  const itemMovements = ledgerItem
    ? stockMovements.filter((m) => m.itemId === ledgerItem.id)
    : [];

  return (
    <div className="space-y-3">
      {/* Banner */}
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

      {/* Summary Strip */}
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

      {/* Search & Low Stock Toggle */}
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

      {/* Products List */}
      <div className="space-y-2">
        {filtered.map((item) => {
          const low = Number(item.stockQty || 0) <= Number(item.minStock || 5);
          return (
            <div
              key={item.id}
              className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm space-y-2"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {item.brand}
                      </span>
                      <span className="text-[10px] text-slate-400">{item.sku}</span>
                      {low && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3" /> Low
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-extrabold text-brand-navy mt-0.5 truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Last Buy: {formatCurrency(item.purchaseRate)} • Sell: {formatCurrency(item.saleRate)}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {item.stockQty} <span className="text-[11px] font-semibold">{item.unit}</span>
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

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                <button
                  onClick={() => setLedgerItem(item)}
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

      {/* Add/Edit Product Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Product' : 'Add Product to Inventory'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          {/* Image Upload */}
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
                Upload Product Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">SKU / Code</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Qty</label>
              <input
                type="number"
                min="0"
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
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Low Alert</label>
              <input
                type="number"
                min="0"
                value={form.minStock}
                onChange={(e) => setForm((f) => ({ ...f, minStock: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
            >
              Save Product
            </button>
          </div>
        </form>
      </Modal>

      {/* Product Stock Ledger Modal */}
      <Modal
        isOpen={Boolean(ledgerItem)}
        onClose={() => setLedgerItem(null)}
        title={`Stock Ledger • ${ledgerItem?.name || ''}`}
        subtitle={`Current Stock: ${ledgerItem?.stockQty || 0} ${ledgerItem?.unit || ''}`}
      >
        <div className="divide-y divide-slate-100">
          {itemMovements.map((m) => (
            <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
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
                {m.delta >= 0 ? `+${m.delta}` : m.delta}
              </span>
            </div>
          ))}
          {itemMovements.length === 0 && (
            <p className="text-xs text-slate-500 py-6 text-center">
              Stock movements from purchases and sales will appear here.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
};
