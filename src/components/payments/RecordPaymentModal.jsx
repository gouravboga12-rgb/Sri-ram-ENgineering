import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/formatters';

export const RecordPaymentModal = ({
  isOpen,
  onClose,
  presetPartyType = 'Customer',
  presetBill = null,
}) => {
  const { customers, suppliers, sales, purchases, recordPayment } = useApp();
  const [partyType, setPartyType] = useState(presetPartyType);
  const [partyId, setPartyId] = useState('');
  const [type, setType] = useState('Bill Payment');
  const [refBillId, setRefBillId] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('UPI / PhonePe');
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setPartyType(presetPartyType);
    if (presetBill) {
      setPartyId(presetPartyType === 'Customer' ? presetBill.customerId : presetBill.supplierId);
      setType('Bill Payment');
      setRefBillId(presetBill.id);
      setAmount(String(presetBill.balance || ''));
    } else {
      const list = presetPartyType === 'Customer' ? customers : suppliers;
      setPartyId(list[0]?.id || '');
      setType('Advance');
      setRefBillId('');
      setAmount('');
    }
    setDate(getTodayISO());
    setNotes('');
  }, [isOpen, presetPartyType, presetBill, customers, suppliers]);

  const parties = partyType === 'Customer' ? customers : suppliers;
  const selectedParty = parties.find((p) => p.id === partyId);

  const pendingBills =
    partyType === 'Customer'
      ? sales.filter((s) => s.customerId === partyId && s.balance > 0)
      : purchases.filter((p) => p.supplierId === partyId && p.balance > 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    const amt = Number(amount) || 0;
    const chosenBill = pendingBills.find((b) => b.id === refBillId);
    const billLabel = type === 'Bill Payment' ? chosenBill?.invoiceNo || chosenBill?.billNo || '-' : '-';
    const billBal = Number(chosenBill?.balance || 0);
    const extra =
      type === 'Bill Payment' && chosenBill
        ? amt > billBal
          ? `\nBill: ${billLabel} (Bal: ${formatCurrency(billBal)})\nExcess ${formatCurrency(amt - billBal)} → ${partyType} Advance`
          : `\nBill: ${billLabel}\nNew Bill Balance: ${formatCurrency(Math.max(0, billBal - amt))}`
        : '';
    if (
      !window.confirm(
        `Confirm ${type}?\n\n${partyType}: ${selectedParty?.name || '-'}\nAmount: ${formatCurrency(amt)}\nMode: ${mode} • Date: ${formatDate(date)}${extra}`
      )
    ) {
      return;
    }
    recordPayment({
      partyType,
      partyId,
      partyName: selectedParty?.name || '',
      type,
      refBillId: type === 'Bill Payment' ? refBillId : '',
      refBillNo: billLabel,
      amount: amt,
      mode,
      date,
      notes,
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Advance / Payment">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          {['Customer', 'Supplier'].map((pt) => (
            <button
              key={pt}
              type="button"
              onClick={() => {
                setPartyType(pt);
                const first = (pt === 'Customer' ? customers : suppliers)[0];
                setPartyId(first?.id || '');
                setRefBillId('');
              }}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                partyType === pt ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'
              }`}
            >
              {pt}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{partyType}</label>
            <select
              value={partyId}
              onChange={(e) => {
                setPartyId(e.target.value);
                setRefBillId('');
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              required
            >
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="Bill Payment">Bill Payment</option>
              <option value="Advance">Advance</option>
            </select>
          </div>
        </div>

        {type === 'Bill Payment' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pending Bill</label>
            <select
              value={refBillId}
              onChange={(e) => {
                setRefBillId(e.target.value);
                const b = pendingBills.find((x) => x.id === e.target.value);
                if (b) setAmount(String(b.balance));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              required
            >
              <option value="">Select pending bill...</option>
              {pendingBills.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.invoiceNo || b.billNo} — Bal: {formatCurrency(b.balance)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
            <input
              type="number"
              min="1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums"
              required
            />
            {type === 'Bill Payment' &&
              refBillId &&
              Number(amount) >
                Number(pendingBills.find((b) => b.id === refBillId)?.balance || 0) && (
                <p className="text-[10px] font-bold text-[#266A15] mt-1">
                  +{' '}
                  {formatCurrency(
                    Number(amount) -
                      Number(pendingBills.find((b) => b.id === refBillId)?.balance || 0)
                  )}{' '}
                  excess will credit to {partyType} Advance
                </p>
              )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option>UPI / PhonePe</option>
              <option>Cash</option>
              <option>Bank Transfer</option>
              <option>NEFT / RTGS</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold"
          >
            Save Payment
          </button>
        </div>
      </form>
    </Modal>
  );
};
