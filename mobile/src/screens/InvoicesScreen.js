import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { FileText, Search, Eye, Plus, ArrowLeft } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency, formatDate } from '../utils/formatters';
import { StatusBadge } from '../components/StatusBadge';

export const InvoicesScreen = ({ navigation, onOpenInvoice, onGenerateNewInvoice }) => {
  const { sales } = useApp();
  const [search, setSearch] = useState('');

  const filtered = sales.filter(
    (s) =>
      (s.invoiceNo || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.customerName || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <FileText size={21} color="#FFFFFF" />
          <View>
            <Text style={styles.bannerTitle}>Invoices</Text>
            <Text style={styles.bannerSub}>Generate, download PDF & share</Text>
          </View>
        </View>
        <TouchableOpacity onPress={onGenerateNewInvoice} style={styles.addBtn}>
          <Plus size={14} color="#FFFFFF" />
          <Text style={styles.addBtnTxt}>Generate</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.searchBox}>
          <Search size={15} color={COLORS.textLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search invoice number or customer..."
            placeholderTextColor={COLORS.textLight}
            style={styles.searchInput}
          />
        </View>

        {filtered.map((sale) => (
          <View key={sale.id} style={styles.card}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <View style={styles.topRow}>
                <Text style={styles.invNo}>{sale.invoiceNo}</Text>
                <StatusBadge status={sale.status} />
              </View>
              <Text style={styles.custName} numberOfLines={1}>
                {sale.customerName}
              </Text>
              <Text style={styles.metaTxt}>
                {formatDate(sale.date)} • Bal: {formatCurrency(sale.balance)}
              </Text>
            </View>

            <View style={styles.rightCol}>
              <Text style={styles.totalTxt}>{formatCurrency(sale.total)}</Text>
              <TouchableOpacity onPress={() => onOpenInvoice(sale)} style={styles.openBtn}>
                <Eye size={13} color="#FFFFFF" />
                <Text style={styles.openBtnTxt}>Open</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {filtered.length === 0 && (
          <Text style={styles.emptyTxt}>No invoices match your search.</Text>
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
  bannerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  backBtn: { padding: 7, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.16)' },
  bannerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  bannerSub: { color: '#DBEAFE', fontSize: 11, marginTop: 1 },
  addBtn: {
    backgroundColor: COLORS.greenActive,
    paddingHorizontal: 12,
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: COLORS.text, padding: 0 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  invNo: { fontSize: 12.5, fontWeight: '800', color: COLORS.navy },
  custName: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 3 },
  metaTxt: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  rightCol: { alignItems: 'flex-end', gap: 6 },
  totalTxt: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  openBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  openBtnTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  emptyTxt: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', paddingVertical: 24 },
});
