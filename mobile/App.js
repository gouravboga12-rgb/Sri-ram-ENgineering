import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  StatusBar,
} from 'react-native';
import * as Updates from 'expo-updates';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  Home,
  ShoppingCart,
  Package,
  BarChart3,
  LayoutGrid,
} from 'lucide-react-native';

import { AppProvider, useApp } from './src/context/AppContext';
import { COLORS } from './src/theme/colors';
import { AppHeader } from './src/components/AppHeader';
import { ToastBanner } from './src/components/ToastBanner';
import { ExportReadyModal } from './src/components/ExportReadyModal';
import { ChangePasswordModal } from './src/components/ChangePasswordModal';
import { SaleFormModal } from './src/components/SaleFormModal';
import { PurchaseFormModal } from './src/components/PurchaseFormModal';
import { RecordPaymentModal } from './src/components/RecordPaymentModal';
import { InvoicePreviewScreen } from './src/components/InvoicePreviewModal';

import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SalesScreen } from './src/screens/SalesScreen';
import { PurchasesScreen } from './src/screens/PurchasesScreen';
import { ReportsScreen } from './src/screens/ReportsScreen';
import { MoreScreen } from './src/screens/MoreScreen';
import { SaleDetailScreen } from './src/screens/SaleDetailScreen';
import { PurchaseDetailScreen } from './src/screens/PurchaseDetailScreen';
import { ReportDetailScreen } from './src/screens/ReportDetailScreen';
import { InventoryScreen } from './src/screens/InventoryScreen';
import { AccountLedgerScreen } from './src/screens/AccountLedgerScreen';
import { PartiesScreen } from './src/screens/PartiesScreen';
import { InvoicesScreen } from './src/screens/InvoicesScreen';
import { AdvancesPaymentsScreen } from './src/screens/AdvancesPaymentsScreen';
import { ProfitLossScreen } from './src/screens/ProfitLossScreen';
import { TransactionHistoryScreen } from './src/screens/TransactionHistoryScreen';
import { PettyCashScreen } from './src/screens/PettyCashScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_ROUTES = ['MainTabs', 'Home', 'Sales', 'Purchases', 'Reports', 'More'];

