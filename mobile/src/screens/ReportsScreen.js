import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, StyleSheet } from 'react-native';
import {
  BarChart3,
  Download,
  ShoppingCart,
  Package,
  TrendingUp,
  Hourglass,
  Coins,
  HandCoins,
  Users,
  Truck,
  Boxes,
  ChevronRight,
  FileSpreadsheet,
  FileText,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import {
  buildInventoryReportData,
  computeTradingProfit,
  formatCurrency,
  formatDate,
  formatItemsBreakdown,
  getTodayISO,
  isWithinDatePreset,
} from '../utils/formatters';
import { DateField } from '../components/DateField';
import {
  buildTableReportHtml,
  downloadInventoryPdfViaBackend,
  exportCsvAndShare,
  exportHtmlToPdfAndShare,
} from '../utils/mobileExport';

export const ReportsScreen = ({ navigation }) => {
  const { sales, purchases, expenses, items, stockMovements = [], customers, suppliers } = useApp();
  const todayStr = getTodayISO();
  const [preset, setPreset] = useState('This Month');
  const [customRange, setCustomRange] = useState({
    start: `${todayStr.slice(0, 7)}-01`,
    end: todayStr,
  });
  const [exporting, setExporting] = useState(false);

  const filteredSales = useMemo(
    () => sales.filter((s) => isWithinDatePreset(s.date, preset, customRange)),
    [sales, preset, customRange]
  );
  const filteredPurchases = useMemo(
    () => purchases.filter((p) => isWithinDatePreset(p.date, preset, customRange)),
    [purchases, preset, customRange]
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => isWithinDatePreset(e.date, preset, customRange)),
    [expenses, preset, customRange]
  );

  const totalSales = filteredSales.reduce((s, x) => s + Number(x.total || 0), 0);
  const totalPurchases = filteredPurchases.reduce((s, x) => s + Number(x.total || 0), 0);
  const { netProfit } = computeTradingProfit(filteredSales, items, filteredExpenses);
  const pendingAmt = filteredSales.reduce((s, x) => s + Number(x.balance || 0), 0);

  const exportSalesCsv = async () => {
    try {
      await exportCsvAndShare(
        `Sales_Report_${preset.replace(/\s+/g, '_')}`,
        ['Invoice No', 'Date', 'Customer', 'Items Breakdown', 'Total', 'Paid', 'Due', 'Status'],
        filteredSales.map((s) => [
          s.invoiceNo,
          s.date,
          s.customerName,
          formatItemsBreakdown(s.items, items).text,
          s.total,
          Number(s.paidAmount || 0),
          s.balance,
          s.status,
        ])
      );
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Could not export Sales CSV');
    }
  };

  const exportPurchasesCsv = async () => {
    try {
      await exportCsvAndShare(
        `Purchase_Report_${preset.replace(/\s+/g, '_')}`,
        ['Bill No', 'Date', 'Supplier', 'Items Breakdown', 'Total', 'Paid', 'Balance', 'Status'],
        filteredPurchases.map((p) => [
          p.billNo,
          p.date,
          p.supplierName,
          formatItemsBreakdown(p.items, items).text,
          p.total,
          Number(p.paidAmount || 0) + Number(p.advanceAdjusted || 0),
          p.balance,
          p.status,
        ])
      );
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Could not export Purchase CSV');
    }
  };

  const exportSalesPdf = async () => {
    if (exporting) return;
    try {
      setExporting(true);
      const received = filteredSales.reduce((a, s) => a + Number(s.paidAmount || 0), 0);
      const balance = filteredSales.reduce((a, s) => a + Number(s.balance || 0), 0);
      const html = buildTableReportHtml({
        title: 'Sales Report',
        subtitle: `Filter: ${preset}`,
        summaryCards: [
          { label: 'Total Sales', value: formatCurrency(totalSales) },
          { label: 'Received', value: formatCurrency(received) },
          { label: 'Due', value: formatCurrency(balance) },
        ],
        headers: ['Invoice', 'Date', 'Customer', 'Items & Breakdown', 'Paid', 'Due', 'Total'],
        rows: filteredSales.map((s) => [
          s.invoiceNo,
          formatDate(s.date),
          s.customerName,
          { __html: formatItemsBreakdown(s.items, items).html },
          formatCurrency(Number(s.paidAmount || 0)),
          formatCurrency(s.balance),
          formatCurrency(s.total),
        ]),
      });
      await exportHtmlToPdfAndShare(html, `Sales_Report_${preset.replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      Alert.alert('PDF Export Error', err?.message || 'Could not generate PDF');
    } finally {
      setExporting(false);
    }
  };

  const exportPurchasesPdf = async () => {
    if (exporting) return;
    try {
      setExporting(true);
      const paid = filteredPurchases.reduce(
        (a, p) => a + Number(p.paidAmount || 0) + Number(p.advanceAdjusted || 0),
        0
      );
      const balance = filteredPurchases.reduce((a, p) => a + Number(p.balance || 0), 0);
      const html = buildTableReportHtml({
        title: 'Purchase Report',
        subtitle: `Filter: ${preset}`,
        summaryCards: [
          { label: 'Total Purchases', value: formatCurrency(totalPurchases) },
          { label: 'Paid', value: formatCurrency(paid) },
          { label: 'Pending', value: formatCurrency(balance) },
        ],
        headers: ['Bill No', 'Date', 'Supplier', 'Items & Breakdown', 'Paid', 'Balance', 'Total'],
        rows: filteredPurchases.map((p) => [
          p.billNo,
          formatDate(p.date),
          p.supplierName,
          { __html: formatItemsBreakdown(p.items, items).html },
          formatCurrency(Number(p.paidAmount || 0) + Number(p.advanceAdjusted || 0)),
          formatCurrency(p.balance),
          formatCurrency(p.total),
        ]),
      });
      await exportHtmlToPdfAndShare(html, `Purchase_Report_${preset.replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      Alert.alert('PDF Export Error', err?.message || 'Could not generate PDF');
    } finally {
      setExporting(false);
    }
  };

  const getPresetBounds = () => {
    const today = getTodayISO();
    const ref = new Date(today + 'T00:00:00');
    if (preset === 'Today') return { start: today, end: today };
    if (preset === 'This Week') {
      const w = new Date(ref);
      w.setDate(ref.getDate() - 7);
      return { start: w.toISOString().split('T')[0], end: today };
    }
    if (preset === 'This Month') return { start: `${today.slice(0, 7)}-01`, end: today };
    if (preset === 'This Year') return { start: `${today.slice(0, 4)}-01-01`, end: today };
    if (preset === 'Custom' && customRange?.start && customRange?.end) {
      return { start: customRange.start, end: customRange.end };
    }
    return { start: '2000-01-01', end: '2099-12-31' };
  };

  const exportInventoryCsv = async () => {
    try {
      const bounds = getPresetBounds();
      const inv = buildInventoryReportData({
        items,
        purchases,
        sales,
        stockMovements,
        startDate: bounds.start,
        endDate: bounds.end,
      });
      const moved = inv.rows.filter((r) => r.inQty > 0 || r.outQty > 0);
      const outRows = moved.length > 0 ? moved : inv.rows;
      await exportCsvAndShare(
        `Inventory_Report_${preset.replace(/\s+/g, '_')}`,
        ['Product', 'Brand', 'SKU', 'Unit', 'Stock In', 'In Value', 'Stock Out', 'Out Value', 'Net Change', 'Closing Stock', 'Movements'],
        outRows.map((r) => [
          r.name,
          r.brand,
          r.sku,
          r.unit,
          r.inQty,
          r.inValue,
          r.outQty,
          r.outValue,
          r.netChange,
          r.stockQty,
          (r.logs || []).map((l) => `${l.type} ${l.ref} ${l.party} (${l.qty} ${r.unit})`).join(' | '),
        ])
      );
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Could not export CSV');
    }
  };

  const exportInventoryPdf = async () => {
    if (exporting) return;
    try {
      setExporting(true);
      const bounds = getPresetBounds();
      const inv = buildInventoryReportData({
        items,
        purchases,
        sales,
        stockMovements,
        startDate: bounds.start,
        endDate: bounds.end,
      });
      const moved = inv.rows.filter((r) => r.inQty > 0 || r.outQty > 0);
      const periodLabel = preset === 'Custom' ? `${customRange.start} to ${customRange.end}` : preset;
      await downloadInventoryPdfViaBackend({
        periodLabel,
        rows: moved.length > 0 ? moved : inv.rows,
        flatLogs: inv.flatLogs,
        summary: inv.summary,
        filename: `Inventory_Report_${preset.replace(/\s+/g, '_')}.pdf`,
      });
    } catch (err) {
      Alert.alert('PDF Export Error', err?.message || 'Could not generate PDF');
    } finally {
      setExporting(false);
    }
  };

  const reportCards = [
    {
      title: 'Inventory Report',
      desc: `${items.length} items • In, Out & stock`,
      icon: Boxes,
      bg: '#E6F7F5',
      border: '#B2E3DC',
      color: '#0F766E',
    },
    {
      title: 'Sales Report',
      desc: 'Sales summary & items',
      icon: ShoppingCart,
      bg: COLORS.greenSoftBg,
      border: COLORS.greenSoftBorder,
      color: COLORS.greenActive,
    },
    {
      title: 'Purchase Report',
      desc: 'Purchase summary & dues',
      icon: Package,
      bg: COLORS.blueSoftBg,
      border: COLORS.blueSoftBorder,
      color: COLORS.navy,
    },
    {
      title: 'Profit & Loss',
      desc: 'Income, cost & net profit',
      icon: Coins,
      bg: COLORS.purpleSoftBg,
      border: COLORS.purpleSoftBorder,
      color: COLORS.purpleText,
    },
    {
      title: 'Advance Report',
      desc: 'Customer & supplier adv.',
      icon: HandCoins,
      bg: COLORS.amberSoftBg,
      border: COLORS.amberSoftBorder,
      color: COLORS.amberText,
    },
    {
      title: 'Customer Report',
      desc: `${customers.length} customers & dues`,
      icon: Users,
      bg: COLORS.greenSoftBg,
      border: COLORS.greenSoftBorder,
      color: COLORS.greenActive,
    },
    {
      title: 'Supplier Report',
      desc: `${suppliers.length} suppliers & dues`,
      icon: Truck,
      bg: COLORS.blueSoftBg,
      border: COLORS.blueSoftBorder,
      color: COLORS.navy,
    },
  ];

  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <BarChart3 size={22} color="#FFFFFF" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>Reports</Text>
            <Text style={styles.bannerSub} numberOfLines={1}>View, analyse & download reports</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.pillsRow}>
          {['Today', 'This Week', 'This Month', 'This Year', 'Custom'].map((p) => {
            const active = preset === p;
            return (
              <TouchableOpacity
                key={p}
                onPress={() => setPreset(p)}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillTxt, active && styles.pillTxtActive]} numberOfLines={1}>
                  {p}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {preset === 'Custom' && (
          <View style={styles.dateBox}>
            <DateField
              value={customRange.start}
              onChange={(d) => setCustomRange((r) => ({ ...r, start: d }))}
              style={{ flex: 1 }}
            />
            <Text style={styles.dateTo}>to</Text>
            <DateField
              value={customRange.end}
              onChange={(d) => setCustomRange((r) => ({ ...r, end: d }))}
              style={{ flex: 1 }}
            />
          </View>
        )}

        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <ShoppingCart size={16} color={COLORS.navy} />
            <Text style={styles.kpiLbl}>Sales</Text>
            <Text style={[styles.kpiVal, { color: COLORS.navy }]}>{formatCurrency(totalSales)}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: COLORS.amberSoftBg, borderColor: COLORS.amberSoftBorder }]}>
            <Package size={16} color={COLORS.amberText} />
            <Text style={styles.kpiLbl}>Purchases</Text>
            <Text style={[styles.kpiVal, { color: COLORS.amberText }]}>{formatCurrency(totalPurchases)}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <TrendingUp size={16} color={COLORS.greenActive} />
            <Text style={styles.kpiLbl}>Net Profit</Text>
            <Text style={[styles.kpiVal, { color: COLORS.greenDark }]}>{formatCurrency(netProfit)}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }]}>
            <Hourglass size={16} color={COLORS.roseText} />
            <Text style={styles.kpiLbl}>Pending Due</Text>
            <Text style={[styles.kpiVal, { color: COLORS.roseText }]}>{formatCurrency(pendingAmt)}</Text>
          </View>
        </View>

        <Text style={styles.secTitle}>Available Reports</Text>
        <View style={styles.cardsGrid}>
          {reportCards.map((c) => {
            const Icon = c.icon;
            return (
              <TouchableOpacity
                key={c.title}
                onPress={() =>
                  navigation.navigate('ReportDetail', {
                    reportType: c.title,
                    initialPreset: preset,
                    initialCustomRange: customRange,
                  })
                }
                style={[styles.repCard, { backgroundColor: c.bg, borderColor: c.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Icon size={20} color={c.color} />
                  <Text style={styles.repTitle}>{c.title}</Text>
                  <Text style={styles.repDesc}>{c.desc}</Text>
                </View>
                <ChevronRight size={16} color={COLORS.textLight} />
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.secTitle}>Quick Downloads</Text>
        <View style={styles.recBox}>
          {[
            { name: 'Inventory Report', onPdf: exportInventoryPdf, onCsv: exportInventoryCsv },
            { name: 'Sales Report', onPdf: exportSalesPdf, onCsv: exportSalesCsv },
            { name: 'Purchase Report', onPdf: exportPurchasesPdf, onCsv: exportPurchasesCsv },
          ].map((r, idx) => (
            <View key={r.name} style={[styles.recRow, idx > 0 && styles.recBorder]}>
              <View style={styles.recLeft}>
                <FileText size={18} color={COLORS.roseText} />
                <View>
                  <Text style={styles.recTitle}>{r.name}</Text>
                  <Text style={styles.recSub}>Period: {preset}</Text>
                </View>
              </View>
              <View style={styles.recBtns}>
                <TouchableOpacity onPress={r.onPdf} style={styles.pdfBtn}>
                  <Download size={12} color={COLORS.roseText} />
                  <Text style={styles.pdfTxt}>PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={r.onCsv} style={styles.csvBtn}>
                  <FileSpreadsheet size={12} color={COLORS.greenDark} />
                  <Text style={styles.csvTxt}>Excel</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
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
  },
  bannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bannerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  bannerSub: { color: '#DBEAFE', fontSize: 11 },
  expBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  expBtnTxt: { fontSize: 12, fontWeight: '800', color: COLORS.navy },
  body: { padding: 12, gap: 12, paddingBottom: 24 },
  pillsRow: { flexDirection: 'row', gap: 6 },
  pill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  pillActive: { backgroundColor: COLORS.greenActive, borderColor: COLORS.greenActive },
  pillTxt: { fontSize: 10.5, fontWeight: '700', color: COLORS.text },
  pillTxtActive: { color: '#FFFFFF' },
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
  dateTo: { fontSize: 11.5, color: COLORS.textMuted, fontWeight: '600' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiCard: { width: '48.8%', borderRadius: 12, borderWidth: 1, padding: 10 },
  kpiLbl: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
  kpiVal: { fontSize: 15, fontWeight: '800', marginTop: 2 },
  secTitle: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  cardsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  repCard: {
    width: '48.8%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  repTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.navy, marginTop: 6 },
  repDesc: { fontSize: 10, color: COLORS.textMuted, marginTop: 2 },
  recBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  recRow: {
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recBorder: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  recLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recTitle: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  recSub: { fontSize: 10, color: COLORS.textMuted },
  recBtns: { flexDirection: 'row', gap: 6 },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  pdfTxt: { fontSize: 11, fontWeight: '700', color: COLORS.roseText },
  csvBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  csvTxt: { fontSize: 11, fontWeight: '700', color: COLORS.greenDark },
});
