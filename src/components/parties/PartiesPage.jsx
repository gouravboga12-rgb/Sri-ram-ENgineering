import React, { useState, useEffect } from 'react';
import {
  Users,
  Truck,
  Plus,
  Search,
  Edit3,
  Trash2,
  History,
  Phone,
  MapPin,
  ArrowLeft,
  CheckSquare,
  Square,
  Package,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export const PartiesPage = ({ kind = 'Customer', initialPartyId = null, onClearInitialParty }) => {
  const {
    customers,
    suppliers,
    items,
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
  const [view, setView] = useState('list'); // 'list' | 'form' | 'ledger'
  const [editing, setEditing] = useState(null);
  const [ledgerParty, setLedgerParty] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    advance: 0,
    notes: '',
    productIds: [],
  });
  const [prodSearch, setProdSearch] = useState('');

  useEffect(() => {
    if (initialPartyId) {
      const found = list.find((p) => p.id === initialPartyId);
      if (found) {
        setLedgerParty(found);
        setView('ledger');
      }
      onClearInitialParty?.();
    }
  }, [initialPartyId, list, onClearInitialParty]);

  const openForm = (party = null) => {
    setEditing(party);
    setProdSearch('');
    setForm(
      party
        ? {
            name: party.name,
            phone: party.phone,
            address: party.address,
            advance: isCustomer ? party.advanceBalance || 0 : party.advancePaid || 0,
            notes: party.notes || '',
            productIds: party.productIds || [],
          }
        : { name: '', phone: '', address: '', advance: 0, notes: '', productIds: [] }
    );
    setView('form');
  };

  const toggleProduct = (prodId) => {
    setForm((f) => ({
      ...f,
      productIds: f.productIds.includes(prodId)
        ? f.productIds.filter((id) => id !== prodId)
        : [...f.productIds, prodId],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isCustomer) {
      await saveCustomer({
        ...(editing || {}),
        ...form,
        advanceBalance: Number(form.advance) || 0,
      });
    } else {
      await saveSupplier({
        ...(editing || {}),
        ...form,
        advancePaid: Number(form.advance) || 0,
        productIds: form.productIds || [],
      });
    }
    setView('list');
  };

  const getPartyBalance = (partyId) => {
    if (isCustomer) {
      return sales
        .filter((s) => s.customerId === partyId)
        .reduce((sum, s) => sum + (s.balance || 0), 0);
    }
    return purchases
      .filter((p) => p.supplierId === partyId)
      .reduce((sum, p) => sum + (p.balance || 0), 0);
  };

  const filtered = list.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.phone.includes(search) ||
      p.address.toLowerCase().includes(search.toLowerCase())
  );

  const filteredCatalog = items.filter(
    (it) =>
      !prodSearch.trim() ||
      it.name.toLowerCase().includes(prodSearch.toLowerCase()) ||
      it.brand.toLowerCase().includes(prodSearch.toLowerCase())
  );

  // --- Sub-page: Add / Edit Form ---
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
              {editing ? `Edit ${kind}` : `Add New ${kind}`}
            </h1>
            <p className="text-[11px] text-blue-100">{kind} directory</p>
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm space-y-3.5"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Name *</label>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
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
                value={form.advance || ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, advance: e.target.value === '' ? 0 : Number(e.target.value) }))
                }
                placeholder="0"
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

          {/* Supplier Product Assignment (Just like Anusha CRM) */}
          {!isCustomer && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold text-brand-navy flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#3B871A]" />
                  Products Supplied ({form.productIds.length} selected)
                </label>
              </div>
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Filter products..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 bg-white rounded-lg border border-slate-200">
                {filteredCatalog.map((it) => {
                  const checked = form.productIds.includes(it.id);
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => toggleProduct(it.id)}
                      className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">{it.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {it.brand} • {it.sku}
                        </p>
                      </div>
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
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setView('list')}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold"
            >
              Save {kind}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // --- Sub-page: Party Ledger ---
  if (view === 'ledger' && ledgerParty) {
    const partyLedgerItems = [
      ...(isCustomer
        ? sales
            .filter((s) => s.customerId === ledgerParty.id)
            .map((s) => ({
              id: s.id,
              date: s.date,
              title: `Sale • ${s.invoiceNo}`,
              sub: s.items.map((i) => `${i.name} (${i.qty} × ${formatCurrency(i.rate)})`).join(', '),
              amount: s.total,
              balance: s.balance,
              status: s.status,
            }))
        : purchases
            .filter((p) => p.supplierId === ledgerParty.id)
            .map((p) => ({
              id: p.id,
              date: p.date,
              title: `Purchase • ${p.billNo}`,
              sub: p.items.map((i) => `${i.name} (${i.qty} × ${formatCurrency(i.rate)})`).join(', '),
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
          sub: pay.refBillNo && pay.refBillNo !== '-' ? `Ref: ${pay.refBillNo}` : pay.notes || '',
          amount: pay.amount,
          balance: null,
          status: 'Paid',
        })),
    ].sort((a, b) => (a.date < b.date ? 1 : -1));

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
              Ledger • {ledgerParty.name}
            </h1>
            <p className="text-[11px] text-blue-100">
              Outstanding: {formatCurrency(getPartyBalance(ledgerParty.id))}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {partyLedgerItems.map((tx) => (
            <div key={tx.id} className="p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">{tx.title}</p>
                {tx.sub && <p className="text-[11px] text-slate-500 truncate">{tx.sub}</p>}
                <p className="text-[10px] text-slate-400">{formatDate(tx.date)}</p>
              </div>
              <div className="text-right flex items-center gap-2.5 shrink-0">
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
            <p className="text-xs text-slate-500 py-8 text-center">No transactions recorded yet.</p>
          )}
        </div>
      </div>
    );
  }

  // --- Main List View ---
  return (
    <div className="space-y-3">
      <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-3 shadow">
        <div className="flex items-center gap-2.5">
          {isCustomer ? <Users className="w-6 h-6" /> : <Truck className="w-6 h-6" />}
          <div>
            <h1 className="text-lg font-extrabold leading-tight">{kind}s</h1>
            <p className="text-[11px] text-blue-100">Manage {kind.toLowerCase()}s & ledgers</p>
          </div>
        </div>
        <button
          onClick={() => openForm(null)}
          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#66B933] to-[#3B871A] text-white text-xs font-bold flex items-center gap-1 shadow-sm border border-white/25"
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
          className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-slate-200 text-xs sm:text-sm"
        />
      </div>

      <div className="space-y-2.5">
        {filtered.map((party) => {
          const outstanding = getPartyBalance(party.id);
          const adv = isCustomer ? party.advanceBalance : party.advancePaid;
          const mappedCount = !isCustomer ? (party.productIds || []).length : 0;
          return (
            <div
              key={party.id}
              className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-sm space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-400">{party.code}</span>
                    {!isCustomer && mappedCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-[#266A15]">
                        {mappedCount} Products
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-extrabold text-brand-navy">{party.name}</h3>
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

              <div className="text-[11px] text-slate-600 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{party.phone}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate">{party.address}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <div className="flex gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Outstanding</span>
                    <span
                      className={`font-extrabold tabular-nums ${
                        outstanding > 0 ? 'text-rose-600' : 'text-[#266A15]'
                      }`}
                    >
                      {formatCurrency(outstanding)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Advance</span>
                    <span className="font-extrabold text-brand-navy tabular-nums">
                      {formatCurrency(adv || 0)}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setLedgerParty(party);
                    setView('ledger');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                >
                  <History className="w-3.5 h-3.5" />
                  Ledger
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
