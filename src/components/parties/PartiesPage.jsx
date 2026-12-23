import React, { useState } from 'react';
import { Users, Truck, Plus, Search, Edit3, Trash2, History, Phone, MapPin } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/StatusBadge';

export const PartiesPage = ({ kind = 'Customer' }) => {
  const {
    customers,
    suppliers,
    sales,
    purchases,
    payments,
    saveCustomer,
    deleteCustomer,
    saveSupplier,
    deleteSupplier,
  } = useApp();

  const isCustomer = kind === 'Customer';
  const list = isCustomer ? customers : suppliers;

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [ledgerParty, setLedgerParty] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', address: '', advance: 0, notes: '' });

  const openForm = (party = null) => {
    setEditing(party);
    setForm(
      party
        ? {
            name: party.name,
            phone: party.phone,
            address: party.address,
            advance: isCustomer ? party.advanceBalance || 0 : party.advancePaid || 0,
            notes: party.notes || '',
          }
        : { name: '', phone: '', address: '', advance: 0, notes: '' }
    );
    setFormOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (isCustomer) {
      saveCustomer({ ...(editing || {}), ...form, advanceBalance: Number(form.advance) || 0 });
    } else {
      saveSupplier({ ...(editing || {}), ...form, advancePaid: Number(form.advance) || 0 });
    }
    setFormOpen(false);
  };

  const getPartyBalance = (partyId) => {
    if (isCustomer) {
      return sales.filter((s) => s.customerId === partyId).reduce((sum, s) => sum + (s.balance || 0), 0);
    }
    return purchases.filter((p) => p.supplierId === partyId).reduce((sum, p) => sum + (p.balance || 0), 0);
  };

  const filtered = list.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.phone.includes(search) ||
      p.address.toLowerCase().includes(search.toLowerCase())
  );

  const partyLedgerItems = ledgerParty
    ? [
        ...(isCustomer
          ? sales.filter((s) => s.customerId === ledgerParty.id).map((s) => ({
              id: s.id,
              date: s.date,
              title: `Sale • ${s.invoiceNo}`,
              amount: s.total,
              balance: s.balance,
              status: s.status,
            }))
          : purchases.filter((p) => p.supplierId === ledgerParty.id).map((p) => ({
              id: p.id,
              date: p.date,
              title: `Purchase • ${p.billNo}`,
              amount: p.total,
              balance: p.balance,
              status: p.status,
            }))),
        ...payments
          .filter((pay) => pay.partyType === kind && pay.partyId === ledgerParty.id)
          .map((pay) => ({
            id: pay.id,
            date: pay.date,
            title: `${pay.type} (${pay.mode})`,
            amount: pay.amount,
            balance: null,
            status: 'Paid',
          })),
      ].sort((a, b) => (a.date < b.date ? 1 : -1))
    : [];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-brand-navy to-brand-navy-light p-4 sm:p-5 text-white flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            {isCustomer ? <Users className="w-5 h-5" /> : <Truck className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">{kind}s</h1>
            <p className="text-xs text-blue-100">Manage {kind.toLowerCase()}s & ledgers</p>
          </div>
        </div>
        <button
          onClick={() => openForm(null)}
          className="px-4 py-2 rounded-xl bg-brand-green-bright hover:bg-brand-green text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Add {kind}
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${kind.toLowerCase()} by name, phone or address...`}
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((party) => {
          const outstanding = getPartyBalance(party.id);
          const adv = isCustomer ? party.advanceBalance : party.advancePaid;
          return (
            <div
              key={party.id}
              className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-slate-400">{party.code}</span>
                  <h3 className="text-sm font-extrabold text-slate-900">{party.name}</h3>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openForm(party)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    title="Edit"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete ${party.name}?`)) {
                        isCustomer ? deleteCustomer(party.id) : deleteSupplier(party.id);
                      }
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{party.phone}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate">{party.address}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                <div className="flex gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[11px]">Outstanding</span>
                    <span className={`font-extrabold tabular-nums ${outstanding > 0 ? 'text-rose-600' : 'text-brand-green'}`}>
                      {formatCurrency(outstanding)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Advance</span>
                    <span className="font-extrabold text-brand-navy tabular-nums">
                      {formatCurrency(adv || 0)}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setLedgerParty(party)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                >
                  <History className="w-3.5 h-3.5" />
                  Ledger
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${kind}` : `Add New ${kind}`}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Name</label>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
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
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
            >
              Save {kind}
            </button>
          </div>
        </form>
      </Modal>

      {/* Ledger Modal */}
      <Modal
        isOpen={Boolean(ledgerParty)}
        onClose={() => setLedgerParty(null)}
        title={`Ledger • ${ledgerParty?.name || ''}`}
        subtitle={`Outstanding: ${formatCurrency(ledgerParty ? getPartyBalance(ledgerParty.id) : 0)}`}
        maxWidth="max-w-xl"
      >
        <div className="divide-y divide-slate-100">
          {partyLedgerItems.map((tx) => (
            <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">{tx.title}</p>
                <p className="text-[11px] text-slate-500">{formatDate(tx.date)}</p>
              </div>
              <div className="text-right flex items-center gap-2.5">
                <div>
                  <p className="text-xs font-extrabold text-slate-900 tabular-nums">
                    {formatCurrency(tx.amount)}
                  </p>
                  {tx.balance !== null && tx.balance > 0 && (
                    <p className="text-[10px] text-rose-600 tabular-nums">
                      Bal: {formatCurrency(tx.balance)}
                    </p>
                  )}
                </div>
                <StatusBadge status={tx.status} />
              </div>
            </div>
          ))}
          {partyLedgerItems.length === 0 && (
            <p className="text-xs text-slate-500 py-6 text-center">No transactions recorded yet.</p>
          )}
        </div>
      </Modal>
    </div>
  );
};
