import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import {
  User,
  PlusCircle,
  PackagePlus,
  IndianRupee,
  FileText,
  ShoppingCart,
  Truck,
  ArrowRight,
  Users,
  ChevronRight,
  HandCoins,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, compareNewestFirst } from '../utils/formatters';
import { StatusBadge } from '../components/StatusBadge';

export const HomeScreen = ({
  navigation,
  onOpenNewSale,
  onOpenNewPurchase,
  onOpenRecordPayment,
  onOpenGenerateInvoice,
  onOpenInvoice,
}) => {
  const { businessProfile, sales, purchases, payments, customers, suppliers, loading, refreshAll } = useApp();

  const recentTransactions = useMemo(() => {
    const sList = sales.map((s) => ({
      id: s.id,
      kind: 'Sale',
      ref: s.invoiceNo,
      party: `Customer: ${s.customerName}`,
      date: s.date,
      createdAt: s.createdAt,
      amount: s.total,
      status: s.status,
      raw: s,
    }));
    const pList = purchases.map((p) => ({
      id: p.id,
      kind: 'Purchase',
      ref: p.billNo,
      party: `Supplier: ${p.supplierName}`,
      date: p.date,
      createdAt: p.createdAt,
      amount: p.total,
      status: p.status,
      raw: p,
    }));
    const payList = payments.map((pay) => ({
      id: pay.id,
      kind: pay.type === 'Advance' ? 'Advance' : 'Payment',
      ref: pay.refBillNo && pay.refBillNo !== '-' ? pay.refBillNo : pay.mode,
      party: `${pay.partyType}: ${pay.partyName}`,
      date: pay.date,
      createdAt: pay.createdAt,
      amount: pay.amount,
      status: 'Paid',
      raw: pay,
    }));
    return [...sList, ...pList, ...payList].sort(compareNewestFirst).slice(0, 6);
  }, [sales, purchases, payments]);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refreshAll} />}
    >
      {/* Welcome Row with Inventory & Account Ledger Pills */}
      <View style={styles.welcomeCard}>
        <View style={styles.welcomeLeft}>
          <View style={styles.avatar}>
            <User size={18} color={COLORS.navy} />
          </View>
          <View style={styles.vLine} />
          <View style={{ flex: 1 }}>
            <Text style={styles.welcomeSub}>Welcome,</Text>
            <Text style={styles.welcomeName} numberOfLines={1}>
              {businessProfile.proprietor}
            </Text>
            <Text style={styles.adminTag}>Admin</Text>
          </View>
        </View>
        <View style={styles.pillRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Inventory')}
            style={styles.invPill}
          >
            <Text style={styles.invPillTxt}>Inventory</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('AccountLedger')}
            style={styles.accPill}
          >
            <Text style={styles.accPillTxt}>Account Ledger</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Actions */}
      <View>
        <View style={styles.secHeader}>
          <View style={styles.secBar} />
          <Text style={styles.secTitle}>Quick Actions</Text>
        </View>
        <View style={styles.qaGrid}>
          <TouchableOpacity onPress={onOpenNewSale} style={[styles.qaBtn, { backgroundColor: COLORS.navy }]}>
            <PlusCircle size={20} color="#FFFFFF" />
            <Text style={styles.qaTxt}>Add Sale</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onOpenNewPurchase} style={[styles.qaBtn, { backgroundColor: COLORS.greenActive }]}>
            <PackagePlus size={20} color="#FFFFFF" />
            <Text style={styles.qaTxt}>Add Purchase</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onOpenRecordPayment} style={[styles.qaBtn, { backgroundColor: COLORS.navy }]}>
            <IndianRupee size={20} color="#FFFFFF" />
            <Text style={styles.qaTxt}>Record Payment</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onOpenGenerateInvoice} style={[styles.qaBtn, { backgroundColor: COLORS.greenActive }]}>
            <FileText size={20} color="#FFFFFF" />
            <Text style={styles.qaTxt}>Generate Invoice</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Recent Transactions (5-6 with View All ->) */}
      <View>
        <View style={styles.recentHeader}>
          <View style={styles.secHeader}>
            <View style={styles.secBar} />
            <Text style={styles.secTitle}>Recent Transactions</Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('TransactionHistory')}
            style={styles.viewAllBtn}
          >
            <Text style={styles.viewAllTxt}>View All</Text>
            <ArrowRight size={14} color={COLORS.greenActive} />
          </TouchableOpacity>
        </View>

        <View style={styles.txBox}>
          {recentTransactions.map((tx, idx) => (
            <TouchableOpacity
              key={tx.id}
              onPress={() =>
                tx.kind === 'Sale'
                  ? onOpenInvoice(tx.raw)
                  : tx.kind === 'Purchase'
                  ? navigation.navigate('PurchaseDetail', { purchaseId: tx.id })
                  : navigation.navigate('AdvancesPayments')
              }
              style={[styles.txRow, idx > 0 && styles.txBorder]}
            >
              <View style={styles.txLeft}>
                <View
                  style={[
                    styles.txIconBox,
                    tx.kind === 'Sale'
                      ? { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }
                      : tx.kind === 'Purchase'
                      ? { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }
                      : { backgroundColor: COLORS.purpleSoftBg, borderColor: COLORS.purpleSoftBorder },
                  ]}
                >
                  {tx.kind === 'Sale' ? (
                    <ShoppingCart size={16} color={COLORS.greenActive} />
                  ) : tx.kind === 'Purchase' ? (
                    <Truck size={16} color={COLORS.navy} />
                  ) : (
                    <HandCoins size={16} color={COLORS.purpleText} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txTitle} numberOfLines={1}>
                    {tx.kind} - {tx.ref}
                  </Text>
                  <Text style={styles.txParty} numberOfLines={1}>
                    {tx.party} • {formatDate(tx.date)}
                  </Text>
                </View>
              </View>
              <View style={styles.txRight}>
                <Text style={styles.txAmt}>{formatCurrency(tx.amount)}</Text>
                <StatusBadge status={tx.status} />
              </View>
            </TouchableOpacity>
          ))}
          {recentTransactions.length === 0 && (
            <Text style={styles.empty}>No recent transactions yet. Use Quick Actions above to begin.</Text>
          )}
        </View>
      </View>

      {/* Bottom Customers & Suppliers Cards */}
      <View style={styles.partyGrid}>
        <TouchableOpacity
          onPress={() => navigation.navigate('Parties', { kind: 'Customer' })}
          style={[styles.partyCard, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}
        >
          <View style={styles.partyLeft}>
            <Users size={22} color={COLORS.greenActive} />
            <View style={[styles.vLine, { backgroundColor: '#B4D8AB', height: 24 }]} />
            <View>
              <Text style={styles.partyTitle}>Customers</Text>
              <Text style={styles.partyCount}>Total: {customers.length}</Text>
            </View>
          </View>
          <ChevronRight size={16} color={COLORS.greenActive} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate('Parties', { kind: 'Supplier' })}
          style={[styles.partyCard, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}
        >
          <View style={styles.partyLeft}>
            <Truck size={22} color={COLORS.navy} />
            <View style={[styles.vLine, { backgroundColor: '#B8D2EC', height: 24 }]} />
            <View>
              <Text style={styles.partyTitle}>Suppliers</Text>
              <Text style={styles.partyCount}>Total: {suppliers.length}</Text>
            </View>
          </View>
          <ChevronRight size={16} color={COLORS.navy} />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 12, gap: 14, paddingBottom: 24 },
  welcomeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  welcomeLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCEAF9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vLine: { width: 1.5, height: 30, backgroundColor: '#E2E8F0' },
  welcomeSub: { fontSize: 11, color: COLORS.textMuted },
  welcomeName: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  adminTag: { fontSize: 11, fontWeight: '700', color: COLORS.greenActive },
  pillRow: { flexDirection: 'row', gap: 8 },
  invPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    alignItems: 'center',
  },
  invPillTxt: { fontSize: 12, fontWeight: '800', color: COLORS.navy },
  accPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.greenSoftBg,
    borderWidth: 1,
    borderColor: COLORS.greenSoftBorder,
    alignItems: 'center',
  },
  accPillTxt: { fontSize: 12, fontWeight: '800', color: COLORS.greenDark },
  secHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  secBar: { width: 4, height: 15, borderRadius: 2, backgroundColor: COLORS.greenBright },
  secTitle: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  qaGrid: { flexDirection: 'row', gap: 8 },
  qaBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  qaTxt: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '700', textAlign: 'center' },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  viewAllTxt: { fontSize: 12, fontWeight: '800', color: COLORS.greenActive },
  txBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    gap: 8,
  },
  txBorder: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  txLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  txIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: { fontSize: 12, fontWeight: '800', color: COLORS.text },
  txParty: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  txRight: { alignItems: 'flex-end', gap: 3 },
  txAmt: { fontSize: 12.5, fontWeight: '800', color: COLORS.text },
  empty: { padding: 24, textAlign: 'center', color: COLORS.textMuted, fontSize: 12 },
  partyGrid: { flexDirection: 'row', gap: 10 },
  partyCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  partyLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  partyTitle: { fontSize: 12, fontWeight: '800', color: COLORS.navy },
  partyCount: { fontSize: 11, color: COLORS.textMuted },
});