const CustomTabBar = ({ state, descriptors, navigation }) => {
  return (
    <View style={styles.tabBar}>
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;
        const { options } = descriptors[route.key];
        const label = options.tabBarLabel ?? route.name;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const Icon =
          route.name === 'Home'
            ? Home
            : route.name === 'Sales'
            ? ShoppingCart
            : route.name === 'Purchases'
            ? Package
            : route.name === 'Reports'
            ? BarChart3
            : LayoutGrid;

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            onPress={onPress}
            style={[styles.tabItem, isFocused && styles.tabItemActive]}
          >
            <Icon size={20} color="#FFFFFF" strokeWidth={isFocused ? 2.4 : 1.9} />
            <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]} numberOfLines={1}>
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const MainApp = () => {
  const { isAuthenticated, booting } = useApp();
  const navigationRef = useNavigationContainerRef();
  const [currentRoute, setCurrentRoute] = useState('Home');

  const [saleModal, setSaleModal] = useState({
    open: false,
    editing: null,
    openInvoiceOnSave: false,
  });
  const [purModal, setPurModal] = useState({ open: false, editing: null });
  const [payModal, setPayModal] = useState({
    open: false,
    partyType: 'Customer',
    bill: null,
  });
  const [changePwdOpen, setChangePwdOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (!Updates.isEnabled) return;
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable) {
          await Updates.fetchUpdateAsync();
          Alert.alert(
            'App Update Ready',
            'A new Over-The-Air update has been downloaded. Reload now to apply the latest fixes?',
            [
              { text: 'Later', style: 'cancel' },
              { text: 'Reload Now', onPress: () => Updates.reloadAsync() },
            ]
          );
        }
      } catch {
        // Ignore offline/dev check errors silently on startup
      }
    })();
  }, []);

  if (booting) {
    return (
      <SafeAreaView style={styles.bootWrap}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <Image
          source={require('./assets/logo.png')}
          style={styles.bootLogo}
          resizeMode="contain"
        />
        <Text style={styles.bootTitle}>Sri Rama Engineering Stores</Text>
        <ActivityIndicator size="large" color={COLORS.navy} style={{ marginTop: 18 }} />
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safeRoot}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
        <LoginScreen />
        <ToastBanner />
      </SafeAreaView>
    );
  }

  const openNewSale = () =>
    setSaleModal({ open: true, editing: null, openInvoiceOnSave: false });
  const openGenerateInvoice = () =>
    setSaleModal({ open: true, editing: null, openInvoiceOnSave: true });
  const openEditSale = (sale) =>
    setSaleModal({ open: true, editing: sale, openInvoiceOnSave: false });
  const openNewPurchase = () => setPurModal({ open: true, editing: null });
  const openEditPurchase = (pur) => setPurModal({ open: true, editing: pur });
  const openRecordPayment = () =>
    setPayModal({ open: true, partyType: 'Customer', bill: null });
  const openBillPayment = (partyType, bill) =>
    setPayModal({ open: true, partyType, bill });
  const openInvoice = (sale) => {
    if (!sale) return;
    if (navigationRef.isReady()) {
      navigationRef.navigate('InvoicePreview', { saleId: sale.id, sale });
    }
  };

  const showHeaderBack = currentRoute && !TAB_ROUTES.includes(currentRoute);

  return (
    <SafeAreaView style={styles.safeRoot} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <AppHeader
        showBack={Boolean(showHeaderBack)}
        onBack={() => {
          if (navigationRef.canGoBack()) navigationRef.goBack();
        }}
        onNavigateTab={(tabName) => {
          if (navigationRef.isReady()) {
            const target = tabName === 'Customers'
              ? { screen: 'Parties', params: { kind: 'Customer' } }
              : tabName === 'Suppliers'
              ? { screen: 'Parties', params: { kind: 'Supplier' } }
              : null;
            if (target) {
              navigationRef.navigate(target.screen, target.params);
            } else {
              navigationRef.navigate('MainTabs', { screen: tabName });
            }
          }
        }}
        onOpenChangePassword={() => setChangePwdOpen(true)}
      />

      <View style={styles.navWrap}>
        <NavigationContainer
          ref={navigationRef}
          onStateChange={() => {
            const r = navigationRef.getCurrentRoute();
            if (r?.name) setCurrentRoute(r.name);
          }}
        >
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="MainTabs">
              {() => (
                <Tab.Navigator
                  screenOptions={{ headerShown: false }}
                  tabBar={(tabProps) => <CustomTabBar {...tabProps} />}
                >
                  <Tab.Screen name="Home">
                    {(props) => (
                      <HomeScreen
                        {...props}
                        onOpenNewSale={openNewSale}
                        onOpenNewPurchase={openNewPurchase}
                        onOpenRecordPayment={openRecordPayment}
                        onOpenGenerateInvoice={openGenerateInvoice}
                        onOpenInvoice={openInvoice}
                      />
                    )}
                  </Tab.Screen>
                  <Tab.Screen name="Sales">
                    {(props) => (
                      <SalesScreen
                        {...props}
                        onOpenNewSale={openNewSale}
                        onEditSale={openEditSale}
                        onOpenInvoice={openInvoice}
                        onRecordBillPayment={openBillPayment}
                      />
                    )}
                  </Tab.Screen>
                  <Tab.Screen name="Purchases">
                    {(props) => (
                      <PurchasesScreen
                        {...props}
                        onOpenNewPurchase={openNewPurchase}
                        onEditPurchase={openEditPurchase}
                        onRecordBillPayment={openBillPayment}
                      />
                    )}
                  </Tab.Screen>
                  <Tab.Screen name="Reports" component={ReportsScreen} />
                  <Tab.Screen name="More" component={MoreScreen} />
                </Tab.Navigator>
              )}
            </Stack.Screen>

            <Stack.Screen name="SaleDetail">
              {(props) => <SaleDetailScreen {...props} onOpenInvoice={openInvoice} />}
            </Stack.Screen>
            <Stack.Screen name="PurchaseDetail" component={PurchaseDetailScreen} />
            <Stack.Screen name="ReportDetail" component={ReportDetailScreen} />
            <Stack.Screen name="Inventory" component={InventoryScreen} />
            <Stack.Screen name="AccountLedger" component={AccountLedgerScreen} />
            <Stack.Screen name="Parties" component={PartiesScreen} />
            <Stack.Screen name="Invoices">
              {(props) => (
                <InvoicesScreen
                  {...props}
                  onOpenInvoice={openInvoice}
                  onGenerateNewInvoice={openGenerateInvoice}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="InvoicePreview" component={InvoicePreviewScreen} />
            <Stack.Screen name="AdvancesPayments">
              {(props) => (
                <AdvancesPaymentsScreen
                  {...props}
                  onOpenRecordPayment={openRecordPayment}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="ProfitLoss" component={ProfitLossScreen} />
            <Stack.Screen name="PettyCash" component={PettyCashScreen} />
            <Stack.Screen name="TransactionHistory" component={TransactionHistoryScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </View>

      <SaleFormModal
        visible={saleModal.open}
        editingSale={saleModal.editing}
        openInvoiceOnSave={saleModal.openInvoiceOnSave}
        onInvoiceGenerated={(sale) => openInvoice(sale)}
        onClose={() =>
          setSaleModal({ open: false, editing: null, openInvoiceOnSave: false })
        }
      />
      <PurchaseFormModal
        visible={purModal.open}
        editingPurchase={purModal.editing}
        onClose={() => setPurModal({ open: false, editing: null })}
      />
      <RecordPaymentModal
        visible={payModal.open}
        presetPartyType={payModal.partyType}
        presetBill={payModal.bill}
        onClose={() => setPayModal({ open: false, partyType: 'Customer', bill: null })}
      />
      <ChangePasswordModal
        visible={changePwdOpen}
        onClose={() => setChangePwdOpen(false)}
      />
      <ToastBanner />
      <ExportReadyModal />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <MainApp />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: { flex: 1, backgroundColor: '#FFFFFF' },
  navWrap: { flex: 1, backgroundColor: COLORS.bg },
  bootWrap: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  bootLogo: { width: 150, height: 100 },
  bootTitle: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.navy,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.navyDark,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    gap: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 12,
    gap: 2,
  },
  tabItemActive: {
    backgroundColor: COLORS.greenActive,
  },
  tabLabel: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 10.5,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
