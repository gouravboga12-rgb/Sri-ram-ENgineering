import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  StyleSheet,
} from 'react-native';
import { TrendingUp, Plus, Trash2, ArrowLeft, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import {
  computeTradingProfit,
  formatCurrency,
  formatDate,
  getTodayISO,
  isWithinDatePreset,
} from '../utils/formatters';
import { confirmAction } from '../utils/confirmAction';
import { DateField } from '../components/DateField';

const PRESETS = ['Today', 'This Week', 'This Month', 'All'];

export const ProfitLossScreen = ({ navigation }) => {
  const { sales, purchases, expenses, items, addExpense, deleteExpense, showToast } = useApp();
  const [preset, setPreset] = useState('This Month');
  const [expOpen, setExpOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expForm, setExpForm] = useState({
    date: getTodayISO(),
    category: 'Transport & Loading',
    description: '',
    amount: '',
  });

  const fSales = useMemo(
    () => sales.filter((s) => isWithinDatePreset(s.date, preset)),
    [sales, preset]
  );
  const fPurchases = useMemo(
    () => purchases.filter((p) => isWithinDatePreset(p.date, preset)),
    [purchases, preset]
  );
  const fExpenses = useMemo(
    () => expenses.filter((e) => isWithinDatePreset(e.date, preset)),
    [expenses, preset]
  );

  const {
    revenue,
    soldGoodsCost,
    grossProfit,
    marginPct,
    operatingExpenses: totalExpenses,
    netProfit,
    inventoryValue,
  } = computeTradingProfit(fSales, items, fExpenses);
  const totalPurchased = fPurchases.reduce((s, x) => s + Number(x.total || 0), 0);
  const custDue = fSales.reduce((s, x) => s + Number(x.balance || 0), 0);
  const supDue = fPurchases.reduce((s, x) => s + Number(x.balance || 0), 0);

  const handleAddExpense = async () => {
    if (!(Number(expForm.amount) > 0) || !expForm.category.trim() || !expForm.description.trim()) {
      showToast('Please enter category, description and amount', 'error');
      return;
    }
    const ok = await confirmAction(
      'Confirm Record Expense',
      `Category: ${expForm.category.trim()}\nDescription: ${expForm.description.trim()}\nAmount: ${formatCurrency(expForm.amount)}\nDate: ${formatDate(expForm.date)}`
    );
    if (!ok) return;
    try {
      setSaving(true);
      await addExpense(expForm);
      setExpForm({
        date: getTodayISO(),
        category: 'Transport & Loading',
        description: '',
        amount: '',
      });
      setExpOpen(false);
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
          <TrendingUp size={21} color="#FFFFFF" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>Profit & Loss</Text>
            <Text style={styles.bannerSub} numberOfLines={1}>Sales, COGS & operating expenses</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => setExpOpen(true)} style={styles.addBtn}>
          <Plus size={14} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Add Expense</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.presetRow}>
          {PRESETS.map((p) => (
            <TouchableOpacity
              key={p}
              onPress={() => setPreset(p)}
              style={[styles.presetPill, preset === p && styles.presetPillActive]}
            >
              <Text style={[styles.presetTxt, preset === p && styles.presetTxtActive]}>
                {p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Trading P&L Statement Card */}
        <View style={styles.plCard}>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: COLORS.navy, marginBottom: 4 }}>
            Trading Profit & Loss (Actual Profit on Sold Goods)
          </Text>
          <View style={styles.plRow}>
            <Text style={styles.plLbl}>Total Sales Revenue ({fSales.length} inv.)</Text>
            <Text style={styles.plVal}>{formatCurrency(revenue)}</Text>
          </View>
          <View style={styles.plRow}>
            <Text style={styles.plLbl}>Less: Cost of Sold Items</Text>
            <Text style={[styles.plVal, { color: COLORS.roseText }]}>
              - {formatCurrency(soldGoodsCost)}
            </Text>
          </View>
          <View style={[styles.plRow, styles.plDivider]}>
            <Text style={styles.plBoldLbl}>Gross Trading Profit ({marginPct}%)</Text>
            <Text style={[styles.plBoldVal, { color: COLORS.navy }]}>
              {formatCurrency(grossProfit)}
            </Text>
          </View>
          <View style={styles.plRow}>
            <Text style={styles.plLbl}>Less: Operating Expenses (Petty Cash)</Text>
            <Text style={[styles.plVal, { color: COLORS.roseText }]}>
              - {formatCurrency(totalExpenses)}
            </Text>
          </View>
          <View style={[styles.plRow, styles.plTotalDivider]}>
            <Text style={styles.plNetLbl}>Net Profit / Loss</Text>
            <Text
              style={[
                styles.plNetVal,
                { color: netProfit >= 0 ? COLORS.green : COLORS.roseText },
              ]}
            >
              {formatCurrency(netProfit)}
            </Text>
          </View>
        </View>

        {/* Stock & Cash Position Summary */}
        <View style={styles.plCard}>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: COLORS.navy, marginBottom: 4 }}>
            Stock & Cash Position
          </Text>
          <View style={styles.plRow}>
            <Text style={styles.plLbl}>Stock Purchased ({fPurchases.length} bills)</Text>
            <Text style={styles.plVal}>{formatCurrency(totalPurchased)}</Text>
          </View>
          <View style={styles.plRow}>
            <Text style={styles.plLbl}>Unsold Inventory Value</Text>
            <Text style={[styles.plVal, { color: COLORS.navy }]}>
              {formatCurrency(inventoryValue)}
            </Text>
          </View>
          <View style={styles.plRow}>
            <Text style={styles.plLbl}>Customer Pending Due (To Receive)</Text>
            <Text style={[styles.plVal, { color: COLORS.greenDark }]}>
              {formatCurrency(custDue)}
            </Text>
          </View>
          <View style={styles.plRow}>
            <Text style={styles.plLbl}>Supplier Pending Due (To Pay)</Text>
            <Text style={[styles.plVal, { color: COLORS.roseText }]}>
              {formatCurrency(supDue)}
            </Text>
          </View>
        </View>

        {/* Expenses List */}
        <View style={styles.expCard}>
          <View style={styles.expHead}>
            <Text style={styles.expHeadTxt}>Recorded Expenses ({fExpenses.length})</Text>
          </View>
          {fExpenses.map((exp, idx) => (
            <View key={exp.id} style={[styles.expRow, idx > 0 && styles.rowDivider]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.expCat}>{exp.category}</Text>
                <Text style={styles.expSub}>
                  {formatDate(exp.date)} • {exp.description}
                </Text>
              </View>
              <View style={styles.expRight}>
                <Text style={styles.expAmt}>{formatCurrency(exp.amount)}</Text>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert('Delete Expense', `Delete "${exp.category}" expense?`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteExpense(exp.id) },
                    ])
                  }
                  style={{ padding: 4 }}
                >
                  <Trash2 size={14} color={COLORS.roseText} />
                </TouchableOpacity>
              </View>
            </View>
          ))}
          {fExpenses.length === 0 && (
            <Text style={styles.emptyTxt}>No expenses recorded in this period.</Text>
          )}
        </View>
      </ScrollView>

      {/* Add Expense Modal */}
      <Modal
        visible={expOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setExpOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Record Business Expense</Text>
              <TouchableOpacity onPress={() => setExpOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Date</Text>
                <DateField
                  value={expForm.date}
                  onChange={(d) => setExpForm((f) => ({ ...f, date: d }))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Amount (₹) *</Text>
                <TextInput
                  value={expForm.amount}
                  onChangeText={(v) => setExpForm((f) => ({ ...f, amount: v }))}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>
            </View>

            <View>
              <Text style={styles.label}>Category *</Text>
              <TextInput
                value={expForm.category}
                onChangeText={(v) => setExpForm((f) => ({ ...f, category: v }))}
                placeholder="e.g. Transport & Loading"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View>
              <Text style={styles.label}>Description *</Text>
              <TextInput
                value={expForm.description}
                onChangeText={(v) => setExpForm((f) => ({ ...f, description: v }))}
                placeholder="Expense details..."
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setExpOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                onPress={handleAddExpense}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnTxt}>
                  {saving ? 'Saving...' : 'Save Expense'}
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
    paddingHorizontal: 11,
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
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  presetPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  presetPillActive: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  presetTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.textMuted },
  presetTxtActive: { color: '#FFFFFF' },
  plCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  plRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  plLbl: { fontSize: 13, color: COLORS.textMuted, fontWeight: '500' },
  plVal: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  plDivider: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 9 },
  plBoldLbl: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  plBoldVal: { fontSize: 13.5, fontWeight: '800' },
  plTotalDivider: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10 },
  plNetLbl: { fontSize: 14.5, fontWeight: '800', color: COLORS.text },
  plNetVal: { fontSize: 15.5, fontWeight: '800' },
  expCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  expHead: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  expHeadTxt: { fontSize: 12.5, fontWeight: '800', color: COLORS.text },
  expRow: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  expCat: { fontSize: 12.5, fontWeight: '700', color: COLORS.text },
  expSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  expRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  expAmt: { fontSize: 12.5, fontWeight: '800', color: COLORS.roseText },
  emptyTxt: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: 22 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 11,
  },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
  },
  modalTitle: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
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
});
