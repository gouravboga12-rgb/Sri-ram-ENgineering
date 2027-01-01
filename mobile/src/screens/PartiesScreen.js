import React, { useState, useEffect } from 'react';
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
  X,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import {
  formatCurrency,
  formatDate,
  formatQtyUnit,
  getTodayISO,
  compareNewestFirst,
  resolveItemUnit,
} from '../utils/formatters';
import { confirmAction } from '../utils/confirmAction';
import { StatusBadge } from '../components/StatusBadge';
import { DateField } from '../components/DateField';

const ADV_MODES = ['Cash', 'UPI / PhonePe', 'Bank Transfer', 'Opening / Manual'];

export const PartiesScreen = ({ route, navigation }) => {
  const { kind = 'Customer', initialPartyId = null } = route.params || {};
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
    showToast,
  } = useApp();

  const isCustomer = kind === 'Customer';
  const list = isCustomer ? customers : suppliers;

  const [search, setSearch] = useState('');
  const [view, setView] = useState('list'); // 'list' | 'form' | 'ledger'
  const [editing, setEditing] = useState(null);
  const [ledgerPartyId, setLedgerPartyId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [prodSearch, setProdSearch] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    advance: '',
    notes: '',
    productIds: [],
  });

  // Quick Add / Edit Advance modal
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
    }
  }, [initialPartyId, list]);

  const ledgerParty = list.find((p) => p.id === ledgerPartyId) || null;

  const openForm = (party = null) => {
    setEditing(party);
    setProdSearch('');
    setForm(
      party
        ? {
            name: party.name || '',
            phone: party.phone || '',
            address: party.address || '',
            advance: String(isCustomer ? party.advanceBalance || '' : party.advancePaid || ''),
            notes: party.notes || '',
            productIds: party.productIds || [],
          }
        : { name: '', phone: '', address: '', advance: '', notes: '', productIds: [] }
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

  const handleSave = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      showToast(`${kind} Name and Phone are required`, 'error');
      return;
    }
    try {
      setSaving(true);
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
    } finally {
      setSaving(false);
    }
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

  const handleSaveAdv = async () => {
    if (!advModal || savingAdv) return;
    if (!(Number(advForm.amount) >= 0)) {
      showToast('Enter a valid amount', 'error');
      return;
    }
    const amt = Number(advForm.amount) || 0;
    const ok = await confirmAction(
      advModal.mode === 'add' ? `Confirm Add ${kind} Advance` : 'Confirm Update Payment',
      `${kind}: ${advModal.party?.name || '-'}\nAmount: ${formatCurrency(amt)}\nMode: ${advForm.mode} • Date: ${formatDate(advForm.date)}`
    );
    if (!ok) return;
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
        .reduce((sum, s) => sum + Number(s.balance || 0), 0);
    }
    return purchases
      .filter((p) => p.supplierId === partyId)
      .reduce((sum, p) => sum + Number(p.balance || 0), 0);
  };

  const filtered = list.filter(
    (p) =>
      (p.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.phone || '').includes(search) ||
      (p.address || '').toLowerCase().includes(search.toLowerCase())
  );

  const filteredCatalog = items.filter(
    (it) =>
      !prodSearch.trim() ||
      (it.name || '').toLowerCase().includes(prodSearch.toLowerCase()) ||
      (it.brand || '').toLowerCase().includes(prodSearch.toLowerCase())
  );

  // --- Sub-Page: Add / Edit Form ---
  if (view === 'form') {
    return (
      <View style={styles.root}>
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity onPress={() => setView('list')} style={styles.backBtn}>
              <ArrowLeft size={19} color="#FFFFFF" />
            </TouchableOpacity>
            <View>
              <Text style={styles.bannerTitle}>
                {editing ? `Edit ${kind}` : `Add New ${kind}`}
              </Text>
              <Text style={styles.bannerSub}>{kind} directory</Text>
            </View>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.formCard}>
            <View>
              <Text style={styles.label}>Name *</Text>
              <TextInput
                value={form.name}
                onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                style={styles.input}
              />
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Phone *</Text>
                <TextInput
                  value={form.phone}
                  onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Advance Balance (₹)</Text>
                <TextInput
                  value={form.advance}
                  onChangeText={(v) => setForm((f) => ({ ...f, advance: v }))}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>
            </View>

            <View>
              <Text style={styles.label}>Address</Text>
              <TextInput
                value={form.address}
                onChangeText={(v) => setForm((f) => ({ ...f, address: v }))}
                style={styles.input}
              />
            </View>

            {!isCustomer && (
              <View style={styles.prodMapBox}>
                <View style={styles.prodMapHead}>
                  <Package size={14} color={COLORS.green} />
                  <Text style={styles.prodMapTitle}>
                    Products Supplied ({form.productIds.length} selected)
                  </Text>
                </View>
                <TextInput
                  value={prodSearch}
                  onChangeText={setProdSearch}
                  placeholder="Filter products..."
                  placeholderTextColor={COLORS.textLight}
                  style={styles.prodSearchInput}
                />
                <View style={styles.prodListBox}>
                  <ScrollView nestedScrollEnabled style={{ maxHeight: 190 }}>
                    {filteredCatalog.map((it, idx) => {
                      const checked = form.productIds.includes(it.id);
                      return (
                        <TouchableOpacity
                          key={it.id}
                          onPress={() => toggleProduct(it.id)}
                          style={[styles.prodRow, idx > 0 && styles.divider]}
                        >
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={styles.prodName} numberOfLines={1}>
                              {it.name}
                            </Text>
                            <Text style={styles.prodMeta}>
                              {it.brand} • {it.sku}
                            </Text>
                          </View>
                          {checked ? (
                            <CheckSquare size={17} color={COLORS.green} />
                          ) : (
                            <Square size={17} color="#CBD5E1" />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
            )}

            <View style={styles.formActions}>
              <TouchableOpacity onPress={() => setView('list')} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={saving} onPress={handleSave} style={styles.saveBtn}>
                <Text style={styles.saveBtnTxt}>
                  {saving ? 'Saving...' : `Save ${kind}`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // --- Sub-Page: Party Ledger ---
  if (view === 'ledger' && ledgerParty) {
    const partyBills = isCustomer
      ? sales.filter((s) => s.customerId === ledgerParty.id)
      : purchases.filter((p) => p.supplierId === ledgerParty.id);
    const partyPays = payments.filter(
      (pay) => pay.partyType === kind && pay.partyId === ledgerParty.id
    );

    const totalBilled = partyBills.reduce((s, x) => s + Number(x.total || 0), 0);
    const totalPaid = partyPays.reduce((s, p) => s + Number(p.amount || 0), 0);
    const advBalance = Number(
      isCustomer ? ledgerParty.advanceBalance : ledgerParty.advancePaid
    ) || 0;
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
      <View style={styles.root}>
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity
              onPress={() => {
                if (initialPartyId && navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  setView('list');
                }
              }}
              style={styles.backBtn}
            >
              <ArrowLeft size={19} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                Ledger • {ledgerParty.name}
              </Text>
              <Text style={styles.bannerSub}>
                Adv: {formatCurrency(advBalance)} • Due: {formatCurrency(outstanding)}
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={() => openAddAdvance(ledgerParty)} style={styles.addBtn}>
            <Plus size={14} color="#FFFFFF" />
            <Text style={styles.addBtnTxt}>Advance</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {/* 4 Summary Cards */}
          <View style={styles.statGrid4}>
            <View style={[styles.statBox4, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
              <Text style={styles.statLbl4}>Total Billed</Text>
              <Text style={[styles.statVal4, { color: COLORS.navy }]}>{formatCurrency(totalBilled)}</Text>
            </View>
            <View style={[styles.statBox4, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
              <Text style={styles.statLbl4}>Total Paid / Adv</Text>
              <Text style={[styles.statVal4, { color: COLORS.greenDark }]}>{formatCurrency(totalPaid)}</Text>
            </View>
            <View style={[styles.statBox4, { backgroundColor: COLORS.purpleSoftBg, borderColor: COLORS.purpleSoftBorder }]}>
              <Text style={styles.statLbl4}>Available Advance</Text>
              <Text style={[styles.statVal4, { color: COLORS.purpleText }]}>{formatCurrency(advBalance)}</Text>
            </View>
            <View style={[styles.statBox4, { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }]}>
              <Text style={styles.statLbl4}>Outstanding Due</Text>
              <Text style={[styles.statVal4, { color: COLORS.roseText }]}>{formatCurrency(outstanding)}</Text>
            </View>
          </View>

          <View style={styles.ledgerCard}>
            {partyLedgerItems.map((tx, idx) => (
              <View key={tx.id} style={[styles.ledgerRow, idx > 0 && styles.divider]}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.ledgerTitle}>{tx.title}</Text>
                    {tx.advAdj > 0 && (
                      <View style={styles.advChip}>
                        <Text style={styles.advChipTxt}>Adv Adj: {formatCurrency(tx.advAdj)}</Text>
                      </View>
                    )}
                  </View>
                  {!!tx.sub && (
                    <Text style={styles.ledgerSub} numberOfLines={2}>
                      {tx.sub}
                    </Text>
                  )}
                  <Text style={styles.ledgerDate}>{formatDate(tx.date)}</Text>
                </View>

                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text
                    style={[
                      styles.ledgerAmt,
                      tx.kind === 'Advance' && { color: COLORS.purpleText },
                    ]}
                  >
                    {formatCurrency(tx.amount)}
                  </Text>
                  {tx.balance !== null && tx.balance > 0 && (
                    <Text style={styles.ledgerBal}>Bal: {formatCurrency(tx.balance)}</Text>
                  )}
                  <View style={styles.badgeActions}>
                    {tx.kind === 'Advance' ? (
                      <View style={styles.advChip}>
                        <Text style={styles.advChipTxt}>Advance</Text>
                      </View>
                    ) : (
                      <StatusBadge status={tx.status} />
                    )}
                    {!!tx.rawPayment && (
                      <>
                        <TouchableOpacity
                          onPress={() => openEditPayment(ledgerParty, tx.rawPayment)}
                          style={{ padding: 4 }}
                        >
                          <Edit3 size={14} color={COLORS.navy} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() =>
                            Alert.alert(
                              'Delete Record',
                              `Delete ${tx.rawPayment.type} of ${formatCurrency(tx.rawPayment.amount)}?`,
                              [
                                { text: 'Cancel', style: 'cancel' },
                                {
                                  text: 'Delete',
                                  style: 'destructive',
                                  onPress: () => deletePayment(tx.rawPayment.id),
                                },
                              ]
                            )
                          }
                          style={{ padding: 4 }}
                        >
                          <Trash2 size={14} color={COLORS.roseText} />
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              </View>
            ))}
            {partyLedgerItems.length === 0 && (
              <Text style={styles.emptyTxt}>No transactions recorded yet.</Text>
            )}
          </View>
        </ScrollView>

        {/* Add / Edit Advance Modal */}
        <Modal
          visible={Boolean(advModal)}
          transparent
          animationType="fade"
          onRequestClose={() => setAdvModal(null)}
        >
          <View style={styles.backdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHead}>
                <Text style={styles.modalTitle}>
                  {advModal?.mode === 'edit'
                    ? `Edit ${advModal?.payment?.type || 'Payment'}`
                    : `Add Advance (${ledgerParty.name})`}
                </Text>
                <TouchableOpacity onPress={() => setAdvModal(null)}>
                  <X size={20} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Amount (₹)</Text>
                  <TextInput
                    value={advForm.amount}
                    onChangeText={(v) => setAdvForm((f) => ({ ...f, amount: v }))}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Date</Text>
                  <DateField
                    value={advForm.date}
                    onChange={(d) => setAdvForm((f) => ({ ...f, date: d }))}
                  />
                </View>
              </View>

              <Text style={styles.label}>Mode</Text>
              <View style={styles.modeRow}>
                {ADV_MODES.map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setAdvForm((f) => ({ ...f, mode: m }))}
                    style={[styles.modePill, advForm.mode === m && styles.modePillActive]}
                  >
                    <Text
                      style={[
                        styles.modePillTxt,
                        advForm.mode === m && styles.modePillTxtActive,
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Notes</Text>
              <TextInput
                value={advForm.notes}
                onChangeText={(v) => setAdvForm((f) => ({ ...f, notes: v }))}
                style={styles.input}
              />

              <View style={styles.formActions}>
                <TouchableOpacity onPress={() => setAdvModal(null)} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnTxt}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={savingAdv}
                  onPress={handleSaveAdv}
                  style={styles.saveBtn}
                >
                  <Text style={styles.saveBtnTxt}>{savingAdv ? 'Saving...' : 'Save & Sync'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
          {isCustomer ? (
            <Users size={21} color="#FFFFFF" />
          ) : (
            <Truck size={21} color="#FFFFFF" />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>{kind}s</Text>
            <Text style={styles.bannerSub} numberOfLines={1}>
              Manage {kind.toLowerCase()}s, advances & ledgers
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => openForm(null)} style={styles.addBtn}>
          <Plus size={14} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Add {kind}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.searchBox}>
          <Search size={15} color={COLORS.textLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={`Search ${kind.toLowerCase()} by name, phone or address...`}
            placeholderTextColor={COLORS.textLight}
            style={styles.searchInput}
          />
        </View>

        {filtered.map((party) => {
          const outstanding = getPartyBalance(party.id);
          const adv = Number(isCustomer ? party.advanceBalance : party.advancePaid) || 0;
          const advCount = payments.filter(
            (p) => p.partyType === kind && p.partyId === party.id && p.type === 'Advance'
          ).length;
          const mappedCount = !isCustomer ? (party.productIds || []).length : 0;
          return (
            <View key={party.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <View style={styles.codeRow}>
                    <Text style={styles.codeTxt}>{party.code}</Text>
                    {adv > 0 && (
                      <View style={styles.advBadgeTop}>
                        <Text style={styles.advBadgeTopTxt}>Advance: {formatCurrency(adv)}</Text>
                      </View>
                    )}
                    {!isCustomer && mappedCount > 0 && (
                      <View style={styles.mappedBadge}>
                        <Text style={styles.mappedTxt}>{mappedCount} Products</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.partyName}>{party.name}</Text>
                </View>

                <View style={styles.iconActions}>
                  <TouchableOpacity onPress={() => openForm(party)} style={styles.iconBtn}>
                    <Edit3 size={16} color={COLORS.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert(`Delete ${kind}`, `Delete ${party.name}?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () =>
                            isCustomer ? deleteCustomer(party.id) : deleteSupplier(party.id),
                        },
                      ])
                    }
                    style={styles.iconBtn}
                  >
                    <Trash2 size={16} color={COLORS.roseText} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.contactWrap}>
                <View style={styles.metaRow}>
                  <Phone size={12} color={COLORS.textLight} />
                  <Text style={styles.contactTxt}>{party.phone}</Text>
                </View>
                {!!party.address && (
                  <View style={styles.metaRow}>
                    <MapPin size={12} color={COLORS.textLight} />
                    <Text style={styles.contactTxt} numberOfLines={1}>
                      {party.address}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.balRow}>
                  <View>
                    <Text style={styles.balLbl}>Outstanding</Text>
                    <Text
                      style={[
                        styles.balVal,
                        { color: outstanding > 0 ? COLORS.roseText : COLORS.greenDark },
                      ]}
                    >
                      {formatCurrency(outstanding)}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.balLbl}>Advance ({advCount})</Text>
                    <Text style={[styles.balVal, { color: COLORS.purpleText }]}>
                      {formatCurrency(adv)}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => {
                      setLedgerPartyId(party.id);
                      setView('ledger');
                    }}
                    style={styles.ledgerBtn}
                  >
                    <History size={13} color={COLORS.text} />
                    <Text style={styles.ledgerBtnTxt}>Ledger</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setLedgerPartyId(party.id);
                      setView('ledger');
                      openAddAdvance(party);
                    }}
                    style={styles.advAddBtn}
                  >
                    <HandCoins size={13} color={COLORS.purpleText} />
                    <Text style={styles.advAddTxt}>+ Adv</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}

        {filtered.length === 0 && (
          <Text style={styles.emptyTxt}>No {kind.toLowerCase()}s found.</Text>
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
  codeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 2 },
  codeTxt: { fontSize: 10, fontWeight: '700', color: COLORS.textLight },
  advBadgeTop: {
    backgroundColor: COLORS.purpleSoftBg,
    borderWidth: 1,
    borderColor: COLORS.purpleSoftBorder,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  advBadgeTopTxt: { fontSize: 10, fontWeight: '700', color: COLORS.purpleText },
  mappedBadge: {
    backgroundColor: COLORS.greenSoftBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  mappedTxt: { fontSize: 10, fontWeight: '700', color: COLORS.greenDark },
  partyName: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  iconActions: { flexDirection: 'row', gap: 4 },
  iconBtn: { padding: 6 },
  contactWrap: { gap: 3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  contactTxt: { fontSize: 11.5, color: COLORS.textMuted, flex: 1 },
  cardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  balRow: { flexDirection: 'row', gap: 16 },
  balLbl: { fontSize: 10, color: COLORS.textMuted },
  balVal: { fontSize: 12.5, fontWeight: '800' },
  ledgerBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ledgerBtnTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.text },
  advAddBtn: {
    backgroundColor: COLORS.purpleSoftBg,
    borderWidth: 1,
    borderColor: COLORS.purpleSoftBorder,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  advAddTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.purpleText },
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
  prodMapBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 8,
  },
  prodMapHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prodMapTitle: { fontSize: 12, fontWeight: '800', color: COLORS.navy },
  prodSearchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    color: COLORS.text,
  },
  prodListBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    overflow: 'hidden',
  },
  prodRow: {
    paddingHorizontal: 11,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  prodName: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  prodMeta: { fontSize: 10.5, color: COLORS.textMuted },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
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
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  saveBtnTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  statGrid4: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox4: { width: '48.7%', padding: 10, borderRadius: 11, borderWidth: 1 },
  statLbl4: { fontSize: 10.5, fontWeight: '600', color: COLORS.textMuted },
  statVal4: { fontSize: 13.5, fontWeight: '800', marginTop: 2 },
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
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  ledgerTitle: { fontSize: 12.5, fontWeight: '700', color: COLORS.text },
  ledgerSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  ledgerDate: { fontSize: 10, color: COLORS.textLight, marginTop: 2 },
  ledgerAmt: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  ledgerBal: { fontSize: 10.5, fontWeight: '700', color: COLORS.roseText },
  badgeActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  advChip: {
    backgroundColor: COLORS.purpleSoftBg,
    borderWidth: 1,
    borderColor: COLORS.purpleSoftBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  advChipTxt: { fontSize: 9.5, fontWeight: '700', color: COLORS.purpleText },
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
  modalTitle: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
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
  emptyTxt: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: 24 },
});
