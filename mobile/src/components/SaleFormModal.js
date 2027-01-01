import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { X, Plus, Trash2, UserPlus, ChevronDown, Check } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import {
  formatCurrency,
  formatDate,
  getTodayISO,
  resolveItemUnit,
} from '../utils/formatters';
import { confirmAction } from '../utils/confirmAction';
import { DateField } from './DateField';
import { SelectPickerModal } from './SelectPickerModal';

export const SaleFormModal = ({
  visible,
  onClose,
  editingSale = null,
  openInvoiceOnSave = false,
  onInvoiceGenerated,
}) => {
  const { customers, items, sales, payments, saveSale, saveCustomer, saveItem, showToast } = useApp();
  const scrollRef = useRef(null);
  const [customerId, setCustomerId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [lines, setLines] = useState([{ itemId: '', name: '', unit: '', qty: 1, rate: 0, total: 0 }]);
  const [advanceAdjusted, setAdvanceAdjusted] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [gstPercent, setGstPercent] = useState(0);

  const [pickerState, setPickerState] = useState(null); // { kind: 'cust'|'item'|'mode', idx?: number }

  // Inline Customer & Product creation (no stacked popups)
  const [showInlineCust, setShowInlineCust] = useState(false);
  const [inlineCust, setInlineCust] = useState({ name: '', phone: '', address: '', advance: '' });
  const [savingCust, setSavingCust] = useState(false);
  const [inlineProdIdx, setInlineProdIdx] = useState(null);
  const [inlineProd, setInlineProd] = useState({
    name: '',
    brand: 'NESA',
    sku: '',
    unit: 'pcs',
    purchaseRate: '',
    saleRate: '',
  });
  const [savingProd, setSavingProd] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setShowInlineCust(false);
    setInlineProdIdx(null);
    if (editingSale) {
      const linkedSurplus = payments
        .filter((p) => p.refBillId === editingSale.id && p.partyType === 'Customer' && p.type === 'Advance')
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      setCustomerId(editingSale.customerId);
      setDate(editingSale.date);
      setLines(editingSale.items || []);
      setAdvanceAdjusted(editingSale.advanceAdjusted || 0);
      setPaidAmount((Number(editingSale.paidAmount) || 0) + linkedSurplus);
      setPaymentMode(editingSale.paymentMode || 'Cash');
      setGstPercent(editingSale.gstPercent || 0);
    } else {
      const firstCust = customers[0];
      const firstItem = items[0];
      setCustomerId(firstCust?.id || '');
      setDate(getTodayISO());
      setLines(
        firstItem
          ? [
              {
                itemId: firstItem.id,
                name: firstItem.name,
                unit: firstItem.unit || '',
                qty: 1,
                rate: firstItem.saleRate,
                total: firstItem.saleRate,
              },
            ]
          : [{ itemId: '', name: '', unit: '', qty: 1, rate: 0, total: 0 }]
      );
      setAdvanceAdjusted(0);
      setPaidAmount(0);
      setPaymentMode('Cash');
      setGstPercent(0);
    }
  }, [visible, editingSale]);

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const restoredAdvForEdit =
    editingSale && editingSale.customerId === customerId
      ? Number(editingSale.advanceAdjusted || 0)
      : 0;
  const availAdvance = Number(selectedCustomer?.advanceBalance || 0) + restoredAdvForEdit;
  const oldPendingDue = sales
    .filter((s) => s.customerId === customerId && s.id !== editingSale?.id && s.balance > 0)
    .reduce((sum, s) => sum + Number(s.balance || 0), 0);

  const subtotal = lines.reduce((sum, l) => sum + Number(l.total || 0), 0);
  const gstAmount = Math.round(subtotal * ((Number(gstPercent) || 0) / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmount) * 100) / 100;
  const effectiveAdv =
    availAdvance > 0 ? Math.min(Number(advanceAdjusted) || 0, availAdvance, grandTotal) : 0;
  const dueAfterAdv = Math.max(0, grandTotal - effectiveAdv);
  const numPaidNow = Number(paidAmount) || 0;
  const surplusAdvance = Math.round(Math.max(0, numPaidNow - dueAfterAdv) * 100) / 100;
  const balance = Math.round(Math.max(0, dueAfterAdv - numPaidNow) * 100) / 100;
  const remainingCustAdv = Math.round(Math.max(0, availAdvance - effectiveAdv + surplusAdvance) * 100) / 100;

  const updateLine = (idx, patch) => {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, ...patch };
        next.total = (Number(next.qty) || 0) * (Number(next.rate) || 0);
        return next;
      })
    );
  };

  const handleSaveInlineCustomer = async () => {
    if (!inlineCust.name.trim() || !inlineCust.phone.trim()) {
      showToast('Enter customer name and phone number', 'error');
      return;
    }
    try {
      setSavingCust(true);
      const saved = await saveCustomer({
        name: inlineCust.name.trim(),
        phone: inlineCust.phone.trim(),
        address: inlineCust.address.trim(),
        advanceBalance: Number(inlineCust.advance) || 0,
      });
      if (saved?.id) {
        setCustomerId(saved.id);
        setAdvanceAdjusted(0);
      }
      setInlineCust({ name: '', phone: '', address: '', advance: '' });
      setShowInlineCust(false);
    } catch (err) {
      showToast(err?.message || 'Could not save customer', 'error');
    } finally {
      setSavingCust(false);
    }
  };

  const handleSaveInlineProduct = async () => {
    if (!inlineProd.name.trim()) {
      showToast('Enter product name', 'error');
      return;
    }
    const targetIdx = inlineProdIdx !== null ? inlineProdIdx : 0;
    try {
      setSavingProd(true);
      const saved = await saveItem({
        name: inlineProd.name.trim(),
        brand: inlineProd.brand.trim() || 'NESA',
        sku: inlineProd.sku.trim(),
        unit: inlineProd.unit.trim() || 'pcs',
        purchaseRate: Number(inlineProd.purchaseRate) || 0,
        saleRate: Number(inlineProd.saleRate) || 0,
        stockQty: 0,
        minStock: 5,
        imageUrl: '',
      });
      if (saved?.id) {
        updateLine(targetIdx, {
          itemId: saved.id,
          name: saved.name,
          unit: saved.unit || '',
          rate: saved.saleRate || 0,
        });
      }
      setInlineProd({
        name: '',
        brand: 'NESA',
        sku: '',
        unit: 'pcs',
        purchaseRate: '',
        saleRate: '',
      });
      setInlineProdIdx(null);
    } catch (err) {
      showToast(err?.message || 'Could not save product', 'error');
    } finally {
      setSavingProd(false);
    }
  };

  const handleSubmit = async () => {
    if (!customerId || saving) return;
    const validLines = lines
      .filter((l) => l.name && (Number(l.qty) || 0) > 0)
      .map(({ qtyText, ...rest }) => ({ ...rest, qty: Number(rest.qty) || 0 }));
    if (validLines.length === 0) {
      showToast('Add at least one item with quantity > 0', 'error');
      return;
    }
    const summaryLine =
      surplusAdvance > 0
        ? `Surplus Adv Credit: +${formatCurrency(surplusAdvance)}\nNet Customer Advance: ${formatCurrency(remainingCustAdv)}`
        : `Remaining Balance: ${formatCurrency(balance)}`;
    const ok = await confirmAction(
      editingSale ? `Confirm Update Sale (${editingSale.invoiceNo})` : 'Confirm Save Sale',
      `Customer: ${selectedCustomer?.name || 'Walk-in Customer'}\nDate: ${formatDate(date)} • Items: ${validLines.length}\nGrand Total: ${formatCurrency(grandTotal)}${effectiveAdv > 0 ? `\nAdvance Applied: ${formatCurrency(effectiveAdv)}` : ''}\nPaid Now: ${formatCurrency(paidAmount)} (${paymentMode})\n${summaryLine}`
    );
    if (!ok) return;
    setSaving(true);
    try {
      const saved = await saveSale({
        ...(editingSale || {}),
        customerId,
        customerName: selectedCustomer?.name || 'Walk-in Customer',
        date,
        items: validLines,
        advanceAdjusted: effectiveAdv,
        paidAmount: Number(paidAmount) || 0,
        paymentMode,
        gstPercent: Number(gstPercent) || 0,
      });
      onClose();
      if (openInvoiceOnSave && saved && onInvoiceGenerated) {
        onInvoiceGenerated(saved);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={styles.card}>
          <View style={styles.head}>
            <Text style={styles.title}>
              {editingSale ? `Edit Sale (${editingSale.invoiceNo})` : 'Add New Sale'}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Customer</Text>
            <View style={styles.custRow}>
              <TouchableOpacity
                onPress={() => setPickerState({ kind: 'cust' })}
                style={[styles.selectBtn, { flex: 1 }]}
              >
                <Text style={styles.selectTxt}>
                  {selectedCustomer?.name || 'Select or add customer...'}
                </Text>
                <ChevronDown size={16} color={COLORS.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowInlineCust((v) => !v)}
                style={[styles.addIconBtn, showInlineCust && { backgroundColor: COLORS.navy }]}
              >
                <UserPlus size={16} color={showInlineCust ? '#FFFFFF' : COLORS.navy} />
              </TouchableOpacity>
            </View>

            {showInlineCust && (
              <View style={styles.inlineBox}>
                <Text style={styles.inlineTitle}>New Customer Details</Text>
                <View>
                  <Text style={styles.fieldLbl}>Customer Name *</Text>
                  <TextInput
                    value={inlineCust.name}
                    onChangeText={(v) => setInlineCust((f) => ({ ...f, name: v }))}
                    placeholder="Enter customer name"
                    placeholderTextColor={COLORS.textLight}
                    style={styles.inlineInput}
                  />
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Phone Number *</Text>
                    <TextInput
                      value={inlineCust.phone}
                      onChangeText={(v) => setInlineCust((f) => ({ ...f, phone: v }))}
                      placeholder="10-digit mobile"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="phone-pad"
                      style={styles.inlineInput}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Opening Advance (₹)</Text>
                    <TextInput
                      value={inlineCust.advance}
                      onChangeText={(v) => setInlineCust((f) => ({ ...f, advance: v }))}
                      placeholder="0"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="numeric"
                      style={styles.inlineInput}
                    />
                  </View>
                </View>
                <View>
                  <Text style={styles.fieldLbl}>Address (Optional)</Text>
                  <TextInput
                    value={inlineCust.address}
                    onChangeText={(v) => setInlineCust((f) => ({ ...f, address: v }))}
                    placeholder="Village / Town / Street"
                    placeholderTextColor={COLORS.textLight}
                    style={styles.inlineInput}
                  />
                </View>
                <View style={styles.inlineActions}>
                  <TouchableOpacity onPress={() => setShowInlineCust(false)} style={styles.smCancel}>
                    <Text style={styles.smCancelTxt}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={savingCust}
                    onPress={handleSaveInlineCustomer}
                    style={[styles.smSave, savingCust && { opacity: 0.6 }]}
                  >
                    <Check size={13} color="#FFFFFF" />
                    <Text style={styles.smSaveTxt}>
                      {savingCust ? 'Saving...' : 'Save & Select'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <Text style={styles.label}>Sale Date</Text>
            <DateField value={date} onChange={setDate} />

            <View style={styles.itemsHead}>
              <Text style={styles.label}>Items (Admin sets price)</Text>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <TouchableOpacity
                  onPress={() => setInlineProdIdx(lines.length > 0 ? lines.length - 1 : 0)}
                  style={styles.addLineBtn}
                >
                  <Plus size={13} color={COLORS.greenDark} />
                  <Text style={[styles.addLineTxt, { color: COLORS.greenDark }]}>New Product</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    setLines((p) => [...p, { itemId: '', name: '', unit: '', qty: 1, rate: 0, total: 0 }])
                  }
                  style={styles.addLineBtn}
                >
                  <Plus size={13} color={COLORS.navy} />
                  <Text style={styles.addLineTxt}>Add Line</Text>
                </TouchableOpacity>
              </View>
            </View>

            {inlineProdIdx !== null && (
              <View style={[styles.inlineBox, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
                <Text style={[styles.inlineTitle, { color: COLORS.greenDark }]}>
                  New Product Details (Line {inlineProdIdx + 1})
                </Text>
                <View>
                  <Text style={styles.fieldLbl}>Product Name *</Text>
                  <TextInput
                    value={inlineProd.name}
                    onChangeText={(v) => setInlineProd((f) => ({ ...f, name: v }))}
                    placeholder="e.g. 2HP Submersible Motor"
                    placeholderTextColor={COLORS.textLight}
                    style={styles.inlineInput}
                  />
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Brand</Text>
                    <TextInput
                      value={inlineProd.brand}
                      onChangeText={(v) => setInlineProd((f) => ({ ...f, brand: v }))}
                      placeholder="NESA"
                      placeholderTextColor={COLORS.textLight}
                      style={styles.inlineInput}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>SKU / Code</Text>
                    <TextInput
                      value={inlineProd.sku}
                      onChangeText={(v) => setInlineProd((f) => ({ ...f, sku: v }))}
                      placeholder="Auto SKU"
                      placeholderTextColor={COLORS.textLight}
                      style={styles.inlineInput}
                    />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Purchase (₹)</Text>
                    <TextInput
                      value={inlineProd.purchaseRate}
                      onChangeText={(v) => setInlineProd((f) => ({ ...f, purchaseRate: v }))}
                      placeholder="0"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="numeric"
                      style={styles.inlineInput}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Sale Rate (₹)</Text>
                    <TextInput
                      value={inlineProd.saleRate}
                      onChangeText={(v) => setInlineProd((f) => ({ ...f, saleRate: v }))}
                      placeholder="0"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="numeric"
                      style={styles.inlineInput}
                    />
                  </View>
                  <View style={{ width: 70 }}>
                    <Text style={styles.fieldLbl}>Unit</Text>
                    <TextInput
                      value={inlineProd.unit}
                      onChangeText={(v) => setInlineProd((f) => ({ ...f, unit: v }))}
                      placeholder="pcs"
                      placeholderTextColor={COLORS.textLight}
                      style={styles.inlineInput}
                    />
                  </View>
                </View>
                <View style={styles.inlineActions}>
                  <TouchableOpacity onPress={() => setInlineProdIdx(null)} style={styles.smCancel}>
                    <Text style={styles.smCancelTxt}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={savingProd}
                    onPress={handleSaveInlineProduct}
                    style={[styles.smSave, { backgroundColor: COLORS.greenActive }, savingProd && { opacity: 0.6 }]}
                  >
                    <Check size={13} color="#FFFFFF" />
                    <Text style={styles.smSaveTxt}>
                      {savingProd ? 'Saving...' : 'Save & Select'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {lines.map((line, idx) => (
              <View key={idx} style={styles.lineBox}>
                <TouchableOpacity
                  onPress={() => setPickerState({ kind: 'item', idx })}
                  style={styles.selectBtn}
                >
                  <Text style={styles.selectTxt} numberOfLines={1}>
                    {line.name || 'Select item...'}
                  </Text>
                  <ChevronDown size={15} color={COLORS.textMuted} />
                </TouchableOpacity>

                <View style={styles.lineMetrics}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.miniLbl} numberOfLines={1}>
                      Qty{resolveItemUnit(line, items) ? ` (${resolveItemUnit(line, items)})` : ''}
                    </Text>
                    <TextInput
                      value={
                        line.qtyText !== undefined
                          ? line.qtyText
                          : line.qty
                          ? String(line.qty)
                          : ''
                      }
                      onChangeText={(v) => {
                        const cleaned = v.replace(/[^0-9.]/g, '');
                        updateLine(idx, {
                          qtyText: cleaned,
                          qty: cleaned === '' ? 0 : parseFloat(cleaned) || 0,
                        });
                      }}
                      keyboardType="decimal-pad"
                      placeholder="1"
                      placeholderTextColor={COLORS.textLight}
                      style={styles.miniInput}
                    />
                  </View>
                  <View style={{ flex: 1.3 }}>
                    <Text style={styles.miniLbl}>Rate (₹)</Text>
                    <TextInput
                      value={line.rate ? String(line.rate) : ''}
                      onChangeText={(v) => updateLine(idx, { rate: v === '' ? 0 : Number(v) })}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={COLORS.textLight}
                      style={styles.miniInput}
                    />
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={styles.miniLbl}>Total</Text>
                    <Text style={styles.lineTotal}>{formatCurrency(line.total)}</Text>
                  </View>
                  {lines.length > 1 && (
                    <TouchableOpacity
                      onPress={() => setLines((p) => p.filter((_, i) => i !== idx))}
                      style={{ padding: 6 }}
                    >
                      <Trash2 size={15} color={COLORS.roseText} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}

            {/* Totals & GST */}
            <View style={styles.summaryBox}>
              <View style={styles.gstRow}>
                <Text style={styles.gstLbl}>GST:</Text>
                {[0, 18].map((pct) => (
                  <TouchableOpacity
                    key={pct}
                    onPress={() => setGstPercent(pct)}
                    style={[
                      styles.gstPill,
                      Number(gstPercent) === pct && { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
                    ]}
                  >
                    <Text
                      style={[
                        styles.gstPillTxt,
                        Number(gstPercent) === pct && { color: '#FFFFFF' },
                      ]}
                    >
                      {pct === 0 ? 'No GST' : '18% GST'}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TextInput
                  value={gstPercent ? String(gstPercent) : ''}
                  onChangeText={(v) => setGstPercent(v === '' ? 0 : Number(v))}
                  keyboardType="numeric"
                  placeholder="%"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.gstInput}
                />
              </View>

              <View style={styles.totRow}>
                <Text style={styles.totLbl}>Grand Total</Text>
                <Text style={styles.totVal}>{formatCurrency(grandTotal)}</Text>
              </View>

              {availAdvance > 0 && (
                <View style={styles.advPromptCard}>
                  <View style={styles.advPromptTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.advPromptTitle}>
                        Available Advance: {formatCurrency(availAdvance)}
                      </Text>
                      <Text style={styles.advPromptSub}>
                        Use available balance for this bill?
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => setAdvanceAdjusted(Math.min(availAdvance, grandTotal))}
                        style={styles.applyAdvBtn}
                      >
                        <Text style={styles.applyAdvTxt}>Apply</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setAdvanceAdjusted(0)}
                        style={styles.skipAdvBtn}
                      >
                        <Text style={styles.skipAdvTxt}>Skip</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={styles.miniLbl}>Advance Applied (₹)</Text>
                  <TextInput
                    value={advanceAdjusted ? String(advanceAdjusted) : ''}
                    onChangeText={(v) =>
                      setAdvanceAdjusted(
                        v === '' ? 0 : Math.min(Number(v), availAdvance, grandTotal)
                      )
                    }
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={COLORS.textLight}
                    style={styles.inlineInput}
                  />
                </View>
              )}

              <View style={styles.payRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.miniLbl}>Amount Paid Now (₹)</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TextInput
                      value={paidAmount ? String(paidAmount) : ''}
                      onChangeText={(v) => setPaidAmount(v === '' ? 0 : Number(v))}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={COLORS.textLight}
                      style={[styles.inlineInput, { flex: 1 }]}
                    />
                    <TouchableOpacity
                      onPress={() => setPaidAmount(Math.max(0, grandTotal - effectiveAdv))}
                      style={styles.fullBtn}
                    >
                      <Text style={styles.fullTxt}>Full</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.miniLbl}>Payment Mode</Text>
                  <TouchableOpacity
                    onPress={() => setPickerState({ kind: 'mode' })}
                    style={styles.selectBtn}
                  >
                    <Text style={styles.selectTxt} numberOfLines={1}>
                      {paymentMode}
                    </Text>
                    <ChevronDown size={14} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              {oldPendingDue > 0 && (
                <View style={styles.subRow}>
                  <Text style={styles.subLbl}>Previous Unpaid Due</Text>
                  <Text style={[styles.subVal, { color: COLORS.roseText }]}>
                    {formatCurrency(oldPendingDue)}
                  </Text>
                </View>
              )}
              {effectiveAdv > 0 && (
                <View style={styles.subRow}>
                  <Text style={[styles.subLbl, { color: COLORS.greenDark }]}>
                    Deducted from Advance
                  </Text>
                  <Text style={[styles.subVal, { color: COLORS.greenDark }]}>
                    - {formatCurrency(effectiveAdv)}
                  </Text>
                </View>
              )}
              {surplusAdvance > 0 && (
                <View style={styles.surplusBanner}>
                  <Text style={styles.surplusTxt}>Surplus Credited to Advance</Text>
                  <Text style={styles.surplusVal}>+ {formatCurrency(surplusAdvance)} Adv</Text>
                </View>
              )}

              <View style={styles.balRow}>
                <Text style={styles.balLbl}>
                  {surplusAdvance > 0 ? 'Net Advance After Bill' : 'Remaining Balance'}
                </Text>
                <Text
                  style={[
                    styles.balVal,
                    {
                      color:
                        surplusAdvance > 0
                          ? COLORS.greenDark
                          : balance > 0
                          ? COLORS.roseText
                          : COLORS.greenDark,
                    },
                  ]}
                >
                  {surplusAdvance > 0
                    ? `${formatCurrency(remainingCustAdv)} Advance`
                    : formatCurrency(balance)}
                </Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.foot}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelTxt}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={!customerId || saving}
              style={[styles.saveBtn, (!customerId || saving) && { opacity: 0.5 }]}
            >
              <Text style={styles.saveTxt}>
                {saving
                  ? 'Saving...'
                  : editingSale
                  ? 'Update Sale'
                  : openInvoiceOnSave
                  ? 'Save & Generate Invoice'
                  : 'Save Sale'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <SelectPickerModal
        visible={pickerState?.kind === 'cust'}
        onClose={() => setPickerState(null)}
        title="Select Customer"
        options={customers.map((c) => ({
          value: c.id,
          label: c.name,
          sub: c.advanceBalance > 0 ? `Adv: ${formatCurrency(c.advanceBalance)}` : c.phone,
        }))}
        addNewLabel="Add New Customer"
        onAddNew={() => {
          setShowInlineCust(true);
          setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 120);
        }}
        onSelect={(val) => {
          setCustomerId(val);
          setAdvanceAdjusted(0);
        }}
      />

      <SelectPickerModal
        visible={pickerState?.kind === 'item'}
        onClose={() => setPickerState(null)}
        title="Select Product"
        options={items.map((it) => ({
          value: it.id,
          label: it.name,
          sub: `Stock: ${it.stockQty} ${it.unit} • Ref Sale: ${formatCurrency(it.saleRate)}`,
        }))}
        addNewLabel="Add New Product"
        onAddNew={() => {
          setInlineProdIdx(pickerState?.idx ?? 0);
          setTimeout(() => scrollRef.current?.scrollTo({ y: 120, animated: true }), 120);
        }}
        onSelect={(val) => {
          const found = items.find((i) => i.id === val);
          if (found && pickerState?.idx !== undefined) {
            updateLine(pickerState.idx, {
              itemId: found.id,
              name: found.name,
              unit: found.unit || '',
              rate: found.saleRate,
            });
          }
        }}
      />

      <SelectPickerModal
        visible={pickerState?.kind === 'mode'}
        onClose={() => setPickerState(null)}
        title="Payment Mode"
        options={['Cash', 'UPI / PhonePe', 'Bank Transfer'].map((m) => ({ value: m, label: m }))}
        onSelect={setPaymentMode}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, maxHeight: '92%' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  body: { gap: 8, paddingBottom: 10 },
  label: { fontSize: 11.5, fontWeight: '700', color: COLORS.text, marginTop: 2 },
  custRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  selectBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: '#FFFFFF',
  },
  selectTxt: { fontSize: 12.5, color: COLORS.text, fontWeight: '600', flex: 1 },
  addIconBtn: {
    padding: 9,
    borderRadius: 10,
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
  },
  inlineBox: {
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  inlineTitle: { fontSize: 12, fontWeight: '800', color: COLORS.navy },
  inlineInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
    fontSize: 12.5,
    color: COLORS.text,
  },
  fieldLbl: { fontSize: 10.5, fontWeight: '700', color: COLORS.textMuted, marginBottom: 3 },
  inlineActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  smCancel: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  smCancelTxt: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  smSave: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.navy,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  smSaveTxt: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  itemsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  addLineBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  addLineTxt: { fontSize: 11.5, fontWeight: '800', color: COLORS.navy },
  lineBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 9,
    gap: 8,
  },
  lineMetrics: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  miniLbl: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted, marginBottom: 3 },
  miniInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 12.5,
    color: COLORS.text,
    textAlign: 'right',
  },
  lineTotal: { fontSize: 12.5, fontWeight: '800', color: COLORS.text, paddingVertical: 6 },
  summaryBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  gstRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gstLbl: { fontSize: 11.5, fontWeight: '700', color: COLORS.text },
  gstPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  gstPillTxt: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  gstInput: {
    width: 46,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
    fontSize: 11.5,
    color: COLORS.text,
    textAlign: 'right',
  },
  totRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totLbl: { fontSize: 13.5, fontWeight: '800', color: COLORS.text },
  totVal: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  payRow: { flexDirection: 'row', gap: 8 },
  fullBtn: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 9,
    justifyContent: 'center',
    borderRadius: 8,
  },
  fullTxt: { fontSize: 11, fontWeight: '800', color: COLORS.greenDark },
  balRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
  balLbl: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  balVal: { fontSize: 13, fontWeight: '800' },
  advPromptCard: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 9,
    gap: 6,
  },
  advPromptTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  advPromptTitle: { fontSize: 11.5, fontWeight: '800', color: COLORS.greenDark },
  advPromptSub: { fontSize: 10.5, color: COLORS.textMuted },
  applyAdvBtn: { backgroundColor: COLORS.greenActive, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 },
  applyAdvTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  skipAdvBtn: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7 },
  skipAdvTxt: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  subRow: { flexDirection: 'row', justifyContent: 'space-between' },
  subLbl: { fontSize: 11, color: COLORS.textMuted },
  subVal: { fontSize: 11.5, fontWeight: '700' },
  surplusBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  surplusTxt: { fontSize: 11, fontWeight: '800', color: COLORS.greenDark },
  surplusVal: { fontSize: 11.5, fontWeight: '800', color: COLORS.greenDark },
  foot: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelTxt: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.navy,
  },
  saveTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
});
