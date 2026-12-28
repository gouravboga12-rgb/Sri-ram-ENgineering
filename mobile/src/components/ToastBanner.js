import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CheckCircle2, Info, AlertCircle } from 'lucide-react-native';
import { useApp } from '../context/AppContext';

export const ToastBanner = () => {
  const { toast } = useApp();
  if (!toast) return null;

  const bg =
    toast.type === 'error' ? '#881337' : toast.type === 'info' ? '#1E293B' : '#1B5E20';
  const Icon = toast.type === 'error' ? AlertCircle : toast.type === 'info' ? Info : CheckCircle2;

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <View style={[styles.pill, { backgroundColor: bg }]}>
        <Icon size={16} color="#FFFFFF" />
        <Text style={styles.msg}>{toast.message}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 76,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 999,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    elevation: 6,
  },
  msg: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
