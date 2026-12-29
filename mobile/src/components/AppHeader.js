import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Modal,
  Alert,
  StyleSheet,
  ScrollView,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Updates from 'expo-updates';
import { Bell, User, ArrowLeft, KeyRound, RotateCcw, RefreshCw, LogOut, X, Trash2 } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';
import { formatCurrency } from '../utils/formatters';

export const AppHeader = ({ showBack = false, onBack, onNavigateTab, onOpenChangePassword }) => {
  const { businessProfile, sales, purchases, dismissedAlerts = [], dismissAlerts, logout, refreshAll } = useApp();
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [checkingOta, setCheckingOta] = useState(false);

  const handleCheckOtaUpdate = async () => {
    if (checkingOta) return;
    setProfileOpen(false);
    try {
      if (!Updates.isEnabled) {
        Alert.alert(
          'OTA Not Active in This Build',
          'Over-The-Air updates only run on the installed release APK (97b51e96 or newer).'
        );
        return;
      }
      setCheckingOta(true);
      const res = await Updates.checkForUpdateAsync();
      if (res.isAvailable) {
        await Updates.fetchUpdateAsync();
        Alert.alert(
          'App Update Ready',
          'A new Over-The-Air update has been downloaded. Reload now to apply it?',
          [
            { text: 'Later', style: 'cancel' },
            { text: 'Reload Now', onPress: () => Updates.reloadAsync() },
          ]
        );
      } else {
        Alert.alert('App Up to Date', 'You already have the latest Over-The-Air update.');
      }
    } catch (err) {
      Alert.alert('Update Check Failed', err?.message || 'Could not check for updates.');
    } finally {
      setCheckingOta(false);
    }
  };

  const dismissedSet = new Set(dismissedAlerts);
  const pendingSales = sales.filter((s) => s.status !== 'Paid' && !dismissedSet.has(`sale:${s.id}`));
  const pendingPurchases = purchases.filter((p) => p.status !== 'Paid' && !dismissedSet.has(`purchase:${p.id}`));
  const alertCount = pendingSales.length + pendingPurchases.length;
  const allAlertKeys = [
    ...pendingSales.map((s) => `sale:${s.id}`),
    ...pendingPurchases.map((p) => `purchase:${p.id}`),
  ];

  return (
    <View style={styles.header}>
      {/* Curved green & navy wave in top-right matching web UI */}
      <View style={styles.waveWrap} pointerEvents="none">
        <Svg width={160} height={54} viewBox="0 0 200 70">
          <Path d="M25,0 Q95,42 200,18 L200,0 Z" fill="#4C9A2A" />
          <Path d="M60,0 Q125,34 200,10 L200,0 Z" fill="#0B3C78" />
        </Svg>
      </View>

      <View style={styles.row}>
        <View style={styles.left}>
          {showBack && (
            <TouchableOpacity onPress={onBack} style={styles.backBtn}>
              <ArrowLeft size={20} color={COLORS.navy} />
            </TouchableOpacity>
          )}
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <View style={styles.divider} />
          <View>
            <Text style={styles.title}>Sri Rama</Text>
            <Text style={styles.title}>Engineering Stores</Text>
          </View>
        </View>

        <View style={styles.right}>
          <TouchableOpacity onPress={() => setBellOpen(true)} style={styles.iconCircle}>
            <Bell size={16} color={COLORS.navy} />
            {alertCount > 0 && <View style={styles.redDot} />}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setProfileOpen(true)} style={styles.iconCircle}>
            <User size={16} color={COLORS.navy} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Notifications Modal */}
      <Modal visible={bellOpen} transparent animationType="fade" onRequestClose={() => setBellOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setBellOpen(false)}>
          <View style={styles.popoverCard}>
            <View style={styles.popHeader}>
              <Text style={styles.popTitle}>Pending Alerts ({alertCount})</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {alertCount > 0 && (
                  <TouchableOpacity
                    onPress={() => dismissAlerts(allAlertKeys)}
                    style={styles.clearAllBtn}
                  >
                    <Text style={styles.clearAllTxt}>Clear All</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setBellOpen(false)}>
                  <X size={16} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ maxHeight: 280 }}>
              {pendingSales.map((s) => (
                <View key={s.id} style={styles.alertRow}>
                  <TouchableOpacity
                    style={{ flex: 1, minWidth: 0 }}
                    onPress={() => {
                      setBellOpen(false);
                      onNavigateTab?.('Sales');
                    }}
                  >
                    <Text style={styles.alertTitle} numberOfLines={1}>
                      {s.invoiceNo} • {s.customerName}
                    </Text>
                    <Text style={styles.alertDue}>Due: {formatCurrency(s.balance)}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => dismissAlerts([`sale:${s.id}`])}
                    style={styles.alertDelBtn}
                  >
                    <Trash2 size={14} color={COLORS.roseText} />
                  </TouchableOpacity>
                </View>
              ))}
              {pendingPurchases.map((p) => (
                <View key={p.id} style={styles.alertRow}>
                  <TouchableOpacity
                    style={{ flex: 1, minWidth: 0 }}
                    onPress={() => {
                      setBellOpen(false);
                      onNavigateTab?.('Purchases');
                    }}
                  >
                    <Text style={styles.alertTitle} numberOfLines={1}>
                      {p.billNo} • {p.supplierName}
                    </Text>
                    <Text style={[styles.alertDue, { color: '#B45309' }]}>
                      Payable: {formatCurrency(p.balance)}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => dismissAlerts([`purchase:${p.id}`])}
                    style={styles.alertDelBtn}
                  >
                    <Trash2 size={14} color={COLORS.roseText} />
                  </TouchableOpacity>
                </View>
              ))}
              {alertCount === 0 && <Text style={styles.emptyTxt}>All caught up! No pending alerts.</Text>}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Profile Menu Modal */}
      <Modal visible={profileOpen} transparent animationType="fade" onRequestClose={() => setProfileOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setProfileOpen(false)}>
          <View style={styles.popoverCard}>
            <View style={styles.profHead}>
              <Text style={styles.popTitle}>{businessProfile.proprietor}</Text>
              <Text style={styles.profSub}>{businessProfile.phone}</Text>
              <Text style={styles.otaMeta}>
                v1.0.0 • {Updates.updateId ? `OTA ${Updates.updateId.slice(0, 8)}` : 'Built-in'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.menuBtn}
              onPress={() => {
                setProfileOpen(false);
                onOpenChangePassword?.();
              }}
            >
              <KeyRound size={15} color={COLORS.textMuted} />
              <Text style={styles.menuTxt}>Change Password</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuBtn}
              onPress={() => {
                setProfileOpen(false);
                refreshAll();
              }}
            >
              <RotateCcw size={15} color={COLORS.textMuted} />
              <Text style={styles.menuTxt}>Sync Live Data</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuBtn} onPress={handleCheckOtaUpdate}>
              <RefreshCw size={15} color={COLORS.greenDark} />
              <Text style={[styles.menuTxt, { color: COLORS.greenDark }]}>
                {checkingOta ? 'Checking Update...' : 'Check App Update'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuBtn}
              onPress={() => {
                setProfileOpen(false);
                logout();
              }}
            >
              <LogOut size={15} color={COLORS.roseText} />
              <Text style={[styles.menuTxt, { color: COLORS.roseText, fontWeight: '700' }]}>
                Logout
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    position: 'relative',
  },
  waveWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  backBtn: {
    padding: 4,
    borderRadius: 8,
  },
  logo: {
    width: 66,
    height: 36,
  },
  divider: {
    width: 1.5,
    height: 26,
    backgroundColor: '#CBD5E1',
  },
  title: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy,
    lineHeight: 15,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  redDot: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.4)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 64,
    paddingRight: 14,
  },
  popoverCard: {
    width: 260,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    elevation: 8,
  },
  popHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  popTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  clearAllBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  clearAllTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.roseText,
  },
  alertDelBtn: {
    padding: 5,
    borderRadius: 7,
    backgroundColor: '#FFF1F2',
  },
  alertTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
  },
  alertDue: {
    fontSize: 11,
    color: COLORS.roseText,
    marginTop: 2,
  },
  emptyTxt: {
    textAlign: 'center',
    color: COLORS.textMuted,
    fontSize: 12,
    paddingVertical: 16,
  },
  profHead: {
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 4,
  },
  profSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  otaMeta: {
    fontSize: 10,
    color: COLORS.navy,
    fontWeight: '700',
    marginTop: 3,
  },
  menuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 6,
  },
  menuTxt: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '600',
  },
});
