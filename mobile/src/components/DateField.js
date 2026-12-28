import React, { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { formatDate } from '../utils/formatters';

export const DateField = ({ value, onChange, style }) => {
  const [show, setShow] = useState(false);

  const dateObj = value ? new Date(value + 'T00:00:00') : new Date();
  const safeDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;

  return (
    <>
      <TouchableOpacity onPress={() => setShow(true)} style={[styles.btn, style]}>
        <Calendar size={14} color={COLORS.navy} />
        <Text style={styles.txt}>{value ? formatDate(value) : 'Pick Date'}</Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={safeDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_event, selected) => {
            setShow(false);
            if (selected) {
              const y = selected.getFullYear();
              const m = String(selected.getMonth() + 1).padStart(2, '0');
              const d = String(selected.getDate()).padStart(2, '0');
              onChange(`${y}-${m}-${d}`);
            }
          }}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: '#FFFFFF',
  },
  txt: { fontSize: 12.5, color: COLORS.text, fontWeight: '600' },
});
