import React, { useState } from 'react';
import { Boxes, Plus, Search, Edit3, Trash2, AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency } from '../../utils/formatters';
import { Modal } from '../common/Modal';

export const ItemsAndStockPage = ({ mode = 'items' }) => {
  const { items, saveItem, deleteItem } = useApp();
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    sku: '',
    name: '',
    brand: 'NESA',
    unit: 'pcs',
    purchaseRate: 0,
    saleRate: 0,
    stockQty: 0,
    minStock: 5,
  });

  const isStockView = mode === 'stock';

  const openForm = (item = null) => {
    setEditing(item);
    setForm(
      item || {
        sku: '',
        name: '',
        brand: 'NESA',
        unit: 'pcs',
        purchaseRate: 0,
        saleRate: 0,
        stockQty: 0,
        minStock: 5,
      }
    );
    setFormOpen(true);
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

  const filtered = items.filter(
    (i) =>
      i.name.toLowerCase().includes(search.toLowerCase()) ||
      i.brand.toLowerCase().includes(search.toLowerCase()) ||
      i.sku.toLowerCase().includes(search.toLowerCase())
  );

  const totalStockValue = items.reduce(
    (sum, i) => sum + Number(i.stockQty || 0) * Number(i.purchaseRate || 0),
    0
  );
  const totalSaleValue = items.reduce(
    (sum, i) => sum + Number(i.stockQty || 0) * Number(i.saleRate || 0),
    0
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-brand-navy to-brand-navy-light p-4 sm:p-5 text-white flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">
              {isStockView ? 'Stock Summary' : 'Items / Products'}
            </h1>
            <p className="text-xs text-blue-100">
              {isStockView ? 'Item-wise stock quantity & valuation' : 'Manage items, rates & stock'}
            </p>
          </div>
        </div>
        {!isStockView && (
          <button
            onClick={() => openForm(null)}
            className="px-4 py-2 rounded-xl bg-brand-green-bright hover:bg-brand-green text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        )}
      </div>

      {/* Valuation Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200/70">
          <p className="text-xs font-semibold text-slate-600">Stock Cost Value</p>
          <p className="text-lg font-extrabold text-brand-navy mt-0.5 tabular-nums">
            {formatCurrency(totalStockValue)}
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/70">
          <p className="text-xs font-semibold text-slate-600">Estimated Retail Value</p>
          <p className="text-lg font-extrabold text-brand-green-dark mt-0.5 tabular-nums">
            {formatCurrency(totalSaleValue)}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by item name, brand (NESA, Lubi, MELGO, Sudhakar) or SKU..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm"
        />
      </div>

      <div className="space-y-2.5">
        {filtered.map((item) => {
          const low = item.stockQty <= item.minStock;
          const stockVal = item.stockQty * item.purchaseRate;
          return (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {item.brand}
                  </span>
                  {low && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-600 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Low Stock
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-slate-900 mt-1 truncate">{item.name}</p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Buy: {formatCurrency(item.purchaseRate)} • Sell: {formatCurrency(item.saleRate)} / {item.unit}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {item.stockQty} {item.unit}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Val: {formatCurrency(stockVal)}
                  </p>
                </div>
                {!isStockView && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openForm(item)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Delete ${item.name}?`)) deleteItem(item.id);
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Item' : 'Add New Item'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">SKU</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase ₹</label>
              <input
                type="number"
                value={form.purchaseRate}
                onChange={(e) => setForm((f) => ({ ...f, purchaseRate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sale ₹</label>
              <input
                type="number"
                value={form.saleRate}
                onChange={(e) => setForm((f) => ({ ...f, saleRate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Qty</label>
              <input
                type="number"
                value={form.stockQty}
                onChange={(e) => setForm((f) => ({ ...f, stockQty: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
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
              Save Item
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
