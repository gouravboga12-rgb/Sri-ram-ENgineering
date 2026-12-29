import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import {
  LayoutGrid,
  Users,
  Truck,
  Boxes,
  FileText,
  HandCoins,
  TrendingUp,
  BookOpen,
  History,
  CalendarDays,
  ChevronRight,
  LogOut,
  Wallet,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';

export const MoreScreen = ({ navigation }) => {
  const { logout } = useApp();

  const tiles = [
    {
      route: 'Parties',
      params: { kind: 'Customer' },
      title: 'Customers',
      desc: 'Add & manage customers',
      icon: Users,
      bg: COLORS.blueSoftBg,
      border: COLORS.blueSoftBorder,
      color: COLORS.navy,
    },
    {
      route: 'Parties',
      params: { kind: 'Supplier' },
      title: 'Suppliers',
      desc: 'Assign products & ledgers',
      icon: Truck,
      bg: COLORS.greenSoftBg,
      border: COLORS.greenSoftBorder,
      color: COLORS.greenActive,
    },
    {
      route: 'Inventory',
      title: 'Inventory',
      desc: 'Products, photos & stock',
      icon: Boxes,
      bg: COLORS.amberSoftBg,
      border: COLORS.amberSoftBorder,
      color: COLORS.amberText,
    },
    {
      route: 'Invoices',
      title: 'Invoices',
      desc: 'Generate, PDF & share',
      icon: FileText,
      bg: COLORS.purpleSoftBg,
      border: COLORS.purpleSoftBorder,
      color: COLORS.purpleText,
    },
    {
      route: 'AdvancesPayments',
      title: 'Advances & Payments',
      desc: 'Record & adjust balances',
      icon: HandCoins,
      bg: COLORS.roseSoftBg,
      border: COLORS.roseSoftBorder,
      color: COLORS.roseText,
    },
    {
      route: 'ProfitLoss',
      title: 'Profit & Loss',
      desc: 'Income, cost & net P&L',
      icon: TrendingUp,
      bg: '#E8F4FA',
      border: '#C2E0F2',
      color: '#0369A1',
    },
    {
      route: 'AccountLedger',
      title: 'Account Ledger',
      desc: 'Party credit & repayments',
      icon: BookOpen,
      bg: COLORS.amberSoftBg,
      border: COLORS.amberSoftBorder,
      color: '#EA580C',
    },
    {
      route: 'TransactionHistory',
      title: 'Transaction History',
      desc: 'Day Book & audit trail',
      icon: History,
      bg: '#E8F7F4',
      border: '#C2EAE2',
      color: '#0F766E',
    },
    {
      route: 'PettyCash',
      title: 'Petty Cash',
      desc: 'Daily operating expenses',
      icon: Wallet,
      bg: COLORS.roseSoftBg,
      border: COLORS.roseSoftBorder,
      color: COLORS.roseText,
    },
    {
      route: 'ReportsTab',
      title: 'Reports',
      desc: 'Generate & download',
      icon: CalendarDays,
      bg: '#EEF1FC',
      border: '#CCD5F5',
      color: '#4338CA',
    },
  ];

  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <LayoutGrid size={22} color="#FFFFFF" />
        <View>
          <Text style={styles.bannerTitle}>More</Text>
          <Text style={styles.bannerSub}>Manage business, data and transactions</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.grid}>
          {tiles.map((t) => {
            const Icon = t.icon;
            return (
              <TouchableOpacity
                key={t.title}
                onPress={() =>
                  t.route === 'ReportsTab'
                    ? navigation.navigate('Reports')
                    : navigation.navigate(t.route, t.params)
                }
                style={[styles.tile, { backgroundColor: t.bg, borderColor: t.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Icon size={22} color={t.color} />
                  <Text style={styles.tileTitle}>{t.title}</Text>
                  <Text style={styles.tileDesc}>{t.desc}</Text>
                </View>
                <ChevronRight size={16} color={COLORS.textLight} />
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity onPress={logout} style={styles.logoutCard}>
          <View style={styles.logoutLeft}>
            <LogOut size={20} color={COLORS.roseText} />
            <View>
              <Text style={styles.logoutTitle}>Logout</Text>
              <Text style={styles.logoutSub}>Sign out from your account</Text>
            </View>
          </View>
          <ChevronRight size={16} color="#FB7185" />
        </TouchableOpacity>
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
    gap: 10,
  },
  bannerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  bannerSub: { color: '#DBEAFE', fontSize: 11 },
  body: { padding: 12, gap: 12, paddingBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: '48.8%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.navy, marginTop: 6 },
  tileDesc: { fontSize: 10, color: COLORS.textMuted, marginTop: 2 },
  logoutCard: {
    backgroundColor: COLORS.roseSoftBg,
    borderWidth: 1,
    borderColor: COLORS.roseSoftBorder,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoutLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoutTitle: { fontSize: 14, fontWeight: '800', color: COLORS.roseText },
  logoutSub: { fontSize: 11, color: COLORS.textMuted },
});
