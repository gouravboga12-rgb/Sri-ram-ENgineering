import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  StyleSheet,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  Boxes,
  Plus,
  Search,
  Edit3,
  Trash2,
  AlertTriangle,
  History,
  Upload,
  Camera,
  Image as ImageIcon,
  Minus,
  ArrowLeft,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate, formatQtyUnit, UNIT_SUGGESTIONS } from '../utils/formatters';
import { uploadImageToCloudinary } from '../api/cloudinary';

export const InventoryScreen = ({ navigation }) => {
  const {
    items,
    stockMovements = [],
    saveItem,
    deleteItem,
    adjustStock,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [view, setView] = useState('list'); // 'list' | 'form' | 'ledger'
  const [editing, setEditing] = useState(null);
  const [ledgerItemId, setLedgerItemId] = useState(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    sku: '',
    name: '',
    brand: '',
    unit: 'pcs',
    purchaseRate: '',
    saleRate: '',
    stockQty: '0',
    minStock: '5',
    imageUrl: '',
  });

  const openForm = (item = null) => {
    setEditing(item);
    setForm(
      item
        ? {
            sku: item.sku || '',
            name: item.name || '',
            brand: item.brand || '',
            unit: item.unit || 'pcs',
            purchaseRate: String(item.purchaseRate ?? ''),
            saleRate: String(item.saleRate ?? ''),
            stockQty: String(item.stockQty ?? 0),
            minStock: String(item.minStock ?? 5),
            imageUrl: item.imageUrl || '',
          }
        : {
            sku: '',
            name: '',
            brand: '',
            unit: 'pcs',
            purchaseRate: '',
            saleRate: '',
            stockQty: '0',
            minStock: '5',
            imageUrl: '',
          }
    );
    setView('form');
  };

  const pickImage = async (fromCamera) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(
          fromCamera ? 'Camera permission is required' : 'Gallery permission is required',
          'error'
        );
        return;
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.65,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.65,
            base64: true,
          });
      if (res.canceled || !res.assets?.length) return;
      setUploadingImg(true);
      const url = await uploadImageToCloudinary(res.assets[0]);
      setForm((f) => ({ ...f, imageUrl: url }));
      showToast('Product photo uploaded');
    } catch (err) {
      showToast(err.message || 'Image upload failed', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const commitSave = async (qty) => {
    try {
      setSaving(true);
      await saveItem({
        ...(editing || {}),
        ...form,
        sku: form.sku.trim(),
        brand: form.brand.trim(),
        name: form.name.trim(),
        purchaseRate: Number(form.purchaseRate) || 0,
        saleRate: Number(form.saleRate) || 0,
        stockQty: qty,
        minStock: Number(form.minStock) || 0,
      });
      setView('list');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      showToast('Product Name is required', 'error');
      return;
    }
    const qty = Number(form.stockQty) || 0;
    if (!editing && qty > 0) {
      Alert.alert(
        'Opening Stock Alert',
        `Stock should normally be added via Purchases from a supplier.\n\nYou entered an opening stock of ${qty} ${form.unit}. Do you still want to add this product with ${qty} stock?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Confirm & Add', onPress: () => commitSave(qty) },
        ]
      );
      return;
    }
    commitSave(qty);
  };

  const filtered = items.filter((i) => {
    const q = search.trim().toLowerCase();
    const matches =
      !q ||
      (i.name || '').toLowerCase().includes(q) ||
      (i.brand || '').toLowerCase().includes(q) ||
      (i.sku || '').toLowerCase().includes(q);
    if (!matches) return false;
    if (lowOnly) return Number(i.stockQty || 0) <= Number(i.minStock || 5);
    return true;
  });

  const totalCostValue = items.reduce(
    (sum, i) => sum + Number(i.stockQty || 0) * Number(i.purchaseRate || 0),
    0
  );
  const lowCount = items.filter(
    (i) => Number(i.stockQty || 0) <= Number(i.minStock || 5)
  ).length;

  const ledgerItem = items.find((i) => i.id === ledgerItemId) || null;
  const itemMovements = ledgerItem
    ? stockMovements.filter((m) => m.itemId === ledgerItem.id)
    : [];

  // --- Sub-view: Add / Edit Product ---
  if (view === 'form') {
    return (
      <View style={styles.root}>
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity onPress={() => setView('list')} style={styles.backBtn}>
              <ArrowLeft size={19} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                {editing ? 'Edit Product' : 'Add Product'}
              </Text>
              <Text style={styles.bannerSub} numberOfLines={1}>Inventory catalog</Text>
            </View>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.formCard}>
            {/* Image Picker */}
            <View style={styles.imgPickerRow}>
              {form.imageUrl ? (
                <Image source={{ uri: form.imageUrl }} style={styles.previewImg} />
              ) : (
                <View style={styles.imgPlaceholder}>
                  <ImageIcon size={24} color={COLORS.textLight} />
                </View>
              )}
              <View style={{ flex: 1, gap: 6 }}>
                <View style={styles.uploadBtns}>
                  <TouchableOpacity
                    disabled={uploadingImg}
                    onPress={() => pickImage(false)}
                    style={styles.uploadBtn}
                  >
                    <Upload size={13} color="#FFFFFF" />
                    <Text style={styles.uploadBtnTxt}>
                      {uploadingImg ? 'Uploading...' : 'Gallery'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={uploadingImg}
                    onPress={() => pickImage(true)}
                    style={styles.cameraBtn}
                  >
                    <Camera size={13} color={COLORS.navy} />
                    <Text style={styles.cameraBtnTxt}>Camera</Text>
                  </TouchableOpacity>
                </View>
                {!!form.imageUrl && (
                  <TouchableOpacity onPress={() => setForm((f) => ({ ...f, imageUrl: '' }))}>
                    <Text style={styles.removeImgTxt}>Remove photo</Text>
                  </TouchableOpacity>
                )}
                <Text style={styles.imgHint}>Motor, pump or part image</Text>
              </View>
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>SKU / Code (Optional)</Text>
                <TextInput
                  value={form.sku}
                  onChangeText={(v) => setForm((f) => ({ ...f, sku: v }))}
                  placeholder="Optional"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Brand (Optional)</Text>
                <TextInput
                  value={form.brand}
                  onChangeText={(v) => setForm((f) => ({ ...f, brand: v }))}
                  placeholder="Optional"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>
            </View>

            <View>
              <Text style={styles.label}>Product Name *</Text>
              <TextInput
                value={form.name}
                onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                placeholder="Enter product name"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Purchase Rate (₹)</Text>
                <TextInput
                  value={form.purchaseRate}
                  onChangeText={(v) => setForm((f) => ({ ...f, purchaseRate: v }))}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Default Sale Rate (₹)</Text>
                <TextInput
                  value={form.saleRate}
                  onChangeText={(v) => setForm((f) => ({ ...f, saleRate: v }))}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.row3}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label} numberOfLines={1}>
                  Stock Qty ({form.unit || 'unit'})
                </Text>
                <TextInput
                  value={form.stockQty}
                  onChangeText={(v) => setForm((f) => ({ ...f, stockQty: v }))}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Unit</Text>
                <TextInput
                  value={form.unit}
                  onChangeText={(v) => setForm((f) => ({ ...f, unit: v }))}
                  placeholder="pcs, meters, kg"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Low Alert</Text>
                <TextInput
                  value={form.minStock}
                  onChangeText={(v) => setForm((f) => ({ ...f, minStock: v }))}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.unitChipsWrap}>
              <Text style={styles.unitChipsLbl}>Quick unit:</Text>
              {UNIT_SUGGESTIONS.map((u) => {
                const active = String(form.unit || '').trim().toLowerCase() === u;
                return (
                  <TouchableOpacity
                    key={u}
                    onPress={() => setForm((f) => ({ ...f, unit: u }))}
                    style={[styles.unitChip, active && styles.unitChipActive]}
                  >
                    <Text style={[styles.unitChipTxt, active && styles.unitChipTxtActive]}>
                      {u}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.formActions}>
              <TouchableOpacity onPress={() => setView('list')} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={saving} onPress={handleSave} style={styles.saveBtn}>
                <Text style={styles.saveBtnTxt}>{saving ? 'Saving...' : 'Save Product'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // --- Sub-view: Stock Ledger ---
  if (view === 'ledger' && ledgerItem) {
    return (
      <View style={styles.root}>
        <View style={styles.banner}>
          <View style={styles.bannerLeft}>
            <TouchableOpacity onPress={() => setView('list')} style={styles.backBtn}>
              <ArrowLeft size={19} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                Stock Ledger • {ledgerItem.name}
              </Text>
              <Text style={styles.bannerSub}>
                Current Stock: {ledgerItem.stockQty} {ledgerItem.unit}
              </Text>
            </View>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.ledgerCard}>
            {itemMovements.map((m, idx) => (
              <View key={m.id} style={[styles.ledgerRow, idx > 0 && styles.divider]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ledgerType}>{m.type}</Text>
                  <Text style={styles.ledgerSub}>
                    {formatDate(m.date)} • Ref: {m.ref} • Rate: {formatCurrency(m.rate)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.ledgerDelta,
                    { color: m.delta >= 0 ? COLORS.greenDark : COLORS.roseText },
                  ]}
                >
                  {m.delta >= 0
                    ? `+${formatQtyUnit(m.delta, ledgerItem.unit)}`
                    : formatQtyUnit(m.delta, ledgerItem.unit)}
                </Text>
              </View>
            ))}
            {itemMovements.length === 0 && (
              <Text style={styles.emptyTxt}>
                Stock movements from purchases and sales will appear here.
              </Text>
            )}
          </View>
        </ScrollView>
      </View>
    );
  }

  // --- Main Inventory List ---
  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <Boxes size={21} color="#FFFFFF" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.bannerTitle} numberOfLines={1}>Inventory</Text>
            <Text style={styles.bannerSub} numberOfLines={1}>Motors, pumps & electronics stock</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => openForm(null)} style={styles.addBtn}>
          <Plus size={15} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Add Product</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.statRow3}>
          <View style={[styles.statBox3, { backgroundColor: COLORS.blueSoftBg, borderColor: COLORS.blueSoftBorder }]}>
            <Text style={styles.statLabel}>Products</Text>
            <Text style={[styles.statVal3, { color: COLORS.navy }]}>{items.length}</Text>
          </View>
          <View style={[styles.statBox3, { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder }]}>
            <Text style={styles.statLabel}>Stock Value</Text>
            <Text style={[styles.statVal3, { color: COLORS.greenDark }]} numberOfLines={1}>
              {formatCurrency(totalCostValue)}
            </Text>
          </View>
          <View style={[styles.statBox3, { backgroundColor: COLORS.amberSoftBg, borderColor: COLORS.amberSoftBorder }]}>
            <Text style={styles.statLabel}>Low Stock</Text>
            <Text style={[styles.statVal3, { color: COLORS.amberText }]}>{lowCount}</Text>
          </View>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={15} color={COLORS.textLight} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search motor, pump, pipe or SKU..."
              placeholderTextColor={COLORS.textLight}
              style={styles.searchInput}
            />
          </View>
          <TouchableOpacity
            onPress={() => setLowOnly((v) => !v)}
            style={[styles.lowBtn, lowOnly && styles.lowBtnActive]}
          >
            <Text style={[styles.lowBtnTxt, lowOnly && styles.lowBtnTxtActive]}>Low Stock</Text>
          </TouchableOpacity>
        </View>

        {filtered.map((item) => {
          const low = Number(item.stockQty || 0) <= Number(item.minStock || 5);
          return (
            <View key={item.id} style={styles.itemCard}>
              <View style={styles.itemTop}>
                <View style={styles.itemInfoLeft}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={styles.thumbImg} />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <ImageIcon size={20} color={COLORS.textLight} />
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <View style={styles.badgeRow}>
                      {!!item.brand && (
                        <View style={styles.brandTag}>
                          <Text style={styles.brandTagTxt}>{item.brand}</Text>
                        </View>
                      )}
                      {!!item.sku && <Text style={styles.skuTxt}>{item.sku}</Text>}
                      <View
                        style={[
                          styles.stockBadge,
                          low
                            ? { backgroundColor: COLORS.roseSoftBg, borderColor: COLORS.roseSoftBorder }
                            : { backgroundColor: COLORS.greenSoftBg, borderColor: COLORS.greenSoftBorder },
                        ]}
                      >
                        {low && <AlertTriangle size={10} color={COLORS.roseText} />}
                        <Text
                          style={[
                            styles.stockBadgeTxt,
                            { color: low ? COLORS.roseText : COLORS.greenDark },
                          ]}
                        >
                          {low ? 'Low Stock' : 'In Stock'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {item.name}
                    </Text>
                  </View>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.qtyVal}>
                    {item.stockQty} <Text style={styles.qtyUnit}>{item.unit}</Text>
                  </Text>
                  <View style={styles.stepper}>
                    <TouchableOpacity
                      onPress={() => adjustStock(item.id, -1, 'Quick Stock Out')}
                      style={styles.stepMinus}
                    >
                      <Minus size={12} color={COLORS.text} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => adjustStock(item.id, 1, 'Quick Stock In')}
                      style={styles.stepPlus}
                    >
                      <Plus size={12} color={COLORS.greenDark} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <View style={styles.rateRow}>
                <View style={styles.rateBox}>
                  <Text style={styles.rateLbl}>Purchase Rate</Text>
                  <Text style={styles.rateVal}>{formatCurrency(item.purchaseRate)}</Text>
                </View>
                <View style={[styles.rateBox, styles.saleRateBox]}>
                  <Text style={styles.rateLbl}>Sale Rate</Text>
                  <Text style={[styles.rateVal, { color: COLORS.greenDark }]}>
                    {formatCurrency(item.saleRate)}
                  </Text>
                </View>
              </View>

              <View style={styles.itemFooter}>
                <TouchableOpacity
                  onPress={() => {
                    setLedgerItemId(item.id);
                    setView('ledger');
                  }}
                  style={styles.footerLink}
                >
                  <History size={13} color={COLORS.navy} />
                  <Text style={styles.footerLinkTxt}>Stock Ledger</Text>
                </TouchableOpacity>

                <View style={styles.footerRight}>
                  <TouchableOpacity onPress={() => openForm(item)} style={styles.footerLink}>
                    <Edit3 size={13} color={COLORS.textMuted} />
                    <Text style={styles.editTxt}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert('Delete Product', `Delete ${item.name}?`, [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => deleteItem(item.id) },
                      ])
                    }
                    style={styles.footerLink}
                  >
                    <Trash2 size={13} color={COLORS.roseText} />
                    <Text style={styles.delTxt}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}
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
  backBtn: {
    padding: 7,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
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
  statRow3: { flexDirection: 'row', gap: 8 },
  statBox3: { flex: 1, padding: 9, borderRadius: 11, borderWidth: 1 },
  statLabel: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted },
  statVal3: { fontSize: 13.5, fontWeight: '800', marginTop: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: COLORS.text, padding: 0 },
  lowBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 20,
  },
  lowBtnActive: { backgroundColor: '#E11D48', borderColor: '#E11D48' },
  lowBtnTxt: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  lowBtnTxtActive: { color: '#FFFFFF' },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  itemInfoLeft: { flex: 1, flexDirection: 'row', gap: 10 },
  thumbImg: { width: 52, height: 52, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border },
  thumbPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  brandTag: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  brandTagTxt: { fontSize: 9.5, fontWeight: '700', color: COLORS.navy },
  skuTxt: { fontSize: 10, color: COLORS.textLight, fontWeight: '600' },
  stockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  stockBadgeTxt: { fontSize: 9.5, fontWeight: '700' },
  itemTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.navy, marginTop: 4 },
  qtyVal: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  qtyUnit: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  stepper: { flexDirection: 'row', gap: 5, marginTop: 4 },
  stepMinus: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPlus: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: COLORS.greenSoftBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rateRow: { flexDirection: 'row', gap: 8 },
  rateBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  saleRateBox: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  rateLbl: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted },
  rateVal: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  footerLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerLinkTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.navy },
  footerRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  editTxt: { fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted },
  delTxt: { fontSize: 11.5, fontWeight: '600', color: COLORS.roseText },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 11,
  },
  imgPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  previewImg: { width: 58, height: 58, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border },
  imgPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtns: { flexDirection: 'row', gap: 8 },
  uploadBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  uploadBtnTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  cameraBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cameraBtnTxt: { color: COLORS.navy, fontSize: 11.5, fontWeight: '700' },
  removeImgTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.roseText },
  imgHint: { fontSize: 10.5, color: COLORS.textMuted },
  row2: { flexDirection: 'row', gap: 10 },
  row3: { flexDirection: 'row', gap: 8 },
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
  divider: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  ledgerType: { fontSize: 12.5, fontWeight: '700', color: COLORS.text },
  ledgerSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  ledgerDelta: { fontSize: 13.5, fontWeight: '800' },
  emptyTxt: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: 24 },
  unitChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: -2,
  },
  unitChipsLbl: { fontSize: 10.5, fontWeight: '600', color: COLORS.textLight, marginRight: 2 },
  unitChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
  },
  unitChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  unitChipTxt: { fontSize: 10.5, fontWeight: '700', color: COLORS.textMuted },
  unitChipTxtActive: { color: '#FFFFFF' },
});
