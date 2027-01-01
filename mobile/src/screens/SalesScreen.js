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
  ShoppingCart,
  Plus,
  Search,
  FileText,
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

export const SalesScreen = ({
  navigation,
  onOpenNewSale,
  onEditSale,
  onOpenInvoice,
  onRecordBillPayment,
}) => {
  const { sales, items, payments, deleteSale } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [expandedId, setExpandedId] = useState(null);

  const counts = useMemo(
    () => ({
      All: sales.length,
      Paid: sales.filter((s) => s.status === 'Paid').length,
      Partial: sales.filter((s) => s.status === 'Partial').length,
      Pending: sales.filter((s) => s.status === 'Pending').length,
    }),
    [sales]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (!q) return true;
      const itemMatch = s.items?.some((i) => i.name.toLowerCase().includes(q));
      return (
        s.invoiceNo.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        itemMatch
      );
    });
  }, [sales, search, statusFilter]);

  const totalSalesAmt = filtered.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const receivedAmt = filtered.reduce(
    (sum, s) => sum + Number(s.paidAmount || 0) + Number(s.advanceAdjusted || 0),
    0
  );
  const pendingAmt = filtered.reduce((sum, s) => sum + Number(s.balance || 0), 0);

  const confirmDelete = (sale) => {
    Alert.alert(
      `Delete ${sale.invoiceNo}?`,
      'This will restore sold stock, reverse balances, and mark this entry as "Deleted by Admin" in Transaction History.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteSale(sale.id) },
      ]
    );
  };

  return (
    <View style={styles.root}>
      {/* Banner */}
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <ShoppingCart size={22} color="#FFFFFF" />
          <Text style={styles.bannerTitle}>Sales</Text>
        </View>
        <TouchableOpacity onPress={onOpenNewSale} style={styles.addBtn}>
          <Plus size={16} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Add Sale</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Search */}
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by Invoice No, Customer or Item"
            placeholderTextColor={COLORS.textLight}
            style={styles.searchInput}
          />
        </View>

        {/* Status Tabs */}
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
                  {st === 'All' ? 'All Sales' : st} ({counts[st]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Summary Strip */}
        <View style={styles.sumRow}>
          <View style={[styles.sumCard, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <Text style={styles.sumLbl}>Total Sales</Text>
            <Text style={styles.sumVal}>{formatCurrency(totalSalesAmt)}</Text>
          </View>
          <View style={[styles.sumCard, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <Text style={styles.sumLbl}>Received</Text>
            <Text style={[styles.sumVal, { color: COLORS.navy }]}>{formatCurrency(receivedAmt)}</Text>
          </View>
          <View style={[styles.sumCard, { backgroundColor: COLORS.amberSoftBg, borderColor: COLORS.amberSoftBorder }]}>
            <Text style={styles.sumLbl}>Pending</Text>
            <Text style={[styles.sumVal, { color: COLORS.amberText }]}>{formatCurrency(pendingAmt)}</Text>
          </View>
        </View>

        {/* Sales List */}
        {filtered.map((sale) => {
          const settled = Number(sale.paidAmount || 0) + Number(sale.advanceAdjusted || 0);
          const surplusAdv = payments
            .filter((p) => p.refBillId === sale.id && p.partyType === 'Customer' && p.type === 'Advance')
            .reduce((s, p) => s + Number(p.amount || 0), 0);
          const isExp = expandedId === sale.id;
          return (
            <View key={sale.id} style={styles.card}>
              <View style={styles.cardTop}>
                <TouchableOpacity
                  style={styles.cardLeft}
                  onPress={() => navigation.navigate('SaleDetail', { saleId: sale.id })}
                >
                  <View style={styles.invBadge}>
                    <FileText size={14} color={COLORS.navy} />
                    <Text style={styles.invNo}>{sale.invoiceNo}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dateTxt}>
                      {formatDate(sale.date)} • {sale.time}
                    </Text>
                    <Text style={styles.partyTxt} numberOfLines={1}>
                      {sale.customerName}
                    </Text>
                  </View>
                </TouchableOpacity>
                <View style={styles.topRight}>
                  <StatusBadge status={sale.status} />
                  <TouchableOpacity onPress={() => onEditSale(sale)} style={styles.miniIcon}>
                    <Edit3 size={15} color={COLORS.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(sale)} style={styles.miniIcon}>
                    <Trash2 size={15} color={COLORS.roseText} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.finStrip}>
                <View style={styles.finCol}>
                  <Text style={styles.finLbl}>Bill Total</Text>
                  <Text style={styles.finVal}>{formatCurrency(sale.total)}</Text>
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
                      { color: sale.balance > 0 ? COLORS.roseText : COLORS.greenDark },
                    ]}
                  >
                    {formatCurrency(sale.balance)}
                  </Text>
                </View>
              </View>

              {(Number(sale.advanceAdjusted || 0) > 0 || surplusAdv > 0) && (
                <View style={styles.advTagRow}>
                  {Number(sale.advanceAdjusted || 0) > 0 && (
                    <View style={styles.advUsedPill}>
                      <Text style={styles.advUsedTxt}>
                        Adv Used: {formatCurrency(sale.advanceAdjusted)} • Cash Paid: {formatCurrency(sale.paidAmount)}
                      </Text>
                    </View>
                  )}
                  {surplusAdv > 0 && (
                    <View style={styles.advSurplusPill}>
                      <Text style={styles.advSurplusTxt}>
                        + {formatCurrency(surplusAdv)} Credited to Customer Advance
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {isExp && (
                <View style={styles.expBox}>
                  <Text style={styles.expHead}>Sold Products to {sale.customerName}</Text>
                  {(sale.items || []).map((item, idx) => (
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
                    onPress={() => setExpandedId(isExp ? null : sale.id)}
                    style={styles.itemsBtn}
                  >
                    {isExp ? (
                      <ChevronUp size={14} color={COLORS.greenDark} />
                    ) : (
                      <ChevronDown size={14} color={COLORS.greenDark} />
                    )}
                    <Text style={styles.itemsBtnTxt}>Items ({(sale.items || []).length})</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('SaleDetail', { saleId: sale.id })}
                    style={styles.detailBtn}
                  >
                    <Eye size={14} color={COLORS.text} />
                    <Text style={styles.detailBtnTxt}>Bill & Ledger</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.actRight}>
                  <TouchableOpacity onPress={() => onOpenInvoice(sale)} style={styles.invBtn}>
                    <FileText size={13} color={COLORS.navy} />
                    <Text style={styles.invBtnTxt}>Invoice</Text>
                  </TouchableOpacity>
                  {sale.balance > 0 && (
                    <TouchableOpacity
                      onPress={() => onRecordBillPayment('Customer', sale)}
                      style={styles.payBtn}
                    >
                      <IndianRupee size={13} color="#FFFFFF" />
                      <Text style={styles.payBtnTxt}>Pay Due</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          );
        })}

        {filtered.length === 0 && (
          <Text style={styles.empty}>No sales found. Tap + Add Sale to record a sale.</Text>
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
  invBadge: {
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
    width: 78,
  },
  invNo: { fontSize: 10, fontWeight: '800', color: COLORS.navy, marginTop: 2 },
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
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  expHead: { fontSize: 10, fontWeight: '800', color: COLORS.greenDark, textTransform: 'uppercase' },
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
  actRight: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
    backgroundColor: COLORS.greenSoftBg,
    borderWidth: 1,
    borderColor: COLORS.greenSoftBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  advSurplusTxt: { fontSize: 10, fontWeight: '700', color: COLORS.greenDark },
  itemsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.greenSoftBg,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  itemsBtnTxt: { fontSize: 11, fontWeight: '700', color: COLORS.greenDark },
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
  invBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.blueSoftBg,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  invBtnTxt: { fontSize: 11, fontWeight: '700', color: COLORS.navy },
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
