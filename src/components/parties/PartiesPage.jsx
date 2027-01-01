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
  HandCoins,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatCurrency,
  formatDate,
  formatQtyUnit,
  getTodayISO,
  compareNewestFirst,
  resolveItemUnit,
} from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';
import { Modal } from '../common/Modal';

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
    recordPayment,
    updatePayment,
    deletePayment,
  } = useApp();

  const isCustomer = kind === 'Customer';
  const list = isCustomer ? customers : suppliers;

  const [search, setSearch] = useState('');
  const [view, setView] = useState('list'); // 'list' | 'form' | 'ledger'
  const [editing, setEditing] = useState(null);
  const [ledgerPartyId, setLedgerPartyId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    advance: 0,
    notes: '',
    productIds: [],
  });
  const [prodSearch, setProdSearch] = useState('');

  // Quick Add / Edit Advance modal inside Parties
  const [advModal, setAdvModal] = useState(null); // { mode: 'add'|'edit', party, payment? }
  const [advForm, setAdvForm] = useState({ amount: '', date: getTodayISO(), mode: 'Cash', notes: '' });
  const [savingAdv, setSavingAdv] = useState(false);

  useEffect(() => {
    if (initialPartyId) {
      const found = list.find((p) => p.id === initialPartyId);
      if (found) {
        setLedgerPartyId(found.id);
        setView('ledger');
      }
      onClearInitialParty?.();
    }
  }, [initialPartyId, list, onClearInitialParty]);

  const ledgerParty = list.find((p) => p.id === ledgerPartyId) || null;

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

  const openAddAdvance = (party) => {
    setAdvForm({ amount: '', date: getTodayISO(), mode: 'Cash', notes: '' });
    setAdvModal({ mode: 'add', party });
  };

  const openEditPayment = (party, payment) => {
    setAdvForm({
      amount: String(payment.amount ?? ''),
      date: payment.date || getTodayISO(),
      mode: payment.mode || 'Cash',
      notes: payment.notes || '',
    });
    setAdvModal({ mode: 'edit', party, payment });
  };

  const handleSaveAdvanceModal = async (e) => {
    e.preventDefault();
    if (!advModal || savingAdv) return;
    const amt = Number(advForm.amount) || 0;
    if (
      !window.confirm(
        `${advModal.mode === 'add' ? `Add ${kind} Advance` : 'Update Payment'}?\n\n${kind}: ${advModal.party?.name || '-'}\nAmount: ${formatCurrency(amt)}\nMode: ${advForm.mode} • Date: ${formatDate(advForm.date)}`
      )
    ) {
      return;
    }
    try {
      setSavingAdv(true);
      if (advModal.mode === 'add') {
        await recordPayment({
          partyType: kind,
          partyId: advModal.party.id,
          partyName: advModal.party.name,
          type: 'Advance',
          refBillId: '',
          refBillNo: '-',
          amount: Number(advForm.amount) || 0,
          mode: advForm.mode,
          date: advForm.date,
          notes: advForm.notes || 'Advance payment',
        });
      } else if (advModal.payment) {
        await updatePayment(advModal.payment.id, {
          amount: Number(advForm.amount) || 0,
          date: advForm.date,
          mode: advForm.mode,
          notes: advForm.notes,
        });
      }
      setAdvModal(null);
    } finally {
      setSavingAdv(false);
    }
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
                Advance Balance (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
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

  // --- Sub-page: Party Ledger (with 4 summary cards + editable advance/payment entries) ---
  if (view === 'ledger' && ledgerParty) {
    const partyBills = isCustomer
      ? sales.filter((s) => s.customerId === ledgerParty.id)
      : purchases.filter((p) => p.supplierId === ledgerParty.id);
    const partyPays = payments.filter(
      (pay) => pay.partyType === kind && pay.partyId === ledgerParty.id
    );

    const totalBilled = partyBills.reduce((s, x) => s + Number(x.total || 0), 0);
    const totalPaid = partyPays.reduce((s, p) => s + Number(p.amount || 0), 0);
    const advBalance = isCustomer
      ? Number(ledgerParty.advanceBalance || 0)
      : Number(ledgerParty.advancePaid || 0);
    const outstanding = getPartyBalance(ledgerParty.id);

    const partyLedgerItems = [
      ...partyBills.map((b) => ({
        id: b.id,
        date: b.date,
        createdAt: b.createdAt,
        kind: isCustomer ? 'Sale' : 'Purchase',
        title: `${isCustomer ? 'Sale' : 'Purchase'} • ${b.invoiceNo || b.billNo}`,
        sub: (b.items || [])
          .map((i) => `${i.name} (${formatQtyUnit(i.qty, resolveItemUnit(i, items))} × ${formatCurrency(i.rate)})`)
          .join(', '),
        advAdj: Number(b.advanceAdjusted || 0),
        amount: b.total,
        balance: b.balance,
        status: b.status,
      })),
      ...partyPays.map((pay) => ({
        id: pay.id,
        date: pay.date,
        createdAt: pay.createdAt,
        kind: pay.type,
        rawPayment: pay,
        title: `${pay.type} (${pay.mode})`,
        sub:
          pay.refBillNo && pay.refBillNo !== '-'
            ? `Ref: ${pay.refBillNo}${pay.notes ? ` • ${pay.notes}` : ''}`
            : pay.notes || '',
        advAdj: 0,
        amount: pay.amount,
        balance: null,
        status: pay.type === 'Advance' ? 'Advance' : 'Paid',
      })),
    ].sort(compareNewestFirst);

    return (
      <div className="space-y-3">
        <div className="-mx-3 -mt-3 px-4 py-3.5 bg-gradient-to-r from-[#072B5A] via-[#0B4A7D] to-[#1C6B43] text-white flex items-center justify-between gap-2 shadow">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setView('list')}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold leading-tight truncate">
                Ledger • {ledgerParty.name}
              </h1>
              <p className="text-[11px] text-blue-100">
                Available Advance: {formatCurrency(advBalance)} • Due: {formatCurrency(outstanding)}
              </p>
            </div>
          </div>

          <button
            onClick={() => openAddAdvance(ledgerParty)}
            className="px-2.5 py-1.5 rounded-xl bg-white text-brand-navy text-xs font-extrabold flex items-center gap-1 shadow-sm shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#3B871A]" />
            Advance
          </button>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-xl bg-[#E8F2FC] border border-[#C6DCF4]">
            <p className="text-[10px] font-semibold text-slate-600">Total Billed</p>
            <p className="text-sm font-extrabold text-brand-navy tabular-nums">
              {formatCurrency(totalBilled)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#EAF6E6] border border-[#CBE7C3]">
            <p className="text-[10px] font-semibold text-slate-600">Total Paid / Adv</p>
            <p className="text-sm font-extrabold text-[#266A15] tabular-nums">
              {formatCurrency(totalPaid)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#F4EEFC] border border-[#DFCEF5]">
            <p className="text-[10px] font-semibold text-slate-600">Available Advance</p>
            <p className="text-sm font-extrabold text-purple-700 tabular-nums">
              {formatCurrency(advBalance)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#F5C6C6]">
            <p className="text-[10px] font-semibold text-slate-600">Outstanding Due</p>
            <p className="text-sm font-extrabold text-rose-700 tabular-nums">
              {formatCurrency(outstanding)}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {partyLedgerItems.map((tx) => (
            <div key={tx.id} className="p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-xs font-bold text-slate-900">{tx.title}</p>
                  {tx.advAdj > 0 && (
                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">
                      Adv Adj: {formatCurrency(tx.advAdj)}
                    </span>
                  )}
                </div>
                {tx.sub && <p className="text-[11px] text-slate-500 truncate">{tx.sub}</p>}
                <p className="text-[10px] text-slate-400">{formatDate(tx.date)}</p>
              </div>
              <div className="text-right flex items-center gap-2 shrink-0">
                <div>
                  <p
                    className={`text-xs font-extrabold tabular-nums ${
                      tx.kind === 'Advance' ? 'text-purple-700' : 'text-slate-900'
                    }`}
                  >
                    {formatCurrency(tx.amount)}
                  </p>
                  {tx.balance !== null && tx.balance > 0 && (
                    <p className="text-[10px] text-rose-600 tabular-nums">
                      Bal: {formatCurrency(tx.balance)}
                    </p>
                  )}
                </div>
                {tx.kind === 'Advance' ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                    Advance
                  </span>
                ) : (
                  <StatusBadge status={tx.status} />
                )}
                {tx.rawPayment && (
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => openEditPayment(ledgerParty, tx.rawPayment)}
                      className="p-1 rounded text-slate-400 hover:text-brand-navy hover:bg-blue-50"
                      title="Edit Amount"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete ${tx.rawPayment.type} of ${formatCurrency(tx.rawPayment.amount)}?`
                          )
                        ) {
                          deletePayment(tx.rawPayment.id);
                        }
                      }}
                      className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {partyLedgerItems.length === 0 && (
            <p className="text-xs text-slate-500 py-8 text-center">No transactions recorded yet.</p>
          )}
        </div>

        <Modal
          isOpen={Boolean(advModal)}
          onClose={() => setAdvModal(null)}
          title={
            advModal?.mode === 'edit'
              ? `Edit ${advModal?.payment?.type || 'Payment'}`
              : `Add Advance (${ledgerParty.name})`
          }
        >
          <form onSubmit={handleSaveAdvanceModal} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={advForm.amount}
                  onChange={(e) => setAdvForm((f) => ({ ...f, amount: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={advForm.date}
                  onChange={(e) => setAdvForm((f) => ({ ...f, date: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mode</label>
              <select
                value={advForm.mode}
                onChange={(e) => setAdvForm((f) => ({ ...f, mode: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option>Cash</option>
                <option>UPI / PhonePe</option>
                <option>Bank Transfer</option>
                <option>Opening / Manual</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={advForm.notes}
                onChange={(e) => setAdvForm((f) => ({ ...f, notes: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdvModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAdv}
                className="px-5 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold disabled:opacity-60"
              >
                {savingAdv ? 'Saving...' : 'Save & Sync'}
              </button>
            </div>
          </form>
        </Modal>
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
            <p className="text-[11px] text-blue-100">Manage {kind.toLowerCase()}s, advances & ledgers</p>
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
          const adv = Number(isCustomer ? party.advanceBalance : party.advancePaid) || 0;
          const advCount = payments.filter(
            (p) => p.partyType === kind && p.partyId === party.id && p.type === 'Advance'
          ).length;
          const mappedCount = !isCustomer ? (party.productIds || []).length : 0;
          return (
            <div
              key={party.id}
              className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-sm space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold text-slate-400">{party.code}</span>
                    {adv > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 tabular-nums">
                        Advance: {formatCurrency(adv)}
                      </span>
                    )}
                    {!isCustomer && mappedCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-[#266A15]">
                        {mappedCount} Products
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-extrabold text-brand-navy mt-0.5">{party.name}</h3>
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
                {party.address && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span className="truncate">{party.address}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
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
                    <span className="text-slate-500 block text-[10px]">
                      Advance ({advCount})
                    </span>
                    <span className="font-extrabold text-purple-700 tabular-nums">
                      {formatCurrency(adv)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setLedgerPartyId(party.id);
                      setView('ledger');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                  >
                    <History className="w-3.5 h-3.5" />
                    Ledger
                  </button>
                  <button
                    onClick={() => {
                      setLedgerPartyId(party.id);
                      setView('ledger');
                      openAddAdvance(party);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold flex items-center gap-1"
                  >
                    <HandCoins className="w-3.5 h-3.5" />
                    + Adv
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
