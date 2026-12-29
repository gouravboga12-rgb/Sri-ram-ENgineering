import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';

export const ChangePasswordModal = ({ visible, onClose }) => {
  const { changePassword, businessProfile } = useApp();
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState(businessProfile.email || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setError('');
    if (newPwd.length < 4) {
      setError('New password must be at least 4 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setError('New password and confirmation do not match.');
      return;
    }
    try {
      setSaving(true);
      const res = await changePassword(currentPwd, newPwd, recoveryEmail);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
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
            <Text style={styles.title}>Change Admin Password</Text>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
          {!!error && <Text style={styles.err}>{error}</Text>}
          <Text style={styles.label}>Current Password</Text>
          <TextInput
            value={currentPwd}
            onChangeText={setCurrentPwd}
            secureTextEntry
            style={styles.input}
          />
          <Text style={styles.label}>New Password</Text>
          <TextInput
            value={newPwd}
            onChangeText={setNewPwd}
            secureTextEntry
            style={styles.input}
          />
          <Text style={styles.label}>Confirm New Password</Text>
          <TextInput
            value={confirmPwd}
            onChangeText={setConfirmPwd}
            secureTextEntry
            style={styles.input}
          />
          <Text style={styles.label}>OTP Recovery Email</Text>
          <TextInput
            value={recoveryEmail}
            onChangeText={setRecoveryEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="Email for OTP password resets"
            placeholderTextColor={COLORS.textLight}
            style={styles.input}
          />
          <View style={styles.actions}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelTxt}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={saving}
              onPress={handleSubmit}
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            >
              <Text style={styles.saveTxt}>{saving ? 'Updating...' : 'Update Password'}</Text>
            </TouchableOpacity>
          </View>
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  err: {
    backgroundColor: '#FFF1F2',
    color: COLORS.roseText,
    padding: 8,
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 10,
  },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
    fontSize: 13,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelTxt: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  saveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.navy,
  },
  saveTxt: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
});
