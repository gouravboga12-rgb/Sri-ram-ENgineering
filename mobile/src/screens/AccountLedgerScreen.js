import React, { useState } from 'react';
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
  BookOpen,
  Plus,
  Search,
  Phone,
  MapPin,
  IndianRupee,
  History,
  Trash2,
  Edit3,
  Download,
  ArrowLeft,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters';
import { confirmAction } from '../utils/confirmAction';
import { DateField } from '../components/DateField';
import { buildTableReportHtml, exportHtmlToPdfAndShare } from '../utils/mobileExport';

const PAY_MODES = ['Cash', 'UPI / PhonePe', 'Bank Transfer'];

export const AccountLedgerScreen = ({ navigation }) => {
  const {
    accountEntries = [],
    saveAccountEntry,
    recordAccountInstallment,
    deleteAccountEntry,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [view, setView] = useState('list'); // 'list' | 'add' | 'pay' | 'ledger'
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyPdf, setBusyPdf] = useState(false);

  const [entryForm, setEntryForm] = useState({
    personName: '',
    amountTaken: '',
    date: getTodayISO(),
    phone: '',
    address: '',
    notes: '',
  });

  const [payForm, setPayForm] = useState({
    date: getTodayISO(),
    amount: '',
    mode: 'Cash',
    notes: '',
  });

  const getPaidTotal = (entry) =>
    (entry.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const totalTaken = accountEntries.reduce((s, e) => s + Number(e.amountTaken || 0), 0);
  const totalPaid = accountEntries.reduce((s, e) => s + getPaidTotal(e), 0);
  const totalRemaining = Math.max(0, totalTaken - totalPaid);

  const filtered = accountEntries.filter(
    (e) =>
      (e.personName || '').toLowerCase().includes(search.toLowerCase()) ||
      (e.address && e.address.toLowerCase().includes(search.toLowerCase())) ||
      (e.phone && e.phone.includes(search))
  );

  const selectedEntry = accountEntries.find((e) => e.id === selectedId) || null;

  const resetEntryForm = () => {
    setEditingId(null);
    setEntryForm({
      personName: '',
      amountTaken: '',
      date: getTodayISO(),
      phone: '',
      address: '',
      notes: '',
    });
  };

  const openAddForm = () => {
    resetEntryForm();
    setView('add');
  };

  const openEditForm = (entry) => {
    setEditingId(entry.id);
    setEntryForm({
      personName: entry.personName || '',
      amountTaken: String(entry.amountTaken ?? ''),
      date: entry.date || getTodayISO(),
      phone: entry.phone || '',
      address: entry.address || '',
      notes: entry.notes || '',
    });
    setView('add');
  };

  const handleExportPdf = async (entry) => {
    if (!entry || busyPdf) return;
    try {
      setBusyPdf(true);
      const paid = getPaidTotal(entry);
      const remaining = Math.max(0, Number(entry.amountTaken || 0) - paid);
      const status = remaining === 0 ? 'Settled' : 'Active';
      const subtitleParts = [`Date Taken: ${formatDate(entry.date)}`];
      if (entry.phone) subtitleParts.push(entry.phone);
      if (entry.address) subtitleParts.push(entry.address);
      const html = buildTableReportHtml({
        title: `Account Ledger — ${entry.personName}`,
        subtitle: subtitleParts.join(' • '),
        summaryCards: [
          { label: 'Amount Taken', value: formatCurrency(entry.amountTaken) },
          { label: 'Total Paid', value: formatCurrency(paid) },
          { label: 'Remaining', value: formatCurrency(remaining) },
          { label: 'Status', value: status },
        ],
        headers: ['Date', 'Mode', 'Notes', 'Amount'],
        rows:
          (entry.payments || []).length > 0
            ? (entry.payments || []).map((p) => [
                formatDate(p.date),
                p.mode || 'Cash',
                p.notes || '-',
                formatCurrency(p.amount),
              ])
            : [['-', '-', 'No installment payments recorded yet.', formatCurrency(0)]],
      });
      await exportHtmlToPdfAndShare(html, `Account_Ledger_${entry.personName}.pdf`);
    } catch (err) {
      Alert.alert('PDF Error', err?.message || 'Could not generate account ledger PDF');
    } finally {
      setBusyPdf(false);
    }
  };

  const handleCreateEntry = async () => {
    const trimmedName = entryForm.personName.trim();
    if (!trimmedName || !(Number(entryForm.amountTaken) > 0)) {
      showToast('Person Name and Amount Taken are required', 'error');
      return;
    }
    const isDuplicate = accountEntries.some(
      (en) =>
        en.id !== editingId &&
        String(en.personName || '').trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDuplicate) {
      Alert.alert(
        'Duplicate Name',
        'A record with this name has already been saved. Please use another name.'
      );
      return;
    }
    const ok = await confirmAction(
      editingId ? 'Confirm Update Entry' : 'Confirm Account Entry',
      `Person: ${trimmedName}\nAmount Taken: ${formatCurrency(entryForm.amountTaken)}\nDate: ${formatDate(entryForm.date)}`
    );
    if (!ok) return;
    const existing = editingId ? accountEntries.find((en) => en.id === editingId) : null;
    try {
      setSaving(true);
      await saveAccountEntry({
        ...(existing || {}),
        ...entryForm,
        id: editingId || undefined,
        personName: trimmedName,
      });
      resetEntryForm();
      setView('list');
    } catch (err) {
      Alert.alert('Save Failed', err?.message || 'Could not save account entry');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!selectedEntry) return;
    const amt = Number(payForm.amount) || 0;
    if (!(amt > 0)) {
      showToast('Enter a valid amount', 'error');
      return;
    }
    const curRemaining = Math.max(0, Number(selectedEntry.amountTaken || 0) - getPaidTotal(selectedEntry));
    const ok = await confirmAction(
      'Confirm Ledger Payment',
      `Person: ${selectedEntry.personName}\nPaid Now: ${formatCurrency(amt)}\nRemaining After Payment: ${formatCurrency(Math.max(0, curRemaining - amt))}\nMode: ${payForm.mode} • Date: ${formatDate(payForm.date)}`
    );
    if (!ok) return;
    try {
      setSaving(true);
      await recordAccountInstallment(selectedEntry.id, payForm);
      setPayForm({ date: getTodayISO(), amount: '', mode: 'Cash', notes: '' });
      setView('ledger');
    } finally {
      setSaving(false);
    }
  };

  // --- Sub-Page: Add New Entry ---
  if (view === 'add') {
    return (
      <View style={styles.root}>
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity
              onPress={() => {
                resetEntryForm();
                setView('list');
              }}
              style={styles.backBtn}
            >
              <ArrowLeft size={19} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                {editingId ? 'Edit Account Entry' : 'Add Account Entry'}
              </Text>
              <Text style={styles.bannerSub} numberOfLines={1}>Record party credit details</Text>
            </View>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.formCard}>
            <View>
              <Text style={styles.label}>Person Name *</Text>
              <TextInput
                value={entryForm.personName}
                onChangeText={(v) => setEntryForm((f) => ({ ...f, personName: v }))}
                placeholder="e.g. Srinivas Rao"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Amount Taken (₹) *</Text>
                <TextInput
                  value={entryForm.amountTaken}
                  onChangeText={(v) => setEntryForm((f) => ({ ...f, amountTaken: v }))}
                  keyboardType="numeric"
                  placeholder="200000"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Date *</Text>
                <DateField
                  value={entryForm.date}
                  onChange={(d) => setEntryForm((f) => ({ ...f, date: d }))}
                />
              </View>
            </View>

            <View>
              <Text style={styles.label}>Phone Number (Optional)</Text>
              <TextInput
                value={entryForm.phone}
                onChangeText={(v) => setEntryForm((f) => ({ ...f, phone: v }))}
                keyboardType="phone-pad"
                placeholder="Optional"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View>
              <Text style={styles.label}>Address</Text>
              <TextInput
                value={entryForm.address}
                onChangeText={(v) => setEntryForm((f) => ({ ...f, address: v }))}
                placeholder="Village / Town / Street"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View>
              <Text style={styles.label}>Notes</Text>
              <TextInput
                value={entryForm.notes}
                onChangeText={(v) => setEntryForm((f) => ({ ...f, notes: v }))}
                placeholder="Optional remarks"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View style={styles.formActions}>
              <TouchableOpacity
                onPress={() => {
                  resetEntryForm();
                  setView('list');
                }}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                onPress={handleCreateEntry}
                style={styles.saveNavyBtn}
              >
                <Text style={styles.saveBtnTxt}>
                  {saving ? 'Saving...' : editingId ? 'Update Entry' : 'Save Entry'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // --- Sub-Page: Record Installment Payment ---
  if (view === 'pay' && selectedEntry) {
    const paid = getPaidTotal(selectedEntry);
    const remaining = Math.max(0, Number(selectedEntry.amountTaken || 0) - paid);
    return (
      <View style={styles.root}>
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity onPress={() => setView('list')} style={styles.backBtn}>
              <ArrowLeft size={19} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>Record Payment</Text>
              <Text style={styles.bannerSub} numberOfLines={1}>
                {selectedEntry.personName} • Remaining: {formatCurrency(remaining)}
              </Text>
            </View>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.formCard}>
            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Amount (₹) *</Text>
                <TextInput
                  value={payForm.amount}
                  onChangeText={(v) => setPayForm((f) => ({ ...f, amount: v }))}
                  keyboardType="numeric"
                  placeholder="10000"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Date *</Text>
                <DateField
                  value={payForm.date}
                  onChange={(d) => setPayForm((f) => ({ ...f, date: d }))}
                />
              </View>
            </View>

            <View>
              <Text style={styles.label}>Payment Mode</Text>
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
            </View>

            <View>
              <Text style={styles.label}>Notes</Text>
              <TextInput
                value={payForm.notes}
                onChangeText={(v) => setPayForm((f) => ({ ...f, notes: v }))}
                placeholder="e.g. Monthly installment"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View style={styles.formActions}>
              <TouchableOpacity onPress={() => setView('list')} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                onPress={handleRecordPayment}
                style={styles.saveGreenBtn}
              >
                <Text style={styles.saveBtnTxt}>{saving ? 'Saving...' : 'Save Payment'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // --- Sub-Page: Full Per-Person Ledger ---
  if (view === 'ledger' && selectedEntry) {
    const paid = getPaidTotal(selectedEntry);
    const remaining = Math.max(0, Number(selectedEntry.amountTaken || 0) - paid);
    return (
      <View style={styles.root}>
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity onPress={() => setView('list')} style={styles.backBtn}>
              <ArrowLeft size={19} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                Ledger • {selectedEntry.personName}
              </Text>
              <Text style={styles.bannerSub}>
                Date Taken: {formatDate(selectedEntry.date)}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <TouchableOpacity
              onPress={() => handleExportPdf(selectedEntry)}
              disabled={busyPdf}
              style={styles.pdfBannerBtn}
            >
              <Download size={13} color={COLORS.roseText} />
              <Text style={styles.pdfBannerTxt}>{busyPdf ? '...' : 'PDF'}</Text>
            </TouchableOpacity>
            {remaining > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setPayForm({ date: getTodayISO(), amount: '', mode: 'Cash', notes: '' });
                  setView('pay');
                }}
                style={styles.addBtn}
              >
                <Plus size={14} color="#FFFFFF" />
                <Text style={styles.addBtnTxt}>Pay</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.statRow3}>
            <View style={[styles.statBox3, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
              <Text style={styles.statLabel}>Taken</Text>
              <Text style={[styles.statVal3, { color: COLORS.navy }]} numberOfLines={1}>
                {formatCurrency(selectedEntry.amountTaken)}
              </Text>
            </View>
            <View style={[styles.statBox3, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
              <Text style={styles.statLabel}>Paid</Text>
              <Text style={[styles.statVal3, { color: COLORS.greenDark }]} numberOfLines={1}>
                {formatCurrency(paid)}
              </Text>
            </View>
            <View style={[styles.statBox3, { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }]}>
              <Text style={styles.statLabel}>Remaining</Text>
              <Text style={[styles.statVal3, { color: COLORS.roseText }]} numberOfLines={1}>
                {formatCurrency(remaining)}
              </Text>
            </View>
          </View>

          {(!!selectedEntry.phone || !!selectedEntry.address || !!selectedEntry.notes) && (
            <View style={styles.metaCard}>
              {!!selectedEntry.phone && (
                <Text style={styles.metaLine}>
                  <Text style={{ fontWeight: '700' }}>Phone:</Text> {selectedEntry.phone}
                </Text>
              )}
              {!!selectedEntry.address && (
                <Text style={styles.metaLine}>
                  <Text style={{ fontWeight: '700' }}>Address:</Text> {selectedEntry.address}
                </Text>
              )}
              {!!selectedEntry.notes && (
                <Text style={styles.metaLine}>
                  <Text style={{ fontWeight: '700' }}>Notes:</Text> {selectedEntry.notes}
                </Text>
              )}
            </View>
          )}

          <View style={styles.ledgerCard}>
            {(selectedEntry.payments || []).map((p, idx) => (
              <View key={p.id} style={[styles.ledgerRow, idx > 0 && styles.divider]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ledgerTitle}>Payment ({p.mode})</Text>
                  <Text style={styles.ledgerSub}>
                    {formatDate(p.date)} {p.notes ? `• ${p.notes}` : ''}
                  </Text>
                </View>
                <Text style={styles.ledgerAmt}>- {formatCurrency(p.amount)}</Text>
              </View>
            ))}
            {(selectedEntry.payments || []).length === 0 && (
              <Text style={styles.emptyTxt}>No payments recorded yet.</Text>
            )}
          </View>
        </ScrollView>
      </View>
    );
  }

  // --- Main List View ---
  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <BookOpen size={21} color="#FFFFFF" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>Account Ledger</Text>
            <Text style={styles.bannerSub} numberOfLines={1}>Party credit & installment records</Text>
          </View>
        </View>
        <TouchableOpacity onPress={openAddForm} style={styles.addBtn}>
          <Plus size={14} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Add Entry</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.statRow3}>
          <View style={[styles.statBox3, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <Text style={styles.statLabel}>Total Taken</Text>
            <Text style={[styles.statVal3, { color: COLORS.navy }]} numberOfLines={1}>
              {formatCurrency(totalTaken)}
            </Text>
          </View>
          <View style={[styles.statBox3, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <Text style={styles.statLabel}>Total Paid</Text>
            <Text style={[styles.statVal3, { color: COLORS.greenDark }]} numberOfLines={1}>
              {formatCurrency(totalPaid)}
            </Text>
          </View>
          <View style={[styles.statBox3, { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }]}>
            <Text style={styles.statLabel}>Remaining</Text>
            <Text style={[styles.statVal3, { color: COLORS.roseText }]} numberOfLines={1}>
              {formatCurrency(totalRemaining)}
            </Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <Search size={15} color={COLORS.textLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by person name, phone or address..."
            placeholderTextColor={COLORS.textLight}
            style={styles.searchInput}
          />
        </View>

        {filtered.map((entry) => {
          const paid = getPaidTotal(entry);
          const remaining = Math.max(0, Number(entry.amountTaken || 0) - paid);
          const settled = remaining === 0;
          return (
            <View key={entry.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.personName}>{entry.personName}</Text>
                    <View
                      style={[
                        styles.statusChip,
                        settled
                          ? { backgroundColor: COLORS.greenSoftBg }
                          : { backgroundColor: COLORS.amberSoftBg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusChipTxt,
                          { color: settled ? COLORS.greenDark : COLORS.amberText },
                        ]}
                      >
                        {settled ? 'Settled' : 'Active'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.dateSub}>Date: {formatDate(entry.date)}</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => openEditForm(entry)}
                    style={{ padding: 5, borderRadius: 7, backgroundColor: COLORS.blueSoftBg }}
                  >
                    <Edit3 size={15} color={COLORS.navy} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert(
                        'Delete Entry',
                        `Delete account entry for ${entry.personName}?`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () => deleteAccountEntry(entry.id),
                          },
                        ]
                      )
                    }
                    style={{ padding: 5 }}
                  >
                    <Trash2 size={16} color={COLORS.textLight} />
                  </TouchableOpacity>
                </View>
              </View>

              {(!!entry.phone || !!entry.address) && (
                <View style={styles.contactWrap}>
                  {!!entry.phone && (
                    <View style={styles.metaRow}>
                      <Phone size={12} color={COLORS.textLight} />
                      <Text style={styles.contactTxt}>{entry.phone}</Text>
                    </View>
                  )}
                  {!!entry.address && (
                    <View style={styles.metaRow}>
                      <MapPin size={12} color={COLORS.textLight} />
                      <Text style={styles.contactTxt} numberOfLines={1}>
                        {entry.address}
                      </Text>
                    </View>
                  )}
                </View>
              )}

              <View style={styles.miniGrid}>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLbl}>Taken</Text>
                  <Text style={styles.miniVal}>{formatCurrency(entry.amountTaken)}</Text>
                </View>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLbl}>Paid</Text>
                  <Text style={[styles.miniVal, { color: COLORS.greenDark }]}>
                    {formatCurrency(paid)}
                  </Text>
                </View>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLbl}>Remaining</Text>
                  <Text style={[styles.miniVal, { color: COLORS.roseText }]}>
                    {formatCurrency(remaining)}
                  </Text>
                </View>
              </View>

              <View style={[styles.cardFooter, { flexWrap: 'wrap', gap: 6 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedId(entry.id);
                      setView('ledger');
                    }}
                    style={styles.viewLedgerBtn}
                  >
                    <History size={13} color={COLORS.text} />
                    <Text style={styles.viewLedgerTxt}>
                      Ledger ({(entry.payments || []).length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleExportPdf(entry)}
                    disabled={busyPdf}
                    style={styles.pdfChipBtn}
                  >
                    <Download size={12} color={COLORS.roseText} />
                    <Text style={styles.pdfChipTxt}>PDF</Text>
                  </TouchableOpacity>
                </View>

                {remaining > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedId(entry.id);
                      setPayForm({ date: getTodayISO(), amount: '', mode: 'Cash', notes: '' });
                      setView('pay');
                    }}
                    style={styles.recordPayBtn}
                  >
                    <IndianRupee size={13} color="#FFFFFF" />
                    <Text style={styles.recordPayTxt}>Record Payment</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}

        {filtered.length === 0 && (
          <Text style={styles.emptyTxt}>No account entries found.</Text>
        )}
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
  body: { padding: 12, gap: 10, paddingBottom: 28 },
  statRow3: { flexDirection: 'row', gap: 8 },
  statBox3: { flex: 1, padding: 9, borderRadius: 11, borderWidth: 1 },
  statLabel: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted },
  statVal3: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: COLORS.text, padding: 0 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  personName: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  statusChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  statusChipTxt: { fontSize: 10, fontWeight: '700' },
  dateSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  contactWrap: { gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  contactTxt: { fontSize: 11.5, color: COLORS.textMuted, flex: 1 },
  miniGrid: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 8,
  },
  miniCol: { flex: 1, alignItems: 'center' },
  miniLbl: { fontSize: 10, color: COLORS.textMuted },
  miniVal: { fontSize: 12.5, fontWeight: '800', color: COLORS.text, marginTop: 1 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 2 },
  viewLedgerBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  viewLedgerTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.text },
  recordPayBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recordPayTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  pdfBannerBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pdfBannerTxt: { color: COLORS.roseText, fontSize: 11, fontWeight: '800' },
  pdfChipBtn: {
    backgroundColor: COLORS.roseSoftBg,
    borderWidth: 1,
    borderColor: COLORS.roseSoftBorder,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pdfChipTxt: { color: COLORS.roseText, fontSize: 11, fontWeight: '800' },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 11,
  },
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
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modePillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  modePillTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.textMuted },
  modePillTxtActive: { color: '#FFFFFF' },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  cancelBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  cancelBtnTxt: { fontSize: 12.5, fontWeight: '600', color: COLORS.textMuted },
  saveNavyBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  saveGreenBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  saveBtnTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  metaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  metaLine: { fontSize: 12, color: COLORS.textMuted },
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  ledgerRow: {
    padding: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  ledgerTitle: { fontSize: 12.5, fontWeight: '700', color: COLORS.text },
  ledgerSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  ledgerAmt: { fontSize: 13, fontWeight: '800', color: COLORS.greenDark },
  emptyTxt: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: 24 },
});
