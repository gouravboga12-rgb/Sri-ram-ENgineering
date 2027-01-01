import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
} from 'react-native';
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Calendar,
  ExternalLink,
  User,
  Search,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import {
  buildInventoryReportData,
  computeTradingProfit,
  formatCurrency,
  formatDate,
  formatItemsBreakdown,
  formatQtyUnit,
  getTodayISO,
} from '../utils/formatters';
import { StatusBadge } from '../components/StatusBadge';
import { DateField } from '../components/DateField';
import {
  buildTableReportHtml,
  downloadInventoryPdfViaBackend,
  exportCsvAndShare,
  exportHtmlToPdfAndShare,
} from '../utils/mobileExport';

const DATE_MODES = ['All', 'Today', 'Yesterday', 'This Week', 'This Month', 'Single', 'Custom'];

export const ReportDetailScreen = ({ route, navigation }) => {
  const { reportType = 'Sales Report', initialPreset, initialCustomRange } = route.params || {};
  const {
    sales,
    purchases,
    expenses,
    items,
    stockMovements = [],
    customers,
    suppliers,
    payments,
    showToast,
  } = useApp();

  const [dateMode, setDateMode] = useState(
    initialPreset === 'Today' ||
      initialPreset === 'This Week' ||
      initialPreset === 'This Month' ||
      initialPreset === 'Custom'
      ? initialPreset
      : 'All'
  );
  const [singleDate, setSingleDate] = useState(getTodayISO());
  const [fromDate, setFromDate] = useState(initialCustomRange?.start || `${getTodayISO().slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(initialCustomRange?.end || getTodayISO());
  const [moveFilter, setMoveFilter] = useState('moved');
  const [invSearch, setInvSearch] = useState('');
  const [expandedProdIds, setExpandedProdIds] = useState({});
  const [busyPdf, setBusyPdf] = useState(false);

  const isInventory = reportType === 'Inventory Report';

  const getPeriodLabel = () => {
    if (dateMode === 'Single') return formatDate(singleDate);
    if (dateMode === 'Custom') return `${formatDate(fromDate)} to ${formatDate(toDate)}`;
    return dateMode;
  };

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

  const inRange = (d) => d >= dateBounds.start && d <= dateBounds.end;

  const filteredSales = useMemo(() => sales.filter((s) => inRange(s.date)), [sales, dateBounds]);
  const filteredPurchases = useMemo(
    () => purchases.filter((p) => inRange(p.date)),
    [purchases, dateBounds]
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => inRange(e.date)),
    [expenses, dateBounds]
  );
  const filteredPayments = useMemo(
    () => payments.filter((p) => inRange(p.date)),
    [payments, dateBounds]
  );

  const plStats = useMemo(
    () => computeTradingProfit(filteredSales, items, filteredExpenses),
    [filteredSales, items, filteredExpenses]
  );
  const periodPurchasesTotal = filteredPurchases.reduce((s, p) => s + Number(p.total || 0), 0);
  const custPendingTotal = filteredSales.reduce((s, x) => s + Number(x.balance || 0), 0);
  const supPendingTotal = filteredPurchases.reduce((s, x) => s + Number(x.balance || 0), 0);

  const buildRows = () => {
    if (reportType === 'Profit & Loss') {
      return [
        { id: 'r1', left: 'Total Sales Revenue', sub: `${filteredSales.length} invoices`, right: formatCurrency(plStats.revenue) },
        { id: 'r2', left: 'Less: Cost of Sold Items', sub: 'Sold qty × inventory purchase rate', right: `- ${formatCurrency(plStats.soldGoodsCost)}` },
        { id: 'r3', left: `Gross Trading Profit (${plStats.marginPct}%)`, sub: 'Sales minus cost of sold goods', right: formatCurrency(plStats.grossProfit) },
        { id: 'r4', left: 'Less: Operating Expenses (Petty Cash)', sub: `${filteredExpenses.length} entries`, right: `- ${formatCurrency(plStats.operatingExpenses)}` },
        { id: 'r5', left: 'Net Profit / Loss', sub: `Filter: ${dateMode}`, right: formatCurrency(plStats.netProfit) },
        { id: 'r6', left: 'Total Stock Purchased (Info)', sub: `${filteredPurchases.length} purchase bills`, right: formatCurrency(periodPurchasesTotal) },
        { id: 'r7', left: 'Unsold Inventory Value (Info)', sub: 'Current stock × purchase rate', right: formatCurrency(plStats.inventoryValue) },
        { id: 'r8', left: 'Customer Pending Due (Info)', sub: 'To receive in period', right: formatCurrency(custPendingTotal) },
        { id: 'r9', left: 'Supplier Pending Due (Info)', sub: 'To pay in period', right: formatCurrency(supPendingTotal) },
      ];
    }
    if (reportType === 'Advance Report') {
      return filteredPayments
        .filter((p) => p.type === 'Advance')
        .map((p) => ({
          id: p.id,
          left: `${p.partyType}: ${p.partyName}`,
          sub: `${formatDate(p.date)} • ${p.mode}`,
          right: formatCurrency(p.amount),
        }));
    }
    if (reportType === 'Customer Report') {
      return customers.map((c) => {
        const custSales = filteredSales.filter((s) => s.customerId === c.id);
        const due = custSales.reduce((sum, s) => sum + Number(s.balance || 0), 0);
        return {
          id: c.id,
          partyKind: 'Customer',
          left: c.name,
          sub: `${c.phone}${c.address ? ` • ${c.address}` : ''} • ${custSales.length} invoices`,
          right: `Due: ${formatCurrency(due)}`,
        };
      });
    }
    return suppliers.map((sup) => {
      const supPurchases = filteredPurchases.filter((p) => p.supplierId === sup.id);
      const due = supPurchases.reduce((sum, p) => sum + Number(p.balance || 0), 0);
      return {
        id: sup.id,
        partyKind: 'Supplier',
        left: sup.name,
        sub: `${sup.phone}${sup.address ? ` • ${sup.address}` : ''} • ${supPurchases.length} bills`,
        right: `Due: ${formatCurrency(due)}`,
      };
    });
  };

  const isSales = reportType === 'Sales Report';
  const isPurchase = reportType === 'Purchase Report';

  const summaryStats = isSales
    ? {
        aLabel: 'Total Sales',
        aVal: filteredSales.reduce((s, x) => s + Number(x.total || 0), 0),
        bLabel: 'Received',
        bVal: filteredSales.reduce((s, x) => s + Number(x.paidAmount || 0), 0),
        cLabel: 'Due',
        cVal: filteredSales.reduce((s, x) => s + Number(x.balance || 0), 0),
      }
    : isPurchase
    ? {
        aLabel: 'Total Purchases',
        aVal: filteredPurchases.reduce((s, x) => s + Number(x.total || 0), 0),
        bLabel: 'Paid',
        bVal: filteredPurchases.reduce(
          (s, x) => s + Number(x.paidAmount || 0) + Number(x.advanceAdjusted || 0),
          0
        ),
        cLabel: 'Pending',
        cVal: filteredPurchases.reduce((s, x) => s + Number(x.balance || 0), 0),
      }
    : null;

  const invReport = useMemo(
    () =>
      buildInventoryReportData({
        items,
        purchases,
        sales,
        stockMovements,
        startDate: dateBounds.start,
        endDate: dateBounds.end,
      }),
    [items, purchases, sales, stockMovements, dateBounds]
  );

  const filteredInvRows = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return invReport.rows.filter((r) => {
      if (
        q &&
        !(r.name || '').toLowerCase().includes(q) &&
        !(r.brand || '').toLowerCase().includes(q) &&
        !(r.sku || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (moveFilter === 'moved') return r.inQty > 0 || r.outQty > 0;
      if (moveFilter === 'in') return r.inQty > 0;
      if (moveFilter === 'out') return r.outQty > 0;
      return true;
    });
  }, [invReport.rows, invSearch, moveFilter]);

  const handleDownloadPdf = async () => {
    if (busyPdf) return;
    try {
      setBusyPdf(true);
      if (isInventory) {
        await downloadInventoryPdfViaBackend({
          periodLabel: getPeriodLabel(),
          rows: filteredInvRows,
          flatLogs: invReport.flatLogs,
          summary: invReport.summary,
          filename: `Inventory_Report_${dateMode}.pdf`,
        });
        return;
      }
      let headers = [];
      let rows = [];
      const cards = summaryStats
        ? [
            { label: summaryStats.aLabel, value: formatCurrency(summaryStats.aVal) },
            { label: summaryStats.bLabel, value: formatCurrency(summaryStats.bVal) },
            { label: summaryStats.cLabel, value: formatCurrency(summaryStats.cVal) },
          ]
        : [];

      if (isSales) {
        headers = ['Invoice', 'Date', 'Customer', 'Items & Breakdown', 'Paid', 'Due', 'Total'];
        rows = filteredSales.map((s) => [
          s.invoiceNo,
          formatDate(s.date),
          s.customerName,
          { __html: formatItemsBreakdown(s.items, items).html },
          formatCurrency(Number(s.paidAmount || 0)),
          formatCurrency(s.balance),
          formatCurrency(s.total),
        ]);
      } else if (isPurchase) {
        headers = ['Bill No', 'Date', 'Supplier', 'Items & Breakdown', 'Paid', 'Balance', 'Total'];
        rows = filteredPurchases.map((p) => [
          p.billNo,
          formatDate(p.date),
          p.supplierName,
          { __html: formatItemsBreakdown(p.items, items).html },
          formatCurrency(Number(p.paidAmount || 0) + Number(p.advanceAdjusted || 0)),
          formatCurrency(p.balance),
          formatCurrency(p.total),
        ]);
      } else {
        headers = ['Particulars', 'Details', 'Amount'];
        rows = buildRows().map((r) => [r.left, r.sub, r.right]);
      }

      const html = buildTableReportHtml({
        title: reportType,
        subtitle: `Filter: ${dateMode}`,
        summaryCards: cards,
        headers,
        rows,
      });
      await exportHtmlToPdfAndShare(html, `${reportType.replace(/\s+/g, '_')}_${dateMode}.pdf`);
    } catch (err) {
      Alert.alert('PDF Error', err?.message || 'PDF export failed');
    } finally {
      setBusyPdf(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      if (isInventory) {
        await exportCsvAndShare(
          `Inventory_Report_${dateMode}`,
          ['Product', 'Brand', 'SKU', 'Unit', 'Stock In', 'In Value', 'Stock Out', 'Out Value', 'Net Change', 'Closing Stock', 'Movements'],
          filteredInvRows.map((r) => [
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
        return;
      }
      if (isSales) {
        await exportCsvAndShare(
          `Sales_Report_${dateMode}`,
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
      } else if (isPurchase) {
        await exportCsvAndShare(
          `Purchase_Report_${dateMode}`,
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
      } else {
        await exportCsvAndShare(
          `${reportType.replace(/\s+/g, '_')}_${dateMode}`,
          ['Item', 'Details', 'Amount'],
          buildRows().map((r) => [r.left, r.sub, r.right])
        );
      }
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Export failed');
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
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>
              {reportType}
            </Text>
            <Text style={styles.bannerSub}>Filter: {dateMode}</Text>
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
          <TouchableOpacity onPress={handleExportExcel} style={styles.excelBtn}>
            <FileSpreadsheet size={13} color="#FFFFFF" />
            <Text style={styles.excelBtnTxt}>Excel</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Date-Wise Filter Bar */}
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
              <Text
                style={[styles.filterTxt, dateMode === m && styles.filterTxtActive]}
              >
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

        {/* Summary Strip */}
        {summaryStats && (
          <View style={styles.summaryRow}>
            <View style={[styles.summaryBox, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
              <Text style={styles.sumLabel}>{summaryStats.aLabel}</Text>
              <Text style={[styles.sumVal, { color: COLORS.navy }]} numberOfLines={1}>
                {formatCurrency(summaryStats.aVal)}
              </Text>
            </View>
            <View style={[styles.summaryBox, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
              <Text style={styles.sumLabel}>{summaryStats.bLabel}</Text>
              <Text style={[styles.sumVal, { color: COLORS.greenDark }]} numberOfLines={1}>
                {formatCurrency(summaryStats.bVal)}
              </Text>
            </View>
            <View style={[styles.summaryBox, { backgroundColor: COLORS.amberSoftBg, borderColor: COLORS.amberSoftBorder }]}>
              <Text style={styles.sumLabel}>{summaryStats.cLabel}</Text>
              <Text style={[styles.sumVal, { color: COLORS.amberText }]} numberOfLines={1}>
                {formatCurrency(summaryStats.cVal)}
              </Text>
            </View>
          </View>
        )}

        {/* Sales Rows */}
        {isSales && (
          <View style={styles.listCard}>
            {filteredSales.map((s, idx) => (
              <View key={s.id} style={[styles.rowCard, idx > 0 && styles.divider]}>
                <View style={styles.rowTop}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {s.invoiceNo} • {s.customerName}
                  </Text>
                  <StatusBadge status={s.status} />
                </View>
                <Text style={styles.rowSub}>
                  {formatDate(s.date)} • {formatItemsBreakdown(s.items, items).text}
                </Text>
                <View style={styles.rowBottom}>
                  <Text style={styles.rowMeta}>
                    Paid:{' '}
                    <Text style={{ color: COLORS.greenDark, fontWeight: '800' }}>
                      {formatCurrency(Number(s.paidAmount || 0))}
                    </Text>
                  </Text>
                  <Text style={styles.rowMeta}>
                    Due:{' '}
                    <Text style={{ color: COLORS.roseText, fontWeight: '800' }}>
                      {formatCurrency(s.balance)}
                    </Text>
                  </Text>
                  <Text style={styles.rowTotal}>{formatCurrency(s.total)}</Text>
                </View>
                <View style={styles.shortcutRow}>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('SaleDetail', { saleId: s.id })}
                    style={styles.shortcutBtn}
                  >
                    <ExternalLink size={12} color={COLORS.navy} />
                    <Text style={styles.shortcutTxt}>View Bill</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate('Parties', {
                        kind: 'Customer',
                        initialPartyId: s.customerId,
                      })
                    }
                    style={[styles.shortcutBtn, styles.shortcutBtnGreen]}
                  >
                    <User size={12} color={COLORS.greenDark} />
                    <Text style={[styles.shortcutTxt, { color: COLORS.greenDark }]}>
                      Customer Profile
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            {filteredSales.length === 0 && (
              <Text style={styles.emptyTxt}>No sales in this date range.</Text>
            )}
          </View>
        )}

        {/* Purchase Rows */}
        {isPurchase && (
          <View style={styles.listCard}>
            {filteredPurchases.map((p, idx) => (
              <View key={p.id} style={[styles.rowCard, idx > 0 && styles.divider]}>
                <View style={styles.rowTop}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {p.billNo} • {p.supplierName}
                  </Text>
                  <StatusBadge status={p.status} />
                </View>
                <Text style={styles.rowSub}>
                  {formatDate(p.date)} • {formatItemsBreakdown(p.items, items).text}
                </Text>
                <View style={styles.rowBottom}>
                  <Text style={styles.rowMeta}>
                    Paid:{' '}
                    <Text style={{ color: COLORS.greenDark, fontWeight: '800' }}>
                      {formatCurrency(Number(p.paidAmount || 0) + Number(p.advanceAdjusted || 0))}
                    </Text>
                  </Text>
                  <Text style={styles.rowMeta}>
                    Bal:{' '}
                    <Text style={{ color: COLORS.roseText, fontWeight: '800' }}>
                      {formatCurrency(p.balance)}
                    </Text>
                  </Text>
                  <Text style={styles.rowTotal}>{formatCurrency(p.total)}</Text>
                </View>
                <View style={styles.shortcutRow}>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('PurchaseDetail', { purchaseId: p.id })}
                    style={styles.shortcutBtn}
                  >
                    <ExternalLink size={12} color={COLORS.navy} />
                    <Text style={styles.shortcutTxt}>View Bill</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate('Parties', {
                        kind: 'Supplier',
                        initialPartyId: p.supplierId,
                      })
                    }
                    style={[styles.shortcutBtn, styles.shortcutBtnGreen]}
                  >
                    <User size={12} color={COLORS.greenDark} />
                    <Text style={[styles.shortcutTxt, { color: COLORS.greenDark }]}>
                      Supplier Profile
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            {filteredPurchases.length === 0 && (
              <Text style={styles.emptyTxt}>No purchases in this date range.</Text>
            )}
          </View>
        )}

        {/* Dedicated Inventory Report */}
        {isInventory && (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <View style={[styles.invKpiCard, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
                <Text style={styles.sumLbl}>Products Moved</Text>
                <Text style={[styles.sumVal, { color: COLORS.navy }]}>
                  {invReport.summary.movedCount} / {invReport.summary.totalProducts}
                </Text>
              </View>
              <View style={[styles.invKpiCard, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
                <Text style={styles.sumLbl}>Stock In ({invReport.summary.inItemCount})</Text>
                <Text style={[styles.sumVal, { color: COLORS.greenDark }]}>
                  {formatCurrency(invReport.summary.totalInValue)}
                </Text>
              </View>
              <View style={[styles.invKpiCard, { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }]}>
                <Text style={styles.sumLbl}>Stock Out ({invReport.summary.outItemCount})</Text>
                <Text style={[styles.sumVal, { color: COLORS.roseText }]}>
                  {formatCurrency(invReport.summary.totalOutValue)}
                </Text>
              </View>
              <View style={[styles.invKpiCard, { backgroundColor: '#F8FAFC', borderColor: COLORS.border }]}>
                <Text style={styles.sumLbl}>Closing Value</Text>
                <Text style={[styles.sumVal, { color: COLORS.text }]}>
                  {formatCurrency(invReport.summary.closingStockValue)}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {[
                { key: 'moved', label: 'Moved Only' },
                { key: 'all', label: 'All Products' },
                { key: 'in', label: 'Stock In' },
                { key: 'out', label: 'Stock Out' },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => setMoveFilter(opt.key)}
                  style={[styles.mfPill, moveFilter === opt.key && styles.mfPillActive]}
                >
                  <Text style={[styles.mfTxt, moveFilter === opt.key && styles.mfTxtActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.invSearchWrap}>
              <Search size={14} color={COLORS.textLight} />
              <TextInput
                value={invSearch}
                onChangeText={setInvSearch}
                placeholder="Search product..."
                placeholderTextColor={COLORS.textLight}
                style={styles.invSearchInput}
              />
            </View>

            {filteredInvRows.map((row) => {
              const low = Number(row.stockQty || 0) <= Number(row.minStock ?? 5);
              const isExp = Boolean(expandedProdIds[row.id]);
              return (
                <View key={row.id} style={styles.invCard}>
                  <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                    {row.imageUrl ? (
                      <Image source={{ uri: row.imageUrl }} style={styles.invThumb} />
                    ) : (
                      <View style={styles.invThumbPlaceholder}>
                        <ImageIcon size={20} color={COLORS.textLight} />
                      </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.invName} numberOfLines={2}>
                          {row.name}
                        </Text>
                        <View
                          style={[
                            styles.invStockBadge,
                            low
                              ? { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }
                              : { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder },
                          ]}
                        >
                          <Text style={[styles.invStockTxt, { color: low ? COLORS.roseText : COLORS.greenDark }]}>
                            {formatQtyUnit(row.stockQty, row.unit)}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.invMeta}>
                        {[row.brand, row.sku, row.unit ? `Unit: ${row.unit}` : '']
                          .filter(Boolean)
                          .join(' • ')}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <View style={[styles.invStatBox, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
                      <Text style={styles.invStatLbl}>Stock In</Text>
                      <Text style={[styles.invStatVal, { color: COLORS.greenDark }]}>
                        {row.inQty > 0 ? `+${formatQtyUnit(row.inQty, row.unit)}` : '-'}
                      </Text>
                      {row.inQty > 0 && <Text style={styles.invStatSub}>{formatCurrency(row.inValue)}</Text>}
                    </View>
                    <View style={[styles.invStatBox, { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }]}>
                      <Text style={styles.invStatLbl}>Stock Out</Text>
                      <Text style={[styles.invStatVal, { color: COLORS.roseText }]}>
                        {row.outQty > 0 ? `-${formatQtyUnit(row.outQty, row.unit)}` : '-'}
                      </Text>
                      {row.outQty > 0 && <Text style={styles.invStatSub}>{formatCurrency(row.outValue)}</Text>}
                    </View>
                    <View style={[styles.invStatBox, { backgroundColor: '#F8FAFC', borderColor: COLORS.border }]}>
                      <Text style={styles.invStatLbl}>Net</Text>
                      <Text style={[styles.invStatVal, { color: row.netChange >= 0 ? COLORS.greenDark : COLORS.roseText }]}>
                        {row.netChange >= 0 ? '+' : ''}
                        {formatQtyUnit(row.netChange, row.unit)}
                      </Text>
                      <Text style={styles.invStatSub}>
                        {row.logs.length} {row.logs.length === 1 ? 'entry' : 'entries'}
                      </Text>
                    </View>
                  </View>

                  {row.logs.length > 0 ? (
                    <View>
                      <TouchableOpacity
                        onPress={() =>
                          setExpandedProdIds((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                        }
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        {isExp ? (
                          <ChevronUp size={14} color={COLORS.navy} />
                        ) : (
                          <ChevronDown size={14} color={COLORS.navy} />
                        )}
                        <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.navy }}>
                          {isExp ? 'Hide' : 'Show'} Day Breakdown ({row.logs.length})
                        </Text>
                      </TouchableOpacity>
                      {isExp && (
                        <View style={styles.invLogsWrap}>
                          {row.logs.map((l, lIdx) => (
                            <View key={lIdx} style={styles.invLogRow}>
                              <Text style={styles.invLogLeft} numberOfLines={1}>
                                <Text style={{ fontWeight: '800', color: l.type === 'IN' ? COLORS.greenDark : COLORS.roseText }}>
                                  {l.type}{' '}
                                </Text>
                                {formatDate(l.date)} • {l.ref} • {l.party}
                              </Text>
                              <Text style={[styles.invLogRight, { color: l.type === 'IN' ? COLORS.greenDark : COLORS.roseText }]}>
                                {l.type === 'IN' ? '+' : '-'}
                                {formatQtyUnit(l.qty, row.unit)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  ) : (
                    <Text style={{ fontSize: 11, color: COLORS.textLight }}>
                      No Stock In or Stock Out in this period.
                    </Text>
                  )}
                </View>
              );
            })}
            {filteredInvRows.length === 0 && (
              <View style={styles.listCard}>
                <Text style={styles.emptyTxt}>
                  No product movements in this filter. Tap "All Products" or pick another date.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Other Report Types */}
        {!isSales && !isPurchase && !isInventory && (
          <View style={styles.listCard}>
            {buildRows().map((r, idx) =>
              r.partyKind ? (
                <TouchableOpacity
                  key={r.id}
                  onPress={() =>
                    navigation.navigate('Parties', {
                      kind: r.partyKind,
                      initialPartyId: r.id,
                    })
                  }
                  style={[styles.otherRow, idx > 0 && styles.divider]}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[styles.otherTitle, { color: COLORS.navy }]}>{r.left}</Text>
                    <Text style={styles.otherSub}>{r.sub}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text style={styles.otherVal}>{r.right}</Text>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.greenDark }}>
                      Open Profile →
                    </Text>
                  </View>
                </TouchableOpacity>
              ) : (
                <View key={r.id} style={[styles.otherRow, idx > 0 && styles.divider]}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.otherTitle}>{r.left}</Text>
                    <Text style={styles.otherSub}>{r.sub}</Text>
                  </View>
                  <Text style={styles.otherVal}>{r.right}</Text>
                </View>
              )
            )}
          </View>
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
  bannerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    padding: 7,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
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
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryBox: {
    flex: 1,
    padding: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  sumLabel: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted },
  sumVal: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  rowCard: { padding: 12, gap: 5 },
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowTitle: { flex: 1, fontSize: 12.5, fontWeight: '800', color: COLORS.navy },
  rowSub: { fontSize: 11, color: COLORS.textMuted },
  rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2 },
  rowMeta: { fontSize: 11.5, color: COLORS.textMuted },
  rowTotal: { fontSize: 12.5, fontWeight: '800', color: COLORS.text },
  shortcutRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 3,
  },
  shortcutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  shortcutBtnGreen: {
    backgroundColor: COLORS.greenSoftBg,
    borderColor: COLORS.greenSoftBorder,
  },
  shortcutTxt: { fontSize: 11, fontWeight: '700', color: COLORS.navy },
  otherRow: {
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  otherTitle: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  otherSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  otherVal: { fontSize: 13, fontWeight: '800', color: COLORS.navy },
  emptyTxt: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: 24 },
  invKpiCard: {
    width: '48.5%',
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
  },
  mfPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  mfPillActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  mfTxt: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  mfTxtActive: { color: '#FFFFFF' },
  invSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  invSearchInput: { flex: 1, fontSize: 12.5, color: COLORS.text, padding: 0 },
  invCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 11,
    gap: 8,
  },
  invThumb: { width: 46, height: 46, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border },
  invThumbPlaceholder: {
    width: 46,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  invName: { flex: 1, fontSize: 12.5, fontWeight: '800', color: COLORS.navy },
  invMeta: { fontSize: 10.5, color: COLORS.textMuted, marginTop: 2 },
  invStockBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  invStockTxt: { fontSize: 10, fontWeight: '800' },
  invStatBox: { flex: 1, borderRadius: 8, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 5 },
  invStatLbl: { fontSize: 9.5, fontWeight: '600', color: COLORS.textMuted },
  invStatVal: { fontSize: 11.5, fontWeight: '800', marginTop: 1 },
  invStatSub: { fontSize: 9.5, color: COLORS.textMuted, marginTop: 1 },
  invLogsWrap: { marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 4 },
  invLogRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  invLogLeft: { flex: 1, fontSize: 10.5, color: COLORS.text },
  invLogRight: { fontSize: 10.5, fontWeight: '800' },
});
