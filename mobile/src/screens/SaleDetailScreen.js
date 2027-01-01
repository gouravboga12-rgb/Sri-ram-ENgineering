import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {
  ArrowLeft,
  FileText,
  Plus,
  IndianRupee,
  Phone,
  MapPin,
  CreditCard,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, formatQtyUnit, getTodayISO, resolveItemUnit } from '../utils/formatters';
import { confirmAction } from '../utils/confirmAction';
import { StatusBadge } from '../components/StatusBadge';
import { DateField } from '../components/DateField';

const PAY_MODES = ['UPI / PhonePe', 'Cash', 'Bank Transfer'];

export const SaleDetailScreen = ({ route, navigation, onOpenInvoice }) => {
  const { saleId } = route.params || {};
  const { sales, customers, items, payments, recordPayment, showToast } = useApp();
  const sale = sales.find((s) => s.id === saleId);

  const [showPayForm, setShowPayForm] = useState(false);
  const [savingPay, setSavingPay] = useState(false);
  const [payForm, setPayForm] = useState({
    date: getTodayISO(),
    amount: '',
    mode: 'UPI / PhonePe',
    notes: '',
  });

  if (!sale) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTxt}>Sale not found.</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.emptyBtn}>
          <Text style={styles.emptyBtnTxt}>Back to Sales</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const customer = customers.find((c) => c.id === sale.customerId);
  const billPayments = payments.filter(
    (p) =>
      p.partyType === 'Customer' &&
      (p.refBillId === sale.id || p.refBillNo === sale.invoiceNo)
  );

  const handleAddInstallment = async () => {
    const amt = Number(payForm.amount) || 0;
    if (amt <= 0) {
      showToast('Enter a valid payment amount', 'error');
      return;
    }
    const curBal = Number(sale.balance || 0);
    const balLine =
      amt > curBal
        ? `Excess ${formatCurrency(amt - curBal)} → Customer Advance`
        : `New Balance Due: ${formatCurrency(Math.max(0, curBal - amt))}`;
    const ok = await confirmAction(
      `Confirm Partial / Bill Payment`,
      `Invoice: ${sale.invoiceNo}\nCustomer: ${sale.customerName}\nPayment Now: ${formatCurrency(amt)}\n${balLine}\nMode: ${payForm.mode} • Date: ${formatDate(payForm.date)}`
    );
    if (!ok) return;
    try {
      setSavingPay(true);
      await recordPayment({
        partyType: 'Customer',
        partyId: sale.customerId,
        partyName: sale.customerName,
        type: 'Bill Payment',
        refBillId: sale.id,
        refBillNo: sale.invoiceNo,
        amount: amt,
        mode: payForm.mode,
        date: payForm.date,
        notes: payForm.notes || 'Installment payment',
      });
      setPayForm({ date: getTodayISO(), amount: '', mode: 'UPI / PhonePe', notes: '' });
      setShowPayForm(false);
    } finally {
      setSavingPay(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Banner */}
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>
              {sale.invoiceNo}
            </Text>
            <Text style={styles.bannerSub} numberOfLines={1}>
              {sale.customerName} • {formatDate(sale.date)}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => onOpenInvoice(sale)} style={styles.invoiceBtn}>
          <FileText size={14} color={COLORS.green} />
          <Text style={styles.invoiceBtnTxt}>Invoice</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Customer & Status */}
        <View style={styles.card}>
          <View style={styles.partyTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.partyName}>{sale.customerName}</Text>
              {!!customer?.phone && (
                <View style={styles.metaRow}>
                  <Phone size={12} color={COLORS.textLight} />
                  <Text style={styles.metaTxt}>{customer.phone}</Text>
                </View>
              )}
              {!!customer?.address && (
                <View style={styles.metaRow}>
                  <MapPin size={12} color={COLORS.textLight} />
                  <Text style={styles.metaTxt} numberOfLines={2}>
                    {customer.address}
                  </Text>
                </View>
              )}
            </View>
            <StatusBadge status={sale.status} />
          </View>
        </View>

        {/* 4-Stat Payment Summary */}
        <View style={styles.statGrid}>
          <View style={[styles.statBox, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <Text style={styles.statLabel}>Bill Total</Text>
            <Text style={[styles.statVal, { color: COLORS.navy }]}>{formatCurrency(sale.total)}</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: COLORS.purpleSoftBg, borderColor: COLORS.purpleSoftBorder }]}>
            <Text style={styles.statLabel}>Advance Adj.</Text>
            <Text style={[styles.statVal, { color: COLORS.purpleText }]}>
              {formatCurrency(sale.advanceAdjusted)}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <Text style={styles.statLabel}>Total Paid</Text>
            <Text style={[styles.statVal, { color: COLORS.greenDark }]}>
              {formatCurrency(sale.paidAmount)}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }]}>
            <Text style={styles.statLabel}>Balance Due</Text>
            <Text style={[styles.statVal, { color: COLORS.roseText }]}>
              {formatCurrency(sale.balance)}
            </Text>
          </View>
        </View>

        {/* Quotation / Items Breakdown */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Quotation / Items ({(sale.items || []).length})
            </Text>
          </View>
          {(sale.items || []).map((item, idx) => (
            <View key={idx} style={[styles.itemRow, idx > 0 && styles.divider]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemSub}>
                  {formatQtyUnit(item.qty, resolveItemUnit(item, items))} × {formatCurrency(item.rate)}
                </Text>
              </View>
              <Text style={styles.itemTotal}>{formatCurrency(item.total)}</Text>
            </View>
          ))}
        </View>

        {/* Installment Payment Ledger */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.ledgerHeadLeft}>
              <CreditCard size={15} color={COLORS.green} />
              <Text style={styles.sectionTitle}>Payment Ledger ({billPayments.length})</Text>
            </View>
            {Number(sale.balance || 0) > 0 && !showPayForm && (
              <TouchableOpacity
                onPress={() => {
                  setPayForm({
                    date: getTodayISO(),
                    amount: String(sale.balance),
                    mode: 'UPI / PhonePe',
                    notes: '',
                  });
                  setShowPayForm(true);
                }}
                style={styles.addPayBtn}
              >
                <Plus size={13} color="#FFFFFF" />
                <Text style={styles.addPayBtnTxt}>Add Remaining Payment</Text>
              </TouchableOpacity>
            )}
          </View>

          {showPayForm && (
            <View style={styles.payFormBox}>
              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Amount (₹)</Text>
                  <TextInput
                    value={payForm.amount}
                    onChangeText={(v) => setPayForm((f) => ({ ...f, amount: v }))}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                  {Number(payForm.amount) > Number(sale.balance || 0) && (
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: COLORS.greenDark, marginTop: 4 }}>
                      + {formatCurrency(Number(payForm.amount) - Number(sale.balance || 0))} excess → Customer Advance
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Date</Text>
                  <DateField
                    value={payForm.date}
                    onChange={(d) => setPayForm((f) => ({ ...f, date: d }))}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Mode</Text>
              <View style={styles.modeRow}>
                {PAY_MODES.map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setPayForm((f) => ({ ...f, mode: m }))}
                    style={[styles.modePill, payForm.mode === m && styles.modePillActive]}
                  >
                    <Text
                      style={[
                        styles.modePillTxt,
                        payForm.mode === m && styles.modePillTxtActive,
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Notes</Text>
              <TextInput
                value={payForm.notes}
                onChangeText={(v) => setPayForm((f) => ({ ...f, notes: v }))}
                placeholder="Optional remarks"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />

              <View style={styles.formActions}>
                <TouchableOpacity onPress={() => setShowPayForm(false)} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnTxt}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={savingPay}
                  onPress={handleAddInstallment}
                  style={styles.savePayBtn}
                >
                  <IndianRupee size={13} color="#FFFFFF" />
                  <Text style={styles.savePayBtnTxt}>
                    {savingPay ? 'Saving...' : 'Save Payment'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {billPayments.map((p, idx) => (
            <View key={p.id} style={[styles.itemRow, idx > 0 && styles.divider]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>
                  {p.type === 'Advance' ? 'Surplus Advance Credit' : p.mode} • {formatDate(p.date)}
                </Text>
                <Text style={styles.itemSub}>{p.notes || 'Bill payment'}</Text>
              </View>
              <Text style={styles.payPositive}>+ {formatCurrency(p.amount)}</Text>
            </View>
          ))}

          {billPayments.length === 0 && (
            <Text style={styles.noPayTxt}>No payments recorded yet against this bill.</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  banner: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  bannerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    padding: 7,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  bannerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  bannerSub: { color: '#DBEAFE', fontSize: 11, marginTop: 1 },
  invoiceBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  invoiceBtnTxt: { color: COLORS.navy, fontSize: 12, fontWeight: '800' },
  body: { padding: 12, gap: 10, paddingBottom: 28 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  partyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  partyName: { fontSize: 13.5, fontWeight: '800', color: COLORS.navy, marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  metaTxt: { fontSize: 11.5, color: COLORS.textMuted, flex: 1 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: {
    width: '48.7%',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  statLabel: { fontSize: 10.5, fontWeight: '600', color: COLORS.textMuted },
  statVal: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  sectionHeader: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sectionHeaderRow: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  ledgerHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.navy },
  addPayBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addPayBtnTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  itemRow: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  itemName: { fontSize: 12.5, fontWeight: '700', color: COLORS.text },
  itemSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  itemTotal: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  payPositive: { fontSize: 13, fontWeight: '800', color: COLORS.greenDark },
  payFormBox: {
    padding: 13,
    backgroundColor: '#F0FDF4',
    borderBottomWidth: 1,
    borderBottomColor: '#BBF7D0',
    gap: 8,
  },
  row2: { flexDirection: 'row', gap: 10 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
    color: COLORS.text,
  },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modePillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  modePillTxt: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  modePillTxtActive: { color: '#FFFFFF' },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  cancelBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  cancelBtnTxt: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  savePayBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  savePayBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  noPayTxt: { textAlign: 'center', fontSize: 12, color: COLORS.textMuted, paddingVertical: 18 },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTxt: { fontSize: 14, color: COLORS.textMuted, marginBottom: 10 },
  emptyBtn: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: COLORS.navy, borderRadius: 8 },
  emptyBtnTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 },
});
