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
  Package,
  Plus,
  Search,
  IndianRupee,
  Edit3,
  Trash2,
  Eye,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, formatQtyUnit, resolveItemUnit } from '../utils/formatters';
import { StatusBadge } from '../components/StatusBadge';

export const PurchasesScreen = ({
  navigation,
  onOpenNewPurchase,
  onEditPurchase,
  onRecordBillPayment,
}) => {
  const { purchases, items, payments, deletePurchase } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [expandedId, setExpandedId] = useState(null);

  const counts = useMemo(
    () => ({
      All: purchases.length,
      Paid: purchases.filter((p) => p.status === 'Paid').length,
      Partial: purchases.filter((p) => p.status === 'Partial').length,
      Pending: purchases.filter((p) => p.status === 'Pending').length,
    }),
    [purchases]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (!q) return true;
      const itemMatch = p.items?.some((i) => i.name.toLowerCase().includes(q));
      return (
        p.billNo.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q) ||
        itemMatch
      );
    });
  }, [purchases, search, statusFilter]);

  const totalPurAmt = filtered.reduce((sum, p) => sum + Number(p.total || 0), 0);
  const paidAmt = filtered.reduce(
    (sum, p) => sum + Number(p.paidAmount || 0) + Number(p.advanceAdjusted || 0),
    0
  );
  const pendingAmt = filtered.reduce((sum, p) => sum + Number(p.balance || 0), 0);

  const confirmDelete = (pur) => {
    Alert.alert(
      `Delete ${pur.billNo}?`,
      'This will reverse purchased stock & balances and mark this entry as "Deleted by Admin" in Transaction History.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deletePurchase(pur.id) },
      ]
    );
  };

  return (
    <View style={styles.root}>
      {/* Banner */}
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <Package size={22} color="#FFFFFF" />
          <Text style={styles.bannerTitle}>Purchases</Text>
        </View>
        <TouchableOpacity onPress={onOpenNewPurchase} style={styles.addBtn}>
          <Plus size={16} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Add Purchase</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by Bill No, Supplier or Item"
            placeholderTextColor={COLORS.textLight}
            style={styles.searchInput}
          />
        </View>

        <View style={styles.tabRow}>
          {['All', 'Paid', 'Partial', 'Pending'].map((st) => {
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text style={[styles.tabTxt, active && styles.tabTxtActive]} numberOfLines={1}>
                  {st === 'All' ? 'All Bills' : st} ({counts[st]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.sumRow}>
          <View style={[styles.sumCard, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <Text style={styles.sumLbl}>Purchases</Text>
            <Text style={[styles.sumVal, { color: COLORS.navy }]}>{formatCurrency(totalPurAmt)}</Text>
          </View>
          <View style={[styles.sumCard, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <Text style={styles.sumLbl}>Paid</Text>
            <Text style={[styles.sumVal, { color: COLORS.greenDark }]}>{formatCurrency(paidAmt)}</Text>
          </View>
          <View style={[styles.sumCard, { backgroundColor: COLORS.amberSoftBg, borderColor: COLORS.amberSoftBorder }]}>
            <Text style={styles.sumLbl}>Pending</Text>
            <Text style={[styles.sumVal, { color: COLORS.amberText }]}>{formatCurrency(pendingAmt)}</Text>
          </View>
        </View>

        {filtered.map((pur) => {
          const settled = Number(pur.paidAmount || 0) + Number(pur.advanceAdjusted || 0);
          const surplusAdv = payments
            .filter((p) => p.refBillId === pur.id && p.partyType === 'Supplier' && p.type === 'Advance')
            .reduce((s, p) => s + Number(p.amount || 0), 0);
          const isExp = expandedId === pur.id;
          return (
            <View key={pur.id} style={styles.card}>
              <View style={styles.cardTop}>
                <TouchableOpacity
                  style={styles.cardLeft}
                  onPress={() => navigation.navigate('PurchaseDetail', { purchaseId: pur.id })}
                >
                  <View style={styles.billBadge}>
                    <Package size={14} color={COLORS.navy} />
                    <Text style={styles.billNo}>{pur.billNo}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dateTxt}>
                      {formatDate(pur.date)} • {pur.time}
                    </Text>
                    <Text style={styles.partyTxt} numberOfLines={1}>
                      Supplier: {pur.supplierName}
                    </Text>
                  </View>
                </TouchableOpacity>
                <View style={styles.topRight}>
                  <StatusBadge status={pur.status} />
                  <TouchableOpacity onPress={() => onEditPurchase(pur)} style={styles.miniIcon}>
                    <Edit3 size={15} color={COLORS.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(pur)} style={styles.miniIcon}>
                    <Trash2 size={15} color={COLORS.roseText} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.finStrip}>
                <View style={styles.finCol}>
                  <Text style={styles.finLbl}>Bill Total</Text>
                  <Text style={styles.finVal}>{formatCurrency(pur.total)}</Text>
                </View>
                <View style={styles.finCol}>
                  <Text style={styles.finLbl}>Paid (+ Adv)</Text>
                  <Text style={[styles.finVal, { color: COLORS.greenDark }]}>
                    {formatCurrency(settled)}
                  </Text>
                </View>
                <View style={styles.finCol}>
                  <Text style={styles.finLbl}>Balance Due</Text>
                  <Text
                    style={[
                      styles.finVal,
                      { color: pur.balance > 0 ? COLORS.roseText : COLORS.greenDark },
                    ]}
                  >
                    {formatCurrency(pur.balance)}
                  </Text>
                </View>
              </View>

              {(Number(pur.advanceAdjusted || 0) > 0 || surplusAdv > 0) && (
                <View style={styles.advTagRow}>
                  {Number(pur.advanceAdjusted || 0) > 0 && (
                    <View style={styles.advUsedPill}>
                      <Text style={styles.advUsedTxt}>
                        Adv Used: {formatCurrency(pur.advanceAdjusted)} • Cash Paid: {formatCurrency(pur.paidAmount)}
                      </Text>
                    </View>
                  )}
                  {surplusAdv > 0 && (
                    <View style={styles.advSurplusPill}>
                      <Text style={styles.advSurplusTxt}>
                        + {formatCurrency(surplusAdv)} Credited to Supplier Advance
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {isExp && (
                <View style={styles.expBox}>
                  <Text style={styles.expHead}>Purchased Products from {pur.supplierName}</Text>
                  {(pur.items || []).map((item, idx) => (
                    <View key={idx} style={styles.expRow}>
                      <Text style={styles.expName} numberOfLines={1}>
                        {item.name} ({formatQtyUnit(item.qty, resolveItemUnit(item, items))} × {formatCurrency(item.rate)})
                      </Text>
                      <Text style={styles.expTotal}>{formatCurrency(item.total)}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.actionsRow}>
                <View style={styles.actLeft}>
                  <TouchableOpacity
                    onPress={() => setExpandedId(isExp ? null : pur.id)}
                    style={styles.itemsBtn}
                  >
                    {isExp ? (
                      <ChevronUp size={14} color={COLORS.navy} />
                    ) : (
                      <ChevronDown size={14} color={COLORS.navy} />
                    )}
                    <Text style={styles.itemsBtnTxt}>Items ({(pur.items || []).length})</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('PurchaseDetail', { purchaseId: pur.id })}
                    style={styles.detailBtn}
                  >
                    <Eye size={14} color={COLORS.text} />
                    <Text style={styles.detailBtnTxt}>Bill & Ledger</Text>
                  </TouchableOpacity>
                </View>

                {pur.balance > 0 && (
                  <TouchableOpacity
                    onPress={() => onRecordBillPayment('Supplier', pur)}
                    style={styles.payBtn}
                  >
                    <IndianRupee size={13} color="#FFFFFF" />
                    <Text style={styles.payBtnTxt}>Pay Due</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}

        {filtered.length === 0 && (
          <Text style={styles.empty}>No purchases found. Tap + Add Purchase to record one.</Text>
        )}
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
  },
  bannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bannerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  addBtn: {
    backgroundColor: COLORS.greenBright,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  body: { padding: 12, gap: 10, paddingBottom: 24 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 13, padding: 0, color: COLORS.text },
  tabRow: { flexDirection: 'row', gap: 6 },
  tabPill: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 7,
    alignItems: 'center',
  },
  tabPillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  tabTxt: { fontSize: 10.5, fontWeight: '700', color: COLORS.text },
  tabTxtActive: { color: '#FFFFFF' },
  sumRow: { flexDirection: 'row', gap: 8 },
  sumCard: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 10 },
  sumLbl: { fontSize: 10.5, fontWeight: '600', color: COLORS.textMuted },
  sumVal: { fontSize: 13.5, fontWeight: '800', color: COLORS.text, marginTop: 3 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  billBadge: {
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
    width: 78,
  },
  billNo: { fontSize: 10, fontWeight: '800', color: COLORS.navy, marginTop: 2 },
  dateTxt: { fontSize: 10, color: COLORS.textLight },
  partyTxt: { fontSize: 13.5, fontWeight: '800', color: COLORS.navy, marginTop: 2 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  miniIcon: { padding: 4 },
  finStrip: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  finCol: { flex: 1, alignItems: 'center' },
  finLbl: { fontSize: 10, color: COLORS.textMuted },
  finVal: { fontSize: 12, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  expBox: {
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  expHead: { fontSize: 10, fontWeight: '800', color: COLORS.navy, textTransform: 'uppercase' },
  expRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  expName: { fontSize: 11.5, fontWeight: '600', color: COLORS.text, flex: 1 },
  expTotal: { fontSize: 11.5, fontWeight: '800', color: COLORS.text },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  actLeft: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  advTagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  advUsedPill: {
    backgroundColor: COLORS.purpleSoftBg,
    borderWidth: 1,
    borderColor: COLORS.purpleSoftBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  advUsedTxt: { fontSize: 10, fontWeight: '700', color: COLORS.purpleText },
  advSurplusPill: {
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  advSurplusTxt: { fontSize: 10, fontWeight: '700', color: COLORS.navy },
  itemsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.blueSoftBg,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  itemsBtnTxt: { fontSize: 11, fontWeight: '700', color: COLORS.navy },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  detailBtnTxt: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.greenActive,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  payBtnTxt: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  empty: { textAlign: 'center', color: COLORS.textMuted, paddingVertical: 30, fontSize: 13 },
});
