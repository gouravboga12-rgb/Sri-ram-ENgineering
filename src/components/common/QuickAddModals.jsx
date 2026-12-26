import React, { useState } from 'react';
import { Modal } from './Modal';
import { useApp } from '../../context/AppContext';

export const QuickPartyModal = ({ isOpen, onClose, kind = 'Customer', onCreated }) => {
  const { saveCustomer, saveSupplier } = useApp();
  const [form, setForm] = useState({ name: '', phone: '', address: '', advance: 0 });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const saved =
      kind === 'Customer'
        ? await saveCustomer({ ...form, advanceBalance: Number(form.advance) || 0 })
        : await saveSupplier({ ...form, advancePaid: Number(form.advance) || 0 });
    setForm({ name: '', phone: '', address: '', advance: 0 });
    onCreated?.(saved);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Quick Add ${kind}`} maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">{kind} Name *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder={`Enter ${kind.toLowerCase()} name`}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="Mobile number"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Opening Advance (₹)
            </label>
            <input
              type="number"
              min="0"
              value={form.advance}
              onChange={(e) => setForm((f) => ({ ...f, advance: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            placeholder="Village / Town / Street"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
          >
            Save & Select
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const QuickProductModal = ({ isOpen, onClose, onCreated }) => {
  const { saveItem } = useApp();
  const [form, setForm] = useState({
    sku: '',
    name: '',
    brand: 'NESA',
    unit: 'pcs',
    purchaseRate: '',
    saleRate: '',
    stockQty: 0,
    minStock: 5,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const saved = await saveItem({
      ...form,
      purchaseRate: Number(form.purchaseRate) || 0,
      saleRate: Number(form.saleRate) || 0,
      stockQty: Number(form.stockQty) || 0,
      minStock: Number(form.minStock) || 5,
      imageUrl: '',
    });
    setForm({
      sku: '',
      name: '',
      brand: 'NESA',
      unit: 'pcs',
      purchaseRate: '',
      saleRate: '',
      stockQty: 0,
      minStock: 5,
    });
    onCreated?.(saved);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Quick Add Product" maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="e.g. NESA 3HP Submersible Pump"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">SKU</label>
            <input
              type="text"
              value={form.sku}
              onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
              placeholder="SKU-01"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
            <input
              type="text"
              value={form.unit}
              onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase ₹</label>
            <input
              type="number"
              min="0"
              value={form.purchaseRate}
              onChange={(e) => setForm((f) => ({ ...f, purchaseRate: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sale ₹</label>
            <input
              type="number"
              min="0"
              value={form.saleRate}
              onChange={(e) => setForm((f) => ({ ...f, saleRate: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
          >
            Save & Select
          </button>
        </div>
      </form>
    </Modal>
  );
};
