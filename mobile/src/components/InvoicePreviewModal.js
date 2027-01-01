import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Share,
  Alert,
  StyleSheet,
} from 'react-native';
import { X, ArrowLeft, Download, Share2, Edit3, Check } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import {
  formatCurrency,
  formatDate,
  formatItemsBreakdown,
  formatQtyUnit,
  resolveItemUnit,
} from '../utils/formatters';
import { downloadInvoicePdfViaBackend } from '../utils/mobileExport';
import { DateField } from './DateField';

function InvoiceContent({ saleProp, onClose, isScreen = false }) {
  const { businessProfile, customers, sales, items, saveSale } = useApp();
  const sale = sales.find((s) => s.id === saleProp?.id) || saleProp;

  const [isEditing, setIsEditing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [editNo, setEditNo] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editGst, setEditGst] = useState(0);
  const [editLines, setEditLines] = useState([]);

  if (!sale) {
    return isScreen ? (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTxt}>Invoice not found.</Text>
        <TouchableOpacity onPress={onClose} style={styles.emptyBtn}>
          <Text style={styles.emptyBtnTxt}>Go Back</Text>
        </TouchableOpacity>
      </View>
    ) : null;
  }

  const customer = customers.find((c) => c.id === sale.customerId);
  const subtotal = (isEditing ? editLines : sale.items || []).reduce(
    (sum, i) => sum + Number(i.total || 0),
    0
  );
  const activeGst = isEditing ? Number(editGst) || 0 : Number(sale.gstPercent) || 0;
  const gstAmt = Math.round(subtotal * (activeGst / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmt) * 100) / 100;
  const balanceDue = Math.max(
    0,
    grandTotal - Number(sale.advanceAdjusted || 0) - Number(sale.paidAmount || 0)
  );

  const startEdit = () => {
    setEditNo(sale.invoiceNo);
    setEditDate(sale.date);
    setEditGst(Number(sale.gstPercent) || 0);
    setEditLines((sale.items || []).map((i) => ({ ...i })));
    setIsEditing(true);
  };

  const updateEditLine = (idx, patch) => {
    setEditLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, ...patch };
        next.total = (Number(next.qty) || 0) * (Number(next.rate) || 0);
        return next;
      })
    );
  };

  const handleSaveEdit = async () => {
    await saveSale({
      ...sale,
      invoiceNo: editNo.trim() || sale.invoiceNo,
      date: editDate || sale.date,
      items: editLines.map(({ qtyText, ...rest }) => ({ ...rest, qty: Number(rest.qty) || 0 })),
      gstPercent: Number(editGst) || 0,
    });
    setIsEditing(false);
  };

  const handleDownloadPdf = async () => {
    if (downloading) return;
    try {
      setDownloading(true);
      const activeSale = isEditing
        ? {
            ...sale,
            invoiceNo: editNo.trim() || sale.invoiceNo,
            date: editDate || sale.date,
            items: editLines,
            gstPercent: Number(editGst) || 0,
          }
        : sale;
      await downloadInvoicePdfViaBackend(activeSale, customer);
    } catch (err) {
      Alert.alert('PDF Error', err?.message || 'PDF generation failed');
    } finally {
      setDownloading(false);
    }
  };

  const handleShareText = async () => {
    const text = `${businessProfile.storeName}\nInvoice: ${sale.invoiceNo}\nCustomer: ${sale.customerName}\nTotal: ${formatCurrency(grandTotal)}\nPaid: ${formatCurrency(sale.paidAmount)}\nBalance: ${formatCurrency(balanceDue)}`;
    await Share.share({ message: text, title: `Invoice ${sale.invoiceNo}` });
  };

  return (
    <View style={isScreen ? styles.screenCard : styles.card}>
      {isScreen ? (
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity onPress={onClose} style={styles.backBtn}>
              <ArrowLeft size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                Invoice • {sale.invoiceNo}
              </Text>
              <Text style={styles.bannerSub} numberOfLines={1}>
                {sale.customerName} • {formatDate(sale.date)}
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.head}>
          <Text style={styles.title}>Invoice • {sale.invoiceNo}</Text>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      <View style={[styles.actionRow, isScreen && styles.screenActionRow]}>
            {!isEditing ? (
              <TouchableOpacity onPress={startEdit} style={styles.editBtn}>
                <Edit3 size={14} color={COLORS.navy} />
                <Text style={styles.editBtnTxt}>Edit / GST</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity onPress={handleSaveEdit} style={styles.saveEditBtn}>
                  <Check size={14} color="#FFFFFF" />
                  <Text style={styles.saveEditTxt}>Save</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setIsEditing(false)} style={styles.editBtn}>
                  <Text style={styles.editBtnTxt}>Cancel</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity onPress={handleShareText} style={styles.editBtn}>
                <Share2 size={14} color={COLORS.text} />
                <Text style={styles.editBtnTxt}>Share</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleDownloadPdf}
                disabled={downloading}
                style={styles.pdfBtn}
              >
                <Download size={14} color="#FFFFFF" />
                <Text style={styles.pdfBtnTxt}>
                  {downloading ? 'Generating...' : 'Download PDF'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={[styles.sheet, isScreen && styles.screenSheet]}>
            {isEditing && (
              <View style={styles.editPanel}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.miniLbl}>Invoice No</Text>
                    <TextInput value={editNo} onChangeText={setEditNo} style={styles.editInput} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.miniLbl}>Date</Text>
                    <DateField value={editDate} onChange={setEditDate} />
                  </View>
                </View>
                <View style={styles.gstRow}>
                  <Text style={styles.miniLbl}>GST:</Text>
                  {[0, 18].map((p) => (
                    <TouchableOpacity
                      key={p}
                      onPress={() => setEditGst(p)}
                      style={[
                        styles.gstPill,
                        Number(editGst) === p && { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
                      ]}
                    >
                      <Text style={[styles.gstTxt, Number(editGst) === p && { color: '#FFFFFF' }]}>
                        {p === 0 ? 'Remove (0%)' : 'Add 18%'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TextInput
                    value={editGst ? String(editGst) : ''}
                    onChangeText={(v) => setEditGst(v === '' ? 0 : Number(v))}
                    keyboardType="numeric"
                    placeholder="%"
                    style={[styles.editInput, { width: 52, textAlign: 'right' }]}
                  />
                </View>
              </View>
            )}

            <View style={styles.invHeader}>
              <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
              <View style={{ flex: 1 }}>
                <Text style={styles.storeName}>{businessProfile.storeName}</Text>
                <Text style={styles.prop}>Prop: {businessProfile.proprietor}</Text>
                <Text style={styles.addr}>{businessProfile.address}</Text>
                <Text style={styles.addr}>{businessProfile.phone}</Text>
              </View>
            </View>

            <View style={styles.billTo}>
              <View style={{ flex: 1 }}>
                <Text style={styles.billToLbl}>BILL TO</Text>
                <Text style={styles.custName}>{sale.customerName}</Text>
                {!!customer?.phone && <Text style={styles.addr}>{customer.phone}</Text>}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.badge}>
                  {activeGst > 0 ? 'TAX INVOICE' : 'INVOICE'}
                </Text>
                <Text style={styles.invNum}>{isEditing ? editNo : sale.invoiceNo}</Text>
                <Text style={styles.addr}>{formatDate(isEditing ? editDate : sale.date)}</Text>
              </View>
            </View>

            {/* Items */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.navy }}>
                Billed Items
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.greenDark }}>
                {formatItemsBreakdown(isEditing ? editLines : sale.items || [], items).summaryLabel}
              </Text>
            </View>
            <View style={styles.tbl}>
              <View style={styles.tblHead}>
                <Text style={[styles.th, { flex: 1.8 }]}>Item</Text>
                <Text style={[styles.th, { width: 64, textAlign: 'right' }]}>Qty</Text>
                <Text style={[styles.th, { width: 60, textAlign: 'right' }]}>Rate</Text>
                <Text style={[styles.th, { width: 66, textAlign: 'right' }]}>Total</Text>
              </View>
              {(isEditing ? editLines : sale.items || []).map((it, idx) => (
                <View key={idx} style={styles.tblRow}>
                  <Text style={[styles.td, { flex: 1.8 }]}>{it.name}</Text>
                  {isEditing ? (
                    <TextInput
                      value={
                        it.qtyText !== undefined ? it.qtyText : it.qty ? String(it.qty) : ''
                      }
                      onChangeText={(v) => {
                        const cleaned = v.replace(/[^0-9.]/g, '');
                        updateEditLine(idx, {
                          qtyText: cleaned,
                          qty: cleaned === '' ? 0 : parseFloat(cleaned) || 0,
                        });
                      }}
                      keyboardType="decimal-pad"
                      style={[styles.tblInput, { width: 64 }]}
                    />
                  ) : (
                    <Text style={[styles.td, { width: 64, textAlign: 'right' }]}>
                      {formatQtyUnit(it.qty, resolveItemUnit(it, items))}
                    </Text>
                  )}
                  {isEditing ? (
                    <TextInput
                      value={it.rate ? String(it.rate) : ''}
                      onChangeText={(v) => updateEditLine(idx, { rate: v === '' ? 0 : Number(v) })}
                      keyboardType="numeric"
                      style={[styles.tblInput, { width: 60 }]}
                    />
                  ) : (
                    <Text style={[styles.td, { width: 60, textAlign: 'right' }]}>
                      {formatCurrency(it.rate)}
                    </Text>
                  )}
                  <Text style={[styles.td, { width: 66, textAlign: 'right', fontWeight: '800' }]}>
                    {formatCurrency(it.total)}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.totalsBox}>
              {activeGst > 0 && (
                <>
                  <View style={styles.tRow}>
                    <Text style={styles.tLbl}>Subtotal</Text>
                    <Text style={styles.tVal}>{formatCurrency(subtotal)}</Text>
                  </View>
                  <View style={styles.tRow}>
                    <Text style={styles.tLbl}>CGST ({activeGst / 2}%)</Text>
                    <Text style={styles.tVal}>{formatCurrency(gstAmt / 2)}</Text>
                  </View>
                  <View style={styles.tRow}>
                    <Text style={styles.tLbl}>SGST ({activeGst / 2}%)</Text>
                    <Text style={styles.tVal}>{formatCurrency(gstAmt / 2)}</Text>
                  </View>
                </>
              )}
              <View style={styles.tRow}>
                <Text style={styles.tLbl}>Bill Total</Text>
                <Text style={[styles.tVal, { fontWeight: '800' }]}>{formatCurrency(grandTotal)}</Text>
              </View>
              <View style={styles.tRow}>
                <Text style={styles.tLbl}>Advance Adjusted</Text>
                <Text style={styles.tVal}>{formatCurrency(sale.advanceAdjusted)}</Text>
              </View>
              <View style={styles.tRow}>
                <Text style={styles.tLbl}>Amount Paid</Text>
                <Text style={[styles.tVal, { color: COLORS.greenDark }]}>
                  {formatCurrency(sale.paidAmount)}
                </Text>
              </View>
              <View style={[styles.tRow, styles.tGrand]}>
                <Text style={styles.tGrandLbl}>Balance Due</Text>
                <Text
                  style={[
                    styles.tGrandVal,
                    { color: balanceDue > 0 ? COLORS.roseText : COLORS.greenDark },
                  ]}
                >
                  {formatCurrency(balanceDue)}
                </Text>
              </View>
            </View>
          </ScrollView>
    </View>
  );
}

export const InvoicePreviewScreen = ({ route, navigation }) => {
  const { sale, saleId } = route.params || {};
  return (
    <InvoiceContent
      saleProp={sale || (saleId ? { id: saleId } : null)}
      onClose={() => navigation.goBack()}
      isScreen
    />
  );
};

export const InvoicePreviewModal = ({ visible, onClose, sale: saleProp }) => {
  if (!visible || !saleProp) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <InvoiceContent saleProp={saleProp} onClose={onClose} isScreen={false} />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screenCard: { flex: 1, backgroundColor: '#FFFFFF' },
  banner: {
    backgroundColor: COLORS.navyDark,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  bannerSub: { color: '#CBD5E1', fontSize: 11 },
  screenActionRow: { paddingHorizontal: 14, paddingTop: 10, marginBottom: 4 },
  screenSheet: { paddingHorizontal: 14, paddingBottom: 28 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: COLORS.bg },
  emptyTxt: { fontSize: 14, color: COLORS.textMuted, fontWeight: '600' },
  emptyBtn: { backgroundColor: COLORS.navy, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10 },
  emptyBtnTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, maxHeight: '92%' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, gap: 6 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  editBtnTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.text },
  saveEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.greenActive,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  saveEditTxt: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.navy,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pdfBtnTxt: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  sheet: { gap: 12, paddingBottom: 10 },
  editPanel: {
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  miniLbl: { fontSize: 10.5, fontWeight: '700', color: COLORS.textMuted, marginBottom: 2 },
  editInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 12,
  },
  gstRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  gstPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gstTxt: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  invHeader: {
    flexDirection: 'row',
    gap: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.navy,
    paddingBottom: 10,
  },
  logo: { width: 64, height: 38 },
  storeName: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  prop: { fontSize: 11, fontWeight: '700', color: COLORS.greenActive },
  addr: { fontSize: 10.5, color: COLORS.textMuted },
  billTo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  billToLbl: { fontSize: 9.5, fontWeight: '800', color: COLORS.textMuted },
  custName: { fontSize: 13, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  badge: {
    backgroundColor: COLORS.navy,
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  invNum: { fontSize: 12.5, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  tbl: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, overflow: 'hidden' },
  tblHead: { flexDirection: 'row', backgroundColor: '#F1F5F9', padding: 8 },
  th: { fontSize: 11, fontWeight: '800', color: COLORS.text },
  tblRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 4,
  },
  td: { fontSize: 11.5, color: COLORS.text },
  tblInput: {
    width: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 3,
    fontSize: 11.5,
    textAlign: 'right',
  },
  totalsBox: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, gap: 5 },
  tRow: { flexDirection: 'row', justifyContent: 'space-between' },
  tLbl: { fontSize: 12, color: COLORS.textMuted },
  tVal: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  tGrand: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6, marginTop: 4 },
  tGrandLbl: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  tGrandVal: { fontSize: 14, fontWeight: '800' },
});
