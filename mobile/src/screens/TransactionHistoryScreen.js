import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
} from 'react-native';
import {
  History,
  ShoppingCart,
  Package,
  HandCoins,
  Download,
  FileSpreadsheet,
  Calendar,
  ArrowLeft,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, formatQtyUnit, getTodayISO, compareNewestFirst, resolveItemUnit } from '../utils/formatters';
import { StatusBadge } from '../components/StatusBadge';
import { DateField } from '../components/DateField';
import {
  buildTableReportHtml,
  exportCsvAndShare,
  exportHtmlToPdfAndShare,
} from '../utils/mobileExport';

const DATE_MODES = ['All', 'Today', 'Yesterday', 'This Week', 'This Month', 'Single', 'Custom'];
const TYPE_FILTERS = ['All', 'Sale', 'Purchase', 'Payment'];

export const TransactionHistoryScreen = ({ navigation }) => {
  const { allSales = [], allPurchases = [], allPayments = [], items = [], showToast } = useApp();
  const [dateMode, setDateMode] = useState('All');
  const [singleDate, setSingleDate] = useState(getTodayISO());
  const [fromDate, setFromDate] = useState('2026-12-01');
  const [toDate, setToDate] = useState(getTodayISO());
  const [typeFilter, setTypeFilter] = useState('All');
  const [busyPdf, setBusyPdf] = useState(false);

  const dateBounds = useMemo(() => {
    const today = getTodayISO();
    const ref = new Date(today + 'T00:00:00');
    if (dateMode === 'Today') return { start: today, end: today };
    if (dateMode === 'Yesterday') {
      const y = new Date(ref);
      y.setDate(ref.getDate() - 1);
      const yStr = y.toISOString().split('T')[0];
      return { start: yStr, end: yStr };
    }
    if (dateMode === 'This Week') {
      const w = new Date(ref);
      w.setDate(ref.getDate() - 7);
      return { start: w.toISOString().split('T')[0], end: today };
    }
    if (dateMode === 'This Month') {
      return { start: `${today.slice(0, 7)}-01`, end: today };
    }
    if (dateMode === 'Single') return { start: singleDate, end: singleDate };
    if (dateMode === 'Custom') {
      return { start: fromDate || '2000-01-01', end: toDate || '2099-12-31' };
    }
    return { start: '2000-01-01', end: '2099-12-31' };
  }, [dateMode, singleDate, fromDate, toDate]);

  const { logs, totalSales, totalPurchases, cashInflow, cashOutflow } = useMemo(() => {
    const inRange = (d) => d >= dateBounds.start && d <= dateBounds.end;

    const sRows = allSales
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Sale',
        ref: x.invoiceNo,
        partyLabel: `Sold to Customer: ${x.customerName}`,
        items: x.items || [],
        detail: (x.items || [])
          .map((i) => `${i.name}: ${formatQtyUnit(i.qty, resolveItemUnit(i, items))} × ${formatCurrency(i.rate)} = ${formatCurrency(i.total)}`)
          .join(' | '),
        date: x.date,
        time: x.time,
        createdAt: x.createdAt,
        amount: x.total,
        balance: x.balance,
        status: x.status,
        isDeleted: Boolean(x.isDeleted),
      }));

    const pRows = allPurchases
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Purchase',
        ref: x.billNo,
        partyLabel: `Purchased from Supplier: ${x.supplierName}`,
        items: x.items || [],
        detail: (x.items || [])
          .map((i) => `${i.name}: ${formatQtyUnit(i.qty, resolveItemUnit(i, items))} × ${formatCurrency(i.rate)} = ${formatCurrency(i.total)}`)
          .join(' | '),
        date: x.date,
        time: x.time,
        createdAt: x.createdAt,
        amount: x.total,
        balance: x.balance,
        status: x.status,
        isDeleted: Boolean(x.isDeleted),
      }));

    const payRows = allPayments
      .filter((x) => inRange(x.date))
      .map((x) => ({
        id: x.id,
        kind: 'Payment',
        ref: x.type,
        partyLabel: `${x.partyType}: ${x.partyName}`,
        items: [],
        detail: `${x.mode}${
          x.refBillNo && x.refBillNo !== '-' ? ` • Ref: ${x.refBillNo}` : ''
        }`,
        date: x.date,
        time: x.time,
        createdAt: x.createdAt,
        amount: x.amount,
        balance: 0,
        status: 'Paid',
        partyType: x.partyType,
        isDeleted: Boolean(x.isDeleted),
      }));

    // Active totals ONLY (exclude deleted transactions)
    const tSales = sRows.filter((r) => !r.isDeleted).reduce((s, r) => s + Number(r.amount || 0), 0);
    const tPur = pRows.filter((r) => !r.isDeleted).reduce((s, r) => s + Number(r.amount || 0), 0);
    const inflow = payRows
      .filter((r) => !r.isDeleted && r.partyType === 'Customer')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const outflow = payRows
      .filter((r) => !r.isDeleted && r.partyType === 'Supplier')
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    const combined = [...sRows, ...pRows, ...payRows]
      .filter((r) => typeFilter === 'All' || r.kind === typeFilter)
      .sort(compareNewestFirst);

    return {
      logs: combined,
      totalSales: tSales,
      totalPurchases: tPur,
      cashInflow: inflow,
      cashOutflow: outflow,
    };
  }, [allSales, allPurchases, allPayments, items, dateBounds, typeFilter]);

  const handleExportCSV = async () => {
    try {
      await exportCsvAndShare(
        `Transaction_History_${dateMode}`,
        ['Date', 'Type', 'Reference', 'Party', 'Itemized Breakdown', 'Total Amount', 'Balance', 'Status'],
        logs.map((l) => [
          l.date,
          l.kind,
          l.ref,
          l.partyLabel,
          l.detail,
          l.isDeleted ? 0 : l.amount,
          l.isDeleted ? 0 : l.balance,
          l.isDeleted ? 'Deleted by Admin' : l.status,
        ])
      );
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Export failed');
    }
  };

  const handleDownloadPdf = async () => {
    if (busyPdf) return;
    try {
      setBusyPdf(true);
      const html = buildTableReportHtml({
        title: 'Transaction History (Day Book)',
        subtitle: `Filter: ${dateMode} • Type: ${typeFilter}`,
        summaryCards: [
          { label: 'Sales (Active)', value: formatCurrency(totalSales) },
          { label: 'Purchases (Active)', value: formatCurrency(totalPurchases) },
          { label: 'Cash Inflow', value: formatCurrency(cashInflow) },
          { label: 'Cash Outflow', value: formatCurrency(cashOutflow) },
        ],
        headers: ['Date', 'Type / Ref', 'Party & Breakdown', 'Amount', 'Status'],
        rows: logs.map((l) => [
          formatDate(l.date),
          `${l.kind} • ${l.ref}`,
          `${l.partyLabel}${l.detail ? ' — ' + l.detail : ''}`,
          formatCurrency(l.amount),
          l.isDeleted ? 'Deleted by Admin' : l.status,
        ]),
      });
      await exportHtmlToPdfAndShare(html, `Transaction_History_${dateMode}.pdf`);
    } catch (err) {
      Alert.alert('PDF Error', err?.message || 'PDF export failed');
    } finally {
      setBusyPdf(false);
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
          <History size={21} color="#FFFFFF" />
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>
              Transaction History
            </Text>
            <Text style={styles.bannerSub}>Read-only Day Book & audit trail</Text>
          </View>
        </View>
        <View style={styles.actionBtns}>
          <TouchableOpacity
            onPress={handleDownloadPdf}
            disabled={busyPdf}
            style={styles.pdfBtn}
          >
            <Download size={13} color={COLORS.roseText} />
            <Text style={styles.pdfBtnTxt}>{busyPdf ? '...' : 'PDF'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleExportCSV} style={styles.excelBtn}>
            <FileSpreadsheet size={13} color="#FFFFFF" />
            <Text style={styles.excelBtnTxt}>Excel</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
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
            <Text style={styles.dateLabel}>Date:</Text>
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

        {/* Type Filter */}
        <View style={styles.typeRow}>
          {TYPE_FILTERS.map((f) => (
            <TouchableOpacity
              key={f}
              onPress={() => setTypeFilter(f)}
              style={[styles.typePill, typeFilter === f && styles.typePillActive]}
            >
              <Text style={[styles.typeTxt, typeFilter === f && styles.typeTxtActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 4-Card Period Summary (Active Only) */}
        <View style={styles.statGrid}>
          <View style={[styles.statBox, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <Text style={styles.statLbl}>Sales</Text>
            <Text style={[styles.statVal, { color: COLORS.greenDark }]}>
              {formatCurrency(totalSales)}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <Text style={styles.statLbl}>Purchases</Text>
            <Text style={[styles.statVal, { color: COLORS.navy }]}>
              {formatCurrency(totalPurchases)}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
            <Text style={styles.statLbl}>Cash Inflow</Text>
            <Text style={[styles.statVal, { color: COLORS.greenDark }]}>
              {formatCurrency(cashInflow)}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: COLORS.amberSoftBg, borderColor: COLORS.amberSoftBorder }]}>
            <Text style={styles.statLbl}>Cash Outflow</Text>
            <Text style={[styles.statVal, { color: COLORS.amberText }]}>
              {formatCurrency(cashOutflow)}
            </Text>
          </View>
        </View>

        {/* Audit Logs (Read-only, No Delete Button) */}
        <View style={styles.listCard}>
          {logs.map((tx, idx) => {
            const del = tx.isDeleted;
            return (
              <TouchableOpacity
                key={tx.id}
                disabled={del || tx.kind === 'Payment'}
                onPress={() => {
                  if (del) return;
                  if (tx.kind === 'Sale') navigation.navigate('SaleDetail', { saleId: tx.id });
                  if (tx.kind === 'Purchase')
                    navigation.navigate('PurchaseDetail', { purchaseId: tx.id });
                }}
                style={[
                  styles.logRow,
                  idx > 0 && styles.divider,
                  del && styles.deletedRow,
                ]}
              >
                <View style={styles.logTop}>
                  <View style={styles.logLeft}>
                    <View
                      style={[
                        styles.iconCircle,
                        { backgroundColor: del ? '#FEE2E2' : '#F1F5F9' },
                      ]}
                    >
                      {tx.kind === 'Sale' ? (
                        <ShoppingCart
                          size={15}
                          color={del ? COLORS.roseText : COLORS.green}
                        />
                      ) : tx.kind === 'Purchase' ? (
                        <Package
                          size={15}
                          color={del ? COLORS.roseText : COLORS.navy}
                        />
                      ) : (
                        <HandCoins
                          size={15}
                          color={del ? COLORS.roseText : COLORS.purpleText}
                        />
                      )}
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={styles.titleBadgeRow}>
                        <Text style={[styles.logTitle, del && styles.strikeRed]}>
                          {tx.kind} • {tx.ref}
                        </Text>
                        {del && (
                          <View style={styles.deletedBadge}>
                            <Text style={styles.deletedBadgeTxt}>Deleted by Admin</Text>
                          </View>
                        )}
                      </View>

                      <Text style={[styles.partyLbl, del && styles.strikeRedLight]}>
                        {tx.partyLabel}
                      </Text>

                      {del && (
                        <Text style={styles.deletedNotice}>
                          This transaction has been deleted — stock & balance reversed
                        </Text>
                      )}

                      <Text style={styles.dateMeta}>
                        {formatDate(tx.date)} {tx.time ? `• ${tx.time}` : ''}
                      </Text>
                    </View>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 3 }}>
                    <Text style={[styles.logAmt, del && styles.strikeRed]}>
                      {formatCurrency(tx.amount)}
                    </Text>
                    {!del &&
                      (Number(tx.balance || 0) > 0 ? (
                        <Text style={styles.balDue}>
                          Bal: {formatCurrency(tx.balance)}
                        </Text>
                      ) : (
                        <StatusBadge status={tx.status} />
                      ))}
                  </View>
                </View>

                {/* Itemized Breakdown */}
                {tx.items && tx.items.length > 0 ? (
                  <View style={styles.itemsWrap}>
                    {tx.items.map((item, iIdx) => (
                      <View
                        key={iIdx}
                        style={[styles.subItemRow, del && styles.subItemDeleted]}
                      >
                        <Text
                          style={[styles.subItemName, del && styles.strikeRedLight]}
                          numberOfLines={1}
                        >
                          {item.name} ({formatQtyUnit(item.qty, resolveItemUnit(item, items))} × {formatCurrency(item.rate)})
                        </Text>
                        <Text style={[styles.subItemTotal, del && styles.strikeRedLight]}>
                          {formatCurrency(item.total)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  !!tx.detail && (
                    <Text style={[styles.payDetailTxt, del && styles.strikeRedLight]}>
                      {tx.detail}
                    </Text>
                  )
                )}
              </TouchableOpacity>
            );
          })}

          {logs.length === 0 && (
            <Text style={styles.emptyTxt}>
              No transactions found for the selected date filter.
            </Text>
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
    gap: 8,
  },
  bannerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  backBtn: { padding: 7, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.16)' },
  bannerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  bannerSub: { color: '#DBEAFE', fontSize: 11, marginTop: 1 },
  actionBtns: { flexDirection: 'row', gap: 6 },
  pdfBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pdfBtnTxt: { color: COLORS.roseText, fontSize: 11.5, fontWeight: '800' },
  excelBtn: {
    backgroundColor: COLORS.greenBright,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  excelBtnTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  body: { padding: 12, gap: 10, paddingBottom: 28 },
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterPillActive: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  filterTxt: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  filterTxtActive: { color: '#FFFFFF' },
  dateBox: {
    backgroundColor: '#FFFFFF',
    padding: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  dateTo: { fontSize: 12, color: COLORS.textLight },
  typeRow: { flexDirection: 'row', gap: 6 },
  typePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  typePillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  typeTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.textMuted },
  typeTxtActive: { color: '#FFFFFF' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: { width: '48.7%', padding: 10, borderRadius: 11, borderWidth: 1 },
  statLbl: { fontSize: 10.5, fontWeight: '600', color: COLORS.textMuted },
  statVal: { fontSize: 13.5, fontWeight: '800', marginTop: 2 },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  logRow: { padding: 12, gap: 6 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  deletedRow: { backgroundColor: 'rgba(254, 226, 226, 0.38)', opacity: 0.88 },
  logTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  logLeft: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  titleBadgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  logTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.text },
  deletedBadge: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  deletedBadgeTxt: { fontSize: 9.5, fontWeight: '800', color: COLORS.roseText },
  partyLbl: { fontSize: 11.5, fontWeight: '700', color: COLORS.navy, marginTop: 1 },
  deletedNotice: { fontSize: 10, fontWeight: '600', color: COLORS.roseText, marginTop: 1 },
  dateMeta: { fontSize: 10, color: COLORS.textLight, marginTop: 2 },
  logAmt: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  balDue: { fontSize: 10.5, fontWeight: '700', color: COLORS.roseText },
  strikeRed: {
    textDecorationLine: 'line-through',
    textDecorationColor: COLORS.roseText,
    color: COLORS.roseText,
  },
  strikeRedLight: {
    textDecorationLine: 'line-through',
    textDecorationColor: COLORS.roseText,
    color: COLORS.roseText,
  },
  itemsWrap: { paddingLeft: 41, gap: 4 },
  subItemRow: {
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subItemDeleted: { backgroundColor: '#FEF2F2' },
  subItemName: { flex: 1, fontSize: 11, color: COLORS.textMuted, paddingRight: 8 },
  subItemTotal: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  payDetailTxt: { paddingLeft: 41, fontSize: 11, color: COLORS.textMuted },
  emptyTxt: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: 24 },
});
