import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import { X, Search, Plus } from 'lucide-react-native';
import { COLORS } from '../theme/colors';

export const SelectPickerModal = ({
  visible,
  onClose,
  title,
  options = [],
  onSelect,
  addNewLabel,
  onAddNew,
}) => {
  const [q, setQ] = useState('');
  const filtered = options.filter(
    (o) => !q.trim() || o.label.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.head}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchRow}>
            <Search size={15} color={COLORS.textLight} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Search..."
              placeholderTextColor={COLORS.textLight}
              style={styles.searchInput}
            />
          </View>

          {addNewLabel && (
            <TouchableOpacity
              onPress={() => {
                setQ('');
                onClose();
                onAddNew?.();
              }}
              style={styles.addNewBtn}
            >
              <Plus size={16} color="#FFFFFF" />
              <Text style={styles.addNewTxt}>{addNewLabel.replace(/^\+\s*/, '')}</Text>
            </TouchableOpacity>
          )}

          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.value)}
            style={{ maxHeight: 320 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  setQ('');
                  onSelect(item.value);
                  onClose();
                }}
                style={styles.optRow}
              >
                <Text style={styles.optTitle}>{item.label}</Text>
                {!!item.sub && <Text style={styles.optSub}>{item.sub}</Text>}
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={styles.empty}>No options found</Text>}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.text, padding: 0 },
  addNewBtn: {
    backgroundColor: COLORS.greenActive,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addNewTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  optRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  optTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.text },
  optSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  empty: { textAlign: 'center', paddingVertical: 20, color: COLORS.textMuted, fontSize: 12 },
});
