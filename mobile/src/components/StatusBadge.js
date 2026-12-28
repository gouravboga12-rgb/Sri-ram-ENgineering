import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CheckCircle2, Clock, PieChart } from 'lucide-react-native';

export const StatusBadge = ({ status }) => {
  if (status === 'Paid') {
    return (
      <View style={[styles.badge, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
        <CheckCircle2 size={12} color="#047857" />
        <Text style={[styles.text, { color: '#047857' }]}>Paid</Text>
      </View>
    );
  }
  if (status === 'Partial') {
    return (
      <View style={[styles.badge, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
        <PieChart size={12} color="#B45309" />
        <Text style={[styles.text, { color: '#B45309' }]}>Partial</Text>
      </View>
    );
  }
  return (
    <View style={[styles.badge, { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' }]}>
      <Clock size={12} color="#BE123C" />
      <Text style={[styles.text, { color: '#BE123C' }]}>Pending</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
  },
});
