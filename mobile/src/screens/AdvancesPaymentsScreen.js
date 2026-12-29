import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  StyleSheet,
} from 'react-native';
import { HandCoins, Plus, Trash2, ArrowLeft, Edit3, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, compareNewestFirst } from '../utils/formatters';
import { confirmAction } from '../utils/confirmAction';
import { DateField } from '../components/DateField';

const MODES = ['Cash', 'UPI / PhonePe', 'Bank Transfer', 'NEFT / RTGS', 'Opening / Manual'];

export const AdvancesPaymentsScreen = ({ navigation, onOpenRecordPayment }) => {
  const { payments, customers, suppliers, updatePayment, deletePayment } = useApp();
  const [tab, setTab] = useState('All');
  const [editingPay, setEditingPay] = useState(null);
  const [editForm, setEditForm] = useState({ amount: '', date: '', mode: 'Cash', notes: '' });
  const [saving, setSaving] = useState(false);

  const custAdvances = customers.reduce((s, c) => s + Number(c.advanceBalance || 0), 0);
  const supAdvances = suppliers.reduce((s, sup) => s + Number(sup.advancePaid || 0), 0);

  const filtered = payments
    .filter((p) => (tab === 'All' ? true : p.partyType === tab))
    .slice()
    .sort(compareNewestFirst);

  const openEdit = (p) => {
    setEditingPay(p);
    setEditForm({
      amount: String(p.amount ?? ''),
      date: p.date || '',
      mode: p.mode || 'Cash',
      notes: p.notes || '',
    });
  };

  const handleSaveEdit = async () => {
    if (!editingPay || saving) return;
    const amt = Number(editForm.amount) || 0;
    const ok = await confirmAction(
      'Confirm Update Payment',
      `${editingPay.partyType}: ${editingPay.partyName}\nType: ${editingPay.type}\nNew Amount: ${formatCurrency(amt)}\nMode: ${editForm.mode} • Date: ${formatDate(editForm.date)}`
    );
    if (!ok) return;
    try {
      setSaving(true);
      await updatePayment(editingPay.id, {
        amount: Number(editForm.amount) || 0,
        date: editForm.date,
        mode: editForm.mode,
        notes: editForm.notes,
      });
      setEditingPay(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <HandCoins size={21} color="#FFFFFF" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>Advances & Payments</Text>
            <Text style={styles.bannerSub} numberOfLines={1}>Track advances, part & full settlements</Text>
          </View>
        </View>
        <TouchableOpacity onPress={onOpenRecordPayment} style={styles.addBtn}>
          <Plus size={14} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Record</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.statRow}>
          <View style={[styles.statBox, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <Text style={styles.statLbl}>Customer Advances Held</Text>
            <Text style={[styles.statVal, { color: COLORS.greenDark }]}>
              {formatCurrency(custAdvances)}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <Text style={styles.statLbl}>Advances Paid to Suppliers</Text>
            <Text style={[styles.statVal, { color: COLORS.navy }]}>
              {formatCurrency(supAdvances)}
            </Text>
          </View>
        </View>

        <View style={styles.tabRow}>
          {['All', 'Customer', 'Supplier'].map((t) => (
            <TouchableOpacity
              key={t}
              onPress={() => setTab(t)}
              style={[styles.tabPill, tab === t && styles.tabPillActive]}
            >
              <Text style={[styles.tabTxt, tab === t && styles.tabTxtActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.listCard}>
          {filtered.map((p, idx) => (
            <View key={p.id} style={[styles.row, idx > 0 && styles.divider]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={styles.topRow}>
                  <Text style={styles.partyName}>{p.partyName}</Text>
                  <View
                    style={[
                      styles.typeBadge,
                      p.type === 'Advance'
                        ? { backgroundColor: COLORS.purpleSoftBg }
                        : { backgroundColor: COLORS.greenSoftBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeBadgeTxt,
                        { color: p.type === 'Advance' ? COLORS.purpleText : COLORS.greenDark },
                      ]}
                    >
                      {p.type}
                    </Text>
                  </View>
                </View>
                <Text style={styles.subTxt}>
                  {formatDate(p.date)} • {p.mode}
                  {p.refBillNo && p.refBillNo !== '-' ? ` • Ref: ${p.refBillNo}` : ''}
                </Text>
                {!!p.notes && (
                  <Text style={styles.noteTxt} numberOfLines={1}>
                    {p.notes}
                  </Text>
                )}
              </View>

              <View style={styles.rightRow}>
                <Text style={styles.amtTxt}>{formatCurrency(p.amount)}</Text>
                <TouchableOpacity onPress={() => openEdit(p)} style={styles.actBtn}>
                  <Edit3 size={15} color={COLORS.navy} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert(
                      'Delete Payment',
                      `Delete this ${p.type} of ${formatCurrency(p.amount)}? This will reverse the balance and mark it Deleted by Admin in Transaction History.`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => deletePayment(p.id),
                        },
                      ]
                    )
                  }
                  style={styles.actBtn}
                >
                  <Trash2 size={15} color={COLORS.roseText} />
                </TouchableOpacity>
              </View>
            </View>
          ))}
          {filtered.length === 0 && (
            <Text style={styles.emptyTxt}>No payment records found.</Text>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(editingPay)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingPay(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                Edit {editingPay?.type || 'Payment'} ({editingPay?.partyName || ''})
              </Text>
              <TouchableOpacity onPress={() => setEditingPay(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Amount (₹)</Text>
                <TextInput
                  value={editForm.amount}
                  onChangeText={(v) => setEditForm((f) => ({ ...f, amount: v }))}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Date</Text>
                <DateField
                  value={editForm.date}
                  onChange={(d) => setEditForm((f) => ({ ...f, date: d }))}
                />
              </View>
            </View>

            <Text style={styles.label}>Mode</Text>
            <View style={styles.modeRow}>
              {MODES.map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setEditForm((f) => ({ ...f, mode: m }))}
                  style={[styles.modePill, editForm.mode === m && styles.modePillActive]}
                >
                  <Text
                    style={[
                      styles.modePillTxt,
                      editForm.mode === m && styles.modePillTxtActive,
                    ]}
                  >
                    {m}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Notes</Text>
            <TextInput
              value={editForm.notes}
              onChangeText={(v) => setEditForm((f) => ({ ...f, notes: v }))}
              style={styles.input}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setEditingPay(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                onPress={handleSaveEdit}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnTxt}>
                  {saving ? 'Updating...' : 'Save & Sync Ledgers'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    gap: 8,
  },
  bannerLeft: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  backBtn: { padding: 7, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.16)' },
  bannerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  bannerSub: { color: '#DBEAFE', fontSize: 11, marginTop: 1 },
  addBtn: {
    flexShrink: 0,
    backgroundColor: COLORS.greenBright,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  addBtnTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  body: { padding: 12, gap: 10, paddingBottom: 28 },
  statRow: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, padding: 11, borderRadius: 12, borderWidth: 1 },
  statLbl: { fontSize: 10.5, fontWeight: '600', color: COLORS.textMuted },
  statVal: { fontSize: 15, fontWeight: '800', marginTop: 3 },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabPillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  tabTxt: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  tabTxtActive: { color: '#FFFFFF' },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  row: {
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  partyName: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  typeBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 },
  typeBadgeTxt: { fontSize: 10, fontWeight: '700' },
  subTxt: { fontSize: 11, color: COLORS.textMuted, marginTop: 3 },
  noteTxt: { fontSize: 10.5, color: COLORS.textLight, marginTop: 2 },
  rightRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  amtTxt: { fontSize: 13.5, fontWeight: '800', color: COLORS.text },
  actBtn: { padding: 5 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 10 },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
  },
  modalTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.navy, flex: 1, paddingRight: 8 },
  row2: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 11.5, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: '#FFFFFF',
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
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  cancelBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  cancelBtnTxt: { fontSize: 12.5, fontWeight: '600', color: COLORS.textMuted },
  saveBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  saveBtnTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  emptyTxt: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: 24 },
});
