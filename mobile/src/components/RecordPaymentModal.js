import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { X, ChevronDown } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters';
import { confirmAction } from '../utils/confirmAction';
import { DateField } from './DateField';
import { SelectPickerModal } from './SelectPickerModal';

export const RecordPaymentModal = ({
  visible,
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
  const [pickerType, setPickerType] = useState(null); // 'party' | 'bill' | 'mode'

  useEffect(() => {
    if (!visible) return;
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
  }, [visible, presetPartyType, presetBill]);

  const parties = partyType === 'Customer' ? customers : suppliers;
  const selectedParty = parties.find((p) => p.id === partyId);
  const pendingBills =
    partyType === 'Customer'
      ? sales.filter((s) => s.customerId === partyId && s.balance > 0)
      : purchases.filter((p) => p.supplierId === partyId && p.balance > 0);
  const selectedBill = pendingBills.find((b) => b.id === refBillId);

  const handleSave = async () => {
    const amt = Number(amount) || 0;
    if (!partyId || amt <= 0) return;
    const billLabel = type === 'Bill Payment' ? selectedBill?.invoiceNo || selectedBill?.billNo || '-' : '-';
    const billBal = Number(selectedBill?.balance || 0);
    const extraLines =
      type === 'Bill Payment' && selectedBill
        ? amt > billBal
          ? `\nBill: ${billLabel} (Bal: ${formatCurrency(billBal)})\nExcess ${formatCurrency(amt - billBal)} → ${partyType} Advance`
          : `\nBill: ${billLabel}\nNew Bill Balance: ${formatCurrency(Math.max(0, billBal - amt))}`
        : '';
    const ok = await confirmAction(
      `Confirm ${type}`,
      `${partyType}: ${selectedParty?.name || '-'}\nAmount: ${formatCurrency(amt)}\nMode: ${mode} • Date: ${formatDate(date)}${extraLines}`
    );
    if (!ok) return;
    await recordPayment({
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.head}>
            <Text style={styles.title}>Record Advance / Payment</Text>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.segRow}>
              {['Customer', 'Supplier'].map((pt) => (
                <TouchableOpacity
                  key={pt}
                  onPress={() => {
                    setPartyType(pt);
                    const first = (pt === 'Customer' ? customers : suppliers)[0];
                    setPartyId(first?.id || '');
                    setRefBillId('');
                  }}
                  style={[styles.segBtn, partyType === pt && styles.segBtnActive]}
                >
                  <Text style={[styles.segTxt, partyType === pt && styles.segTxtActive]}>{pt}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>{partyType}</Text>
            <TouchableOpacity onPress={() => setPickerType('party')} style={styles.selectBtn}>
              <Text style={styles.selectTxt}>{selectedParty?.name || `Select ${partyType}`}</Text>
              <ChevronDown size={16} color={COLORS.textMuted} />
            </TouchableOpacity>

            <View style={styles.segRow}>
              {['Bill Payment', 'Advance'].map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setType(t)}
                  style={[styles.segBtn, type === t && styles.segBtnActive]}
                >
                  <Text style={[styles.segTxt, type === t && styles.segTxtActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {type === 'Bill Payment' && (
              <>
                <Text style={styles.label}>Pending Bill</Text>
                <TouchableOpacity onPress={() => setPickerType('bill')} style={styles.selectBtn}>
                  <Text style={styles.selectTxt}>
                    {selectedBill
                      ? `${selectedBill.invoiceNo || selectedBill.billNo} (${formatCurrency(selectedBill.balance)})`
                      : 'Select pending bill...'}
                  </Text>
                  <ChevronDown size={16} color={COLORS.textMuted} />
                </TouchableOpacity>
              </>
            )}

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Amount (₹)</Text>
                <TextInput
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
                {type === 'Bill Payment' &&
                  selectedBill &&
                  Number(amount) > Number(selectedBill.balance || 0) && (
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: COLORS.greenDark, marginTop: 4 }}>
                      + {formatCurrency(Number(amount) - Number(selectedBill.balance || 0))} excess → {partyType} Advance
                    </Text>
                  )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Date</Text>
                <DateField value={date} onChange={setDate} />
              </View>
            </View>

            <Text style={styles.label}>Payment Mode</Text>
            <TouchableOpacity onPress={() => setPickerType('mode')} style={styles.selectBtn}>
              <Text style={styles.selectTxt}>{mode}</Text>
              <ChevronDown size={16} color={COLORS.textMuted} />
            </TouchableOpacity>

            <Text style={styles.label}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional note"
              placeholderTextColor={COLORS.textLight}
              style={styles.input}
            />
          </ScrollView>

          <View style={styles.foot}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelTxt}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveTxt}>Save Payment</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <SelectPickerModal
        visible={pickerType === 'party'}
        onClose={() => setPickerType(null)}
        title={`Select ${partyType}`}
        options={parties.map((p) => ({ value: p.id, label: p.name, sub: p.phone }))}
        onSelect={(val) => {
          setPartyId(val);
          setRefBillId('');
        }}
      />

      <SelectPickerModal
        visible={pickerType === 'bill'}
        onClose={() => setPickerType(null)}
        title="Select Pending Bill"
        options={pendingBills.map((b) => ({
          value: b.id,
          label: `${b.invoiceNo || b.billNo}`,
          sub: `Balance: ${formatCurrency(b.balance)}`,
        }))}
        onSelect={(val) => {
          setRefBillId(val);
          const b = pendingBills.find((x) => x.id === val);
          if (b) setAmount(String(b.balance));
        }}
      />

      <SelectPickerModal
        visible={pickerType === 'mode'}
        onClose={() => setPickerType(null)}
        title="Payment Mode"
        options={['UPI / PhonePe', 'Cash', 'Bank Transfer', 'NEFT / RTGS'].map((m) => ({
          value: m,
          label: m,
        }))}
        onSelect={setMode}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, maxHeight: '88%' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  body: { gap: 8, paddingBottom: 8 },
  segRow: { flexDirection: 'row', backgroundColor: '#F1F5F9', padding: 3, borderRadius: 10, gap: 4 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segBtnActive: { backgroundColor: '#FFFFFF', elevation: 1 },
  segTxt: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  segTxtActive: { color: COLORS.navy },
  label: { fontSize: 11.5, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  selectBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  selectTxt: { fontSize: 13, color: COLORS.text, fontWeight: '600' },
  row2: { flexDirection: 'row', gap: 10 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  foot: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelTxt: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.greenActive,
  },
  saveTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
});
