import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { X, Plus, Trash2, UserPlus, ChevronDown, Check, CheckSquare, Square } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, getTodayISO } from '../utils/formatters';
import { DateField } from './DateField';
import { SelectPickerModal } from './SelectPickerModal';

export const PurchaseFormModal = ({ visible, onClose, editingPurchase = null }) => {
  const { suppliers, items, payments, savePurchase, saveSupplier, saveItem } = useApp();
  const [supplierId, setSupplierId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [lines, setLines] = useState([{ itemId: '', name: '', qty: 1, rate: 0, total: 0 }]);
  const [advanceAdjusted, setAdvanceAdjusted] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [showAllProducts, setShowAllProducts] = useState(false);

  const [pickerState, setPickerState] = useState(null); // { kind: 'sup'|'item', idx?: number }

  // Inline Supplier & Product creation (no stacked popups)
  const [showInlineSup, setShowInlineSup] = useState(false);
  const [inlineSup, setInlineSup] = useState({
    name: '',
    phone: '',
    address: '',
    productIds: [],
  });
  const [inlineProdIdx, setInlineProdIdx] = useState(null);
  const [inlineProd, setInlineProd] = useState({ name: '', brand: 'NESA', purchaseRate: '' });
  const [saving, setSaving] = useState(false);

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);
  const mappedIds = selectedSupplier?.productIds || [];

  const availableItems = useMemo(() => {
    if (showAllProducts || mappedIds.length === 0) return items;
    return items.filter((it) => mappedIds.includes(it.id));
  }, [items, mappedIds, showAllProducts]);

  useEffect(() => {
    if (!visible) return;
    setShowInlineSup(false);
    setInlineProdIdx(null);
    setShowAllProducts(false);
    if (editingPurchase) {
      const linkedSurplus = payments
        .filter((p) => p.refBillId === editingPurchase.id && p.partyType === 'Supplier' && p.type === 'Advance')
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      setSupplierId(editingPurchase.supplierId);
      setDate(editingPurchase.date);
      setLines(editingPurchase.items || []);
      setAdvanceAdjusted(editingPurchase.advanceAdjusted || 0);
      setPaidAmount((Number(editingPurchase.paidAmount) || 0) + linkedSurplus);
    } else {
      const firstSup = suppliers[0];
      const supMapped = firstSup?.productIds || [];
      const supItems =
        supMapped.length > 0 ? items.filter((i) => supMapped.includes(i.id)) : items;
      const firstItem = supItems[0] || items[0];
      setSupplierId(firstSup?.id || '');
      setDate(getTodayISO());
      setLines(
        firstItem
          ? [
              {
                itemId: firstItem.id,
                name: firstItem.name,
                qty: 1,
                rate: firstItem.purchaseRate,
                total: firstItem.purchaseRate,
              },
            ]
          : [{ itemId: '', name: '', qty: 1, rate: 0, total: 0 }]
      );
      setAdvanceAdjusted(0);
      setPaidAmount(0);
    }
  }, [visible, editingPurchase]);

  const restoredAdvForEdit =
    editingPurchase && editingPurchase.supplierId === supplierId
      ? Number(editingPurchase.advanceAdjusted || 0)
      : 0;
  const availAdvance = Number(selectedSupplier?.advancePaid || 0) + restoredAdvForEdit;
  const grandTotal = Math.round(lines.reduce((sum, l) => sum + Number(l.total || 0), 0) * 100) / 100;
  const effectiveAdv =
    availAdvance > 0 ? Math.min(Number(advanceAdjusted) || 0, availAdvance, grandTotal) : 0;
  const dueAfterAdv = Math.max(0, grandTotal - effectiveAdv);
  const numPaidNow = Number(paidAmount) || 0;
  const surplusAdvance = Math.round(Math.max(0, numPaidNow - dueAfterAdv) * 100) / 100;
  const balance = Math.round(Math.max(0, dueAfterAdv - numPaidNow) * 100) / 100;
  const remainingSupAdv = Math.round(Math.max(0, availAdvance - effectiveAdv + surplusAdvance) * 100) / 100;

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

  const toggleInlineSupProduct = (prodId) => {
    setInlineSup((f) => ({
      ...f,
      productIds: f.productIds.includes(prodId)
        ? f.productIds.filter((id) => id !== prodId)
        : [...f.productIds, prodId],
    }));
  };

  const handleSaveInlineSupplier = async () => {
    if (!inlineSup.name.trim() || !inlineSup.phone.trim()) return;
    const saved = await saveSupplier({
      ...inlineSup,
      advancePaid: 0,
      productIds: inlineSup.productIds || [],
    });
    if (saved?.id) {
      setSupplierId(saved.id);
      setAdvanceAdjusted(0);
    }
    setInlineSup({ name: '', phone: '', address: '', productIds: [] });
    setShowInlineSup(false);
  };

  const handleSaveInlineProduct = async () => {
    if (!inlineProd.name.trim() || inlineProdIdx === null) return;
    const saved = await saveItem({
      ...inlineProd,
      purchaseRate: Number(inlineProd.purchaseRate) || 0,
      saleRate: 0,
      stockQty: 0,
      minStock: 5,
      unit: 'pcs',
      imageUrl: '',
    });
    if (saved?.id) {
      updateLine(inlineProdIdx, {
        itemId: saved.id,
        name: saved.name,
        rate: saved.purchaseRate || 0,
      });
    }
    setInlineProd({ name: '', brand: 'NESA', purchaseRate: '' });
    setInlineProdIdx(null);
  };

  const handleSubmit = async () => {
    if (!supplierId || saving) return;
    setSaving(true);
    try {
      await savePurchase({
        ...(editingPurchase || {}),
        supplierId,
        supplierName: selectedSupplier?.name || 'Supplier',
        date,
        items: lines.filter((l) => l.name && l.qty > 0),
        advanceAdjusted: effectiveAdv,
        paidAmount: Number(paidAmount) || 0,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.head}>
            <Text style={styles.title}>
              {editingPurchase ? `Edit Purchase (${editingPurchase.billNo})` : 'Add New Purchase'}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Text style={styles.label}>Supplier</Text>
            <View style={styles.supRow}>
              <TouchableOpacity
                onPress={() => setPickerState({ kind: 'sup' })}
                style={[styles.selectBtn, { flex: 1 }]}
              >
                <Text style={styles.selectTxt}>
                  {selectedSupplier?.name || 'Select or add supplier...'}
                </Text>
                <ChevronDown size={16} color={COLORS.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowInlineSup((v) => !v)}
                style={[styles.addIconBtn, showInlineSup && { backgroundColor: COLORS.greenActive }]}
              >
                <UserPlus size={16} color={showInlineSup ? '#FFFFFF' : COLORS.greenDark} />
              </TouchableOpacity>
            </View>

            {showInlineSup && (
              <View style={styles.inlineBox}>
                <Text style={styles.inlineTitle}>New Supplier Details</Text>
                <TextInput
                  value={inlineSup.name}
                  onChangeText={(v) => setInlineSup((f) => ({ ...f, name: v }))}
                  placeholder="Supplier Name *"
                  style={styles.inlineInput}
                />
                <TextInput
                  value={inlineSup.phone}
                  onChangeText={(v) => setInlineSup((f) => ({ ...f, phone: v }))}
                  placeholder="Phone Number *"
                  keyboardType="phone-pad"
                  style={styles.inlineInput}
                />
                <TextInput
                  value={inlineSup.address}
                  onChangeText={(v) => setInlineSup((f) => ({ ...f, address: v }))}
                  placeholder="Address (Optional)"
                  style={styles.inlineInput}
                />
                <Text style={styles.assignLbl}>
                  Assign Supplier Products ({inlineSup.productIds.length} selected)
                </Text>
                <ScrollView style={styles.prodChecklist} nestedScrollEnabled>
                  {items.map((it) => {
                    const checked = inlineSup.productIds.includes(it.id);
                    return (
                      <TouchableOpacity
                        key={it.id}
                        onPress={() => toggleInlineSupProduct(it.id)}
                        style={styles.checkRow}
                      >
                        <Text style={styles.checkTxt} numberOfLines={1}>
                          {it.name}
                        </Text>
                        {checked ? (
                          <CheckSquare size={16} color={COLORS.greenActive} />
                        ) : (
                          <Square size={16} color={COLORS.textLight} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <View style={styles.inlineActions}>
                  <TouchableOpacity onPress={() => setShowInlineSup(false)} style={styles.smCancel}>
                    <Text style={styles.smCancelTxt}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleSaveInlineSupplier} style={styles.smSave}>
                    <Check size={13} color="#FFFFFF" />
                    <Text style={styles.smSaveTxt}>Save & Select</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <Text style={styles.label}>Purchase Date</Text>
            <DateField value={date} onChange={setDate} />

            <View style={styles.itemsHead}>
              <Text style={styles.label}>
                Items {mappedIds.length > 0 && !showAllProducts ? '(Supplier)' : '(All)'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                {mappedIds.length > 0 && (
                  <TouchableOpacity onPress={() => setShowAllProducts((v) => !v)}>
                    <Text style={styles.toggleAllTxt}>
                      {showAllProducts ? 'Filter Supplier' : 'Show All'}
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() =>
                    setLines((p) => [...p, { itemId: '', name: '', qty: 1, rate: 0, total: 0 }])
                  }
                  style={styles.addLineBtn}
                >
                  <Plus size={13} color={COLORS.navy} />
                  <Text style={styles.addLineTxt}>Add Line</Text>
                </TouchableOpacity>
              </View>
            </View>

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
                    <Text style={styles.miniLbl}>Qty</Text>
                    <TextInput
                      value={line.qty ? String(line.qty) : ''}
                      onChangeText={(v) => updateLine(idx, { qty: v === '' ? 0 : Number(v) })}
                      keyboardType="numeric"
                      placeholder="1"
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

            {inlineProdIdx !== null && (
              <View style={[styles.inlineBox, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
                <Text style={[styles.inlineTitle, { color: COLORS.navy }]}>New Product</Text>
                <TextInput
                  value={inlineProd.name}
                  onChangeText={(v) => setInlineProd((f) => ({ ...f, name: v }))}
                  placeholder="Product Name *"
                  style={styles.inlineInput}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={inlineProd.brand}
                    onChangeText={(v) => setInlineProd((f) => ({ ...f, brand: v }))}
                    placeholder="Brand"
                    style={[styles.inlineInput, { flex: 1 }]}
                  />
                  <TextInput
                    value={inlineProd.purchaseRate}
                    onChangeText={(v) => setInlineProd((f) => ({ ...f, purchaseRate: v }))}
                    placeholder="Purchase ₹"
                    keyboardType="numeric"
                    style={[styles.inlineInput, { flex: 1 }]}
                  />
                </View>
                <View style={styles.inlineActions}>
                  <TouchableOpacity onPress={() => setInlineProdIdx(null)} style={styles.smCancel}>
                    <Text style={styles.smCancelTxt}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveInlineProduct}
                    style={[styles.smSave, { backgroundColor: COLORS.navy }]}
                  >
                    <Check size={13} color="#FFFFFF" />
                    <Text style={styles.smSaveTxt}>Save & Select</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <View style={styles.summaryBox}>
              <View style={styles.totRow}>
                <Text style={styles.totLbl}>Grand Total</Text>
                <Text style={styles.totVal}>{formatCurrency(grandTotal)}</Text>
              </View>

              {availAdvance > 0 && (
                <View style={styles.advPromptCard}>
                  <View style={styles.advPromptTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.advPromptTitle}>
                        Supplier Advance: {formatCurrency(availAdvance)}
                      </Text>
                      <Text style={styles.advPromptSub}>
                        Adjust available advance on this bill?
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
                    style={styles.inlineInput}
                  />
                </View>
              )}

              <View>
                <Text style={styles.miniLbl}>Amount Paid Now (₹)</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TextInput
                    value={paidAmount ? String(paidAmount) : ''}
                    onChangeText={(v) => setPaidAmount(v === '' ? 0 : Number(v))}
                    keyboardType="numeric"
                    placeholder="0"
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

              {surplusAdvance > 0 && (
                <View style={styles.surplusBanner}>
                  <Text style={styles.surplusTxt}>Surplus Credited to Advance</Text>
                  <Text style={styles.surplusVal}>+ {formatCurrency(surplusAdvance)} Adv</Text>
                </View>
              )}

              <View style={styles.balRow}>
                <Text style={styles.balLbl}>
                  {surplusAdvance > 0 ? 'Net Supplier Advance' : 'Payable Balance'}
                </Text>
                <Text
                  style={[
                    styles.balVal,
                    {
                      color:
                        surplusAdvance > 0
                          ? COLORS.navy
                          : balance > 0
                          ? COLORS.roseText
                          : COLORS.greenDark,
                    },
                  ]}
                >
                  {surplusAdvance > 0
                    ? `${formatCurrency(remainingSupAdv)} Advance`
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
              disabled={!supplierId || saving}
              style={[styles.saveBtn, (!supplierId || saving) && { opacity: 0.5 }]}
            >
              <Text style={styles.saveTxt}>
                {saving ? 'Saving...' : editingPurchase ? 'Update Purchase' : 'Save Purchase'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <SelectPickerModal
        visible={pickerState?.kind === 'sup'}
        onClose={() => setPickerState(null)}
        title="Select Supplier"
        options={suppliers.map((s) => ({
          value: s.id,
          label: s.name,
          sub: s.advancePaid > 0 ? `Adv: ${formatCurrency(s.advancePaid)}` : s.phone,
        }))}
        addNewLabel="+ Add New Supplier"
        onAddNew={() => setShowInlineSup(true)}
        onSelect={(val) => {
          setSupplierId(val);
          setAdvanceAdjusted(0);
          setShowAllProducts(false);
        }}
      />

      <SelectPickerModal
        visible={pickerState?.kind === 'item'}
        onClose={() => setPickerState(null)}
        title="Select Product"
        options={availableItems.map((it) => ({
          value: it.id,
          label: it.name,
          sub: `Ref Purchase: ${formatCurrency(it.purchaseRate)} • Stock: ${it.stockQty}`,
        }))}
        addNewLabel="+ Add New Product"
        onAddNew={() => setInlineProdIdx(pickerState?.idx ?? 0)}
        onSelect={(val) => {
          const found = items.find((i) => i.id === val);
          if (found && pickerState?.idx !== undefined) {
            updateLine(pickerState.idx, {
              itemId: found.id,
              name: found.name,
              rate: found.purchaseRate,
            });
          }
        }}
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
  supRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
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
    backgroundColor: COLORS.greenSoftBg,
    borderWidth: 1,
    borderColor: COLORS.greenSoftBorder,
  },
  inlineBox: {
    backgroundColor: COLORS.greenSoftBg,
    borderWidth: 1,
    borderColor: COLORS.greenSoftBorder,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  inlineTitle: { fontSize: 12, fontWeight: '800', color: COLORS.greenDark },
  inlineInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
    fontSize: 12.5,
  },
  assignLbl: { fontSize: 11, fontWeight: '800', color: COLORS.greenDark },
  prodChecklist: {
    maxHeight: 110,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
  },
  checkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  checkTxt: { fontSize: 12, color: COLORS.text, flex: 1, paddingRight: 8 },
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
    backgroundColor: COLORS.greenActive,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  smSaveTxt: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  itemsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  toggleAllTxt: { fontSize: 11, fontWeight: '700', color: COLORS.greenDark, textDecorationLine: 'underline' },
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
  totRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totLbl: { fontSize: 13.5, fontWeight: '800', color: COLORS.text },
  totVal: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  fullBtn: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 10,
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
    backgroundColor: COLORS.blueSoftBg,
    borderWidth: 1,
    borderColor: COLORS.blueSoftBorder,
    borderRadius: 10,
    padding: 9,
    gap: 6,
  },
  advPromptTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  advPromptTitle: { fontSize: 11.5, fontWeight: '800', color: COLORS.navy },
  advPromptSub: { fontSize: 10.5, color: COLORS.textMuted },
  applyAdvBtn: { backgroundColor: COLORS.navy, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 },
  applyAdvTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  skipAdvBtn: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7 },
  skipAdvTxt: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  surplusBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  surplusTxt: { fontSize: 11, fontWeight: '800', color: COLORS.navy },
  surplusVal: { fontSize: 11.5, fontWeight: '800', color: COLORS.navy },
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
    backgroundColor: COLORS.greenActive,
  },
  saveTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
});
