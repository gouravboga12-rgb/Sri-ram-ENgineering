import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
} from 'react-native';
import {
  Wallet,
  ArrowLeft,
  Plus,
  Download,
  FileSpreadsheet,
  Search,
  Edit3,
  Trash2,
  Check,
  Calendar,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters';
import { confirmAction } from '../utils/confirmAction';
import { DateField } from '../components/DateField';
import {
  buildTableReportHtml,
  exportCsvAndShare,
  exportHtmlToPdfAndShare,
} from '../utils/mobileExport';

const DATE_MODES = ['Today', 'Yesterday', 'This Week', 'This Month', 'Single', 'Custom', 'All'];
const QUICK_TAGS = ['Tea & Snacks', 'Auto / Transport', 'Loading / Coolie', 'Fuel / Petrol', 'Electricity / EB'];

export const PettyCashScreen = ({ navigation }) => {
  const { expenses, addExpense, updateExpense, deleteExpense, showToast } = useApp();
  const todayStr = getTodayISO();

  const [dateMode, setDateMode] = useState('This Month');
  const [singleDate, setSingleDate] = useState(todayStr);
  const [fromDate, setFromDate] = useState(`${todayStr.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(todayStr);
  const [search, setSearch] = useState('');
  const [view, setView] = useState('list'); // 'list' | 'form'

  const [editingId, setEditingId] = useState(null);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayStr);
  const [category, setCategory] = useState('Petty Cash');
  const [saving, setSaving] = useState(false);
  const [busyPdf, setBusyPdf] = useState(false);

  const dateBounds = useMemo(() => {
    const ref = new Date(todayStr + 'T00:00:00');
    if (dateMode === 'Today') return { start: todayStr, end: todayStr };
    if (dateMode === 'Yesterday') {
      const y = new Date(ref);
      y.setDate(ref.getDate() - 1);
      const yStr = y.toISOString().split('T')[0];
      return { start: yStr, end: yStr };
    }
    if (dateMode === 'This Week') {
      const w = new Date(ref);
      w.setDate(ref.getDate() - 7);
      return { start: w.toISOString().split('T')[0], end: todayStr };
    }
    if (dateMode === 'This Month') {
      return { start: `${todayStr.slice(0, 7)}-01`, end: todayStr };
    }
    if (dateMode === 'Single') return { start: singleDate, end: singleDate };
    if (dateMode === 'Custom') {
      return { start: fromDate || '2000-01-01', end: toDate || '2099-12-31' };
    }
    return { start: '2000-01-01', end: '2099-12-31' };
  }, [dateMode, singleDate, fromDate, toDate, todayStr]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      const d = e.date || '';
      if (d && (d < dateBounds.start || d > dateBounds.end)) return false;
      if (!q) return true;
      return (
        (e.description || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, dateBounds, search]);

  const periodTotal = filteredExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const todayTotal = expenses
    .filter((e) => e.date === todayStr)
    .reduce((s, e) => s + Number(e.amount || 0), 0);
  const monthTotal = expenses
    .filter((e) => (e.date || '').startsWith(todayStr.slice(0, 7)))
    .reduce((s, e) => s + Number(e.amount || 0), 0);

  const resetForm = () => {
    setEditingId(null);
    setDescription('');
    setAmount('');
    setDate(todayStr);
    setCategory('Petty Cash');
  };

  const openAddForm = () => {
    resetForm();
    setView('form');
  };

  const handleSave = async () => {
    const numAmt = Number(amount) || 0;
    if (!description.trim() || numAmt <= 0) {
      showToast('Enter particular expense details and amount', 'error');
      return;
    }
    const ok = await confirmAction(
      editingId ? 'Confirm Update Expense' : 'Confirm Petty Cash Expense',
      `Particular: ${description.trim()}\nAmount: ${formatCurrency(numAmt)}\nDate: ${formatDate(date || todayStr)}`
    );
    if (!ok) return;
    try {
      setSaving(true);
      const payload = {
        date: date || todayStr,
        category: category.trim() || 'Petty Cash',
        description: description.trim(),
        amount: numAmt,
      };
      if (editingId) {
        await updateExpense(editingId, payload);
      } else {
        await addExpense(payload);
      }
      resetForm();
      setView('list');
    } catch (err) {
      showToast(err?.message || 'Failed to save petty cash expense', 'error');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setDescription(item.description || '');
    setAmount(String(item.amount || ''));
    setDate(item.date || todayStr);
    setCategory(item.category || 'Petty Cash');
    setView('form');
  };

  const handleDownloadPdf = async () => {
    if (busyPdf) return;
    try {
      setBusyPdf(true);
      const html = buildTableReportHtml({
        title: 'Petty Cash (Daily Expenses)',
        subtitle: `Filter: ${dateMode}`,
        summaryCards: [
          { label: `${dateMode} Spent`, value: formatCurrency(periodTotal) },
          { label: 'Today Spent', value: formatCurrency(todayTotal) },
          { label: 'This Month Spent', value: formatCurrency(monthTotal) },
        ],
        headers: ['Date', 'Category', 'Particular Expense', 'Amount'],
        rows: filteredExpenses.map((e) => [
          formatDate(e.date),
          e.category || 'Petty Cash',
          e.description || '-',
          formatCurrency(e.amount),
        ]),
      });
      await exportHtmlToPdfAndShare(html, `Petty_Cash_${dateMode}.pdf`);
    } catch (err) {
      Alert.alert('PDF Error', err?.message || 'Could not generate PDF');
    } finally {
      setBusyPdf(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await exportCsvAndShare(
        `Petty_Cash_${dateMode}`,
        ['Date', 'Category', 'Particular Expense', 'Amount'],
        filteredExpenses.map((e) => [
          e.date,
          e.category || 'Petty Cash',
          e.description || '',
          e.amount,
        ])
      );
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Could not export CSV');
    }
  };

  // --- Sub-Page: Add / Edit Petty Cash Record ---
  if (view === 'form') {
    return (
      <View style={styles.root}>
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity
              onPress={() => {
                resetForm();
                setView('list');
              }}
              style={styles.backBtn}
            >
              <ArrowLeft size={19} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                {editingId ? 'Edit Petty Cash Record' : 'Add Petty Cash Record'}
              </Text>
              <Text style={styles.bannerSub} numberOfLines={1}>
                Record daily operating expense
              </Text>
            </View>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.formCard}>
            <View>
              <Text style={styles.label}>Particular Expense (Custom Description) *</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="e.g. Tea & snacks, auto fare, coolie, petrol, EB bill..."
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View style={styles.tagWrap}>
              {QUICK_TAGS.map((tag) => (
                <TouchableOpacity
                  key={tag}
                  onPress={() => {
                    setCategory(tag);
                    if (!description.trim()) setDescription(`${tag} - `);
                  }}
                  style={[styles.tagChip, category === tag && styles.tagChipActive]}
                >
                  <Text style={[styles.tagTxt, category === tag && styles.tagTxtActive]}>
                    + {tag}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Amount (₹) *</Text>
                <TextInput
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="numeric"
                  placeholder="e.g. 250"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Expense Date *</Text>
                <DateField value={date} onChange={setDate} />
              </View>
            </View>

            <View style={styles.formActions}>
              <TouchableOpacity
                onPress={() => {
                  resetForm();
                  setView('list');
                }}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                style={[styles.saveBtn, { flex: 1 }, saving && { opacity: 0.6 }]}
              >
                <Check size={15} color="#FFFFFF" />
                <Text style={styles.saveBtnTxt}>
                  {saving
                    ? 'Saving...'
                    : editingId
                    ? 'Update Expense'
                    : 'Save Petty Cash Expense'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // --- Main List View ---
  return (
    <View style={styles.root}>
      {/* Banner */}
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <Wallet size={21} color="#FFFFFF" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>
              Petty Cash
            </Text>
            <Text style={styles.bannerSub} numberOfLines={1}>
              Daily operating expenses
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={openAddForm} style={styles.addBtn}>
          <Plus size={14} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Add Record</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {/* Date Filter Pills */}
        <View style={styles.filterWrap}>
          {DATE_MODES.map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setDateMode(m)}
              style={[styles.filterPill, dateMode === m && styles.filterPillActive]}
            >
              {(m === 'Single' || m === 'Custom') && (
                <Calendar size={11} color={dateMode === m ? '#FFFFFF' : COLORS.textMuted} />
              )}
              <Text style={[styles.filterTxt, dateMode === m && styles.filterTxtActive]}>
                {m === 'Single' ? 'Pick Date' : m}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {dateMode === 'Single' && (
          <View style={styles.dateBox}>
            <Text style={styles.dateLbl}>Date:</Text>
            <DateField value={singleDate} onChange={setSingleDate} style={{ flex: 1 }} />
          </View>
        )}

        {dateMode === 'Custom' && (
          <View style={styles.dateBox}>
            <DateField value={fromDate} onChange={setFromDate} style={{ flex: 1 }} />
            <Text style={styles.dateTo}>to</Text>
            <DateField value={toDate} onChange={setToDate} style={{ flex: 1 }} />
          </View>
        )}

        {/* Summary Cards */}
        <View style={styles.summaryRow}>
          <View style={[styles.sumBox, { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }]}>
            <Text style={styles.sumLbl} numberOfLines={1}>{dateMode} Spent</Text>
            <Text style={[styles.sumVal, { color: COLORS.roseText }]} numberOfLines={1}>
              {formatCurrency(periodTotal)}
            </Text>
            <Text style={styles.sumSub}>{filteredExpenses.length} entries</Text>
          </View>
          <View style={[styles.sumBox, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <Text style={styles.sumLbl} numberOfLines={1}>Today Spent</Text>
            <Text style={[styles.sumVal, { color: COLORS.navy }]} numberOfLines={1}>
              {formatCurrency(todayTotal)}
            </Text>
            <Text style={styles.sumSub}>{formatDate(todayStr)}</Text>
          </View>
          <View style={[styles.sumBox, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <Text style={styles.sumLbl} numberOfLines={1}>Month Total</Text>
            <Text style={[styles.sumVal, { color: COLORS.greenDark }]} numberOfLines={1}>
              {formatCurrency(monthTotal)}
            </Text>
            <Text style={styles.sumSub}>P&L synced</Text>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <Search size={15} color={COLORS.textLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search expense details or category..."
            placeholderTextColor={COLORS.textLight}
            style={styles.searchInput}
          />
        </View>

        {/* Ledger List */}
        <View style={styles.listCard}>
          <View style={styles.listHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.listHeadTxt} numberOfLines={1}>
                Petty Cash Entries ({filteredExpenses.length})
              </Text>
              <Text style={styles.listHeadSub}>Synced with P&L</Text>
            </View>
            <View style={styles.actionBtns}>
              <TouchableOpacity onPress={handleDownloadPdf} disabled={busyPdf} style={styles.pdfBtn}>
                <Download size={12} color={COLORS.roseText} />
                <Text style={styles.pdfBtnTxt}>{busyPdf ? '...' : 'PDF'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleExportCsv} style={styles.excelBtn}>
                <FileSpreadsheet size={12} color="#FFFFFF" />
                <Text style={styles.excelBtnTxt}>Excel</Text>
              </TouchableOpacity>
            </View>
          </View>
          {filteredExpenses.map((exp, idx) => (
            <View key={exp.id} style={[styles.expRow, idx > 0 && styles.divider]}>
              <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                <Text style={styles.expDesc}>{exp.description || exp.category}</Text>
                <Text style={styles.expMeta}>
                  {formatDate(exp.date)} • {exp.category || 'Petty Cash'}
                </Text>
              </View>
              <View style={styles.expRight}>
                <Text style={styles.expAmt}>{formatCurrency(exp.amount)}</Text>
                <TouchableOpacity onPress={() => startEdit(exp)} style={styles.iconBtn}>
                  <Edit3 size={14} color={COLORS.navy} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert(
                      'Delete Expense',
                      `Delete "${exp.description || exp.category}" (${formatCurrency(exp.amount)})?`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => deleteExpense(exp.id) },
                      ]
                    )
                  }
                  style={styles.iconBtn}
                >
                  <Trash2 size={14} color={COLORS.roseText} />
                </TouchableOpacity>
              </View>
            </View>
          ))}
          {filteredExpenses.length === 0 && (
            <Text style={styles.emptyTxt}>No petty cash expenses in this date filter.</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  banner: {
    backgroundColor: COLORS.navyDark,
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
    backgroundColor: COLORS.greenActive,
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
  actionBtns: { flexDirection: 'row', gap: 6, flexShrink: 0 },
  pdfBtn: {
    backgroundColor: COLORS.roseSoftBg,
    borderWidth: 1,
    borderColor: COLORS.roseSoftBorder,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  pdfBtnTxt: { color: COLORS.roseText, fontSize: 11, fontWeight: '800' },
  excelBtn: {
    backgroundColor: COLORS.greenActive,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  excelBtnTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  body: { padding: 12, gap: 10, paddingBottom: 28 },
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterPillActive: { backgroundColor: COLORS.greenActive, borderColor: COLORS.greenActive },
  filterTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.textMuted },
  filterTxtActive: { color: '#FFFFFF' },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateLbl: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  dateTo: { fontSize: 11.5, color: COLORS.textMuted },
  summaryRow: { flexDirection: 'row', gap: 8 },
  sumBox: { flex: 1, padding: 10, borderRadius: 12, borderWidth: 1 },
  sumLbl: { fontSize: 10.5, fontWeight: '700', color: COLORS.textMuted },
  sumVal: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  sumSub: { fontSize: 10, color: COLORS.textLight, marginTop: 1 },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 9,
  },
  formHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  formTitle: { fontSize: 13, fontWeight: '800', color: COLORS.navy },
  cancelEditTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.roseText },
  label: { fontSize: 11.5, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: '#FFFFFF',
  },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tagChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tagChipActive: { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.navy },
  tagTxt: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  tagTxtActive: { color: COLORS.navy },
  row2: { flexDirection: 'row', gap: 8 },
  formActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  cancelBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: '#FFFFFF',
  },
  cancelBtnTxt: { fontSize: 12.5, fontWeight: '700', color: COLORS.textMuted },
  saveBtn: {
    backgroundColor: COLORS.greenActive,
    borderRadius: 11,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveBtnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: COLORS.text, padding: 0 },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  listHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  listHeadTxt: { fontSize: 12.5, fontWeight: '800', color: COLORS.navy },
  listHeadSub: { fontSize: 10.5, color: COLORS.textMuted, marginTop: 1 },
  expRow: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  expDesc: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  expMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  expRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  expAmt: { fontSize: 13, fontWeight: '800', color: COLORS.roseText },
  iconBtn: { padding: 4 },
  emptyTxt: { textAlign: 'center', padding: 24, fontSize: 12, color: COLORS.textMuted },
});
