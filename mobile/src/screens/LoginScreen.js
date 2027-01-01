import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Lock, Phone, Eye, EyeOff, ArrowRight, ArrowLeft, Mail, KeyRound } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/colors';

export const LoginScreen = () => {
  const { login, requestPasswordOtp, resetPasswordWithOtp, businessProfile } = useApp();
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'verify'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [resetIdentifier, setResetIdentifier] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPwd, setNewPwd] = useState('');

  const handleLogin = async () => {
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const res = await login(username, password);
      if (!res?.ok) {
        setError(res?.error || 'Invalid credentials');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const res = await requestPasswordOtp(resetIdentifier);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMaskedEmail(res.maskedEmail || 'your recovery email');
      setInfo(`6-digit OTP sent to ${res.maskedEmail || 'your recovery email'}.`);
      setMode('verify');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyReset = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await resetPasswordWithOtp(resetIdentifier, otp, newPwd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setPassword('');
      setOtp('');
      setNewPwd('');
      setInfo('Password updated permanently. Sign in with your new password.');
      setMode('login');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.banner}>
            <View style={styles.logoWrap}>
              <Image
                source={require('../../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.storeTitle}>{businessProfile.storeName}</Text>
              <Text style={styles.storeSub}>Admin Sales, Purchase & Billing Portal</Text>
            </View>
          </View>

          {mode === 'login' && (
            <View style={styles.form}>
              <Text style={styles.heading}>Admin Sign In</Text>
              <Text style={styles.subHeading}>Proprietor: {businessProfile.proprietor}</Text>

              {!!info && (
                <View style={styles.infoBox}>
                  <Text style={styles.infoTxt}>{info}</Text>
                </View>
              )}

              {!!error && (
                <View style={styles.errBox}>
                  <Text style={styles.errTxt}>{error}</Text>
                </View>
              )}

              <Text style={styles.label}>Username, Email or Phone</Text>
              <View style={styles.inputWrap}>
                <Phone size={16} color={COLORS.textLight} />
                <TextInput
                  value={username}
                  onChangeText={setUsername}
                  style={styles.input}
                  placeholder="Enter username, email or phone"
                  placeholderTextColor={COLORS.textLight}
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.pwdLabelRow}>
                <Text style={[styles.label, { marginTop: 0, marginBottom: 0 }]}>Password</Text>
                <TouchableOpacity
                  onPress={() => {
                    setError('');
                    setInfo('');
                    setMode('forgot');
                  }}
                >
                  <Text style={styles.forgotLink}>Forgot Password?</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.inputWrap}>
                <Lock size={16} color={COLORS.textLight} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPwd}
                  style={styles.input}
                  placeholder="Enter admin password"
                  placeholderTextColor={COLORS.textLight}
                />
                <TouchableOpacity onPress={() => setShowPwd((v) => !v)}>
                  {showPwd ? (
                    <EyeOff size={17} color={COLORS.textLight} />
                  ) : (
                    <Eye size={17} color={COLORS.textLight} />
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={handleLogin}
                disabled={submitting}
                style={[styles.btn, submitting && { opacity: 0.7 }]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.btnTxt}>Sign In to Dashboard</Text>
                    <ArrowRight size={17} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.footer}>
                <Text style={styles.footerTxt}>Secured Admin Access • OTP Reset Supported</Text>
              </View>
            </View>
          )}

          {mode === 'forgot' && (
            <View style={styles.form}>
              <TouchableOpacity
                onPress={() => {
                  setError('');
                  setMode('login');
                }}
                style={styles.backLink}
              >
                <ArrowLeft size={14} color={COLORS.textMuted} />
                <Text style={styles.backLinkTxt}>Back to Sign In</Text>
              </TouchableOpacity>

              <View style={styles.titleIconRow}>
                <Mail size={19} color={COLORS.navy} />
                <Text style={styles.heading}>Reset Password via OTP</Text>
              </View>
              <Text style={styles.subHeading}>
                We will send a 6-digit OTP to your configured recovery email.
              </Text>

              {!!error && (
                <View style={styles.errBox}>
                  <Text style={styles.errTxt}>{error}</Text>
                </View>
              )}

              <Text style={styles.label}>Admin Username, Email or Phone</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  value={resetIdentifier}
                  onChangeText={setResetIdentifier}
                  placeholder="Enter username, email or phone"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                  autoCapitalize="none"
                />
              </View>

              <TouchableOpacity
                onPress={handleSendOtp}
                disabled={submitting}
                style={[styles.btn, submitting && { opacity: 0.7 }]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.btnTxt}>Send Verification OTP</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {mode === 'verify' && (
            <View style={styles.form}>
              <TouchableOpacity
                onPress={() => {
                  setError('');
                  setMode('forgot');
                }}
                style={styles.backLink}
              >
                <ArrowLeft size={14} color={COLORS.textMuted} />
                <Text style={styles.backLinkTxt}>Change Username / Resend</Text>
              </TouchableOpacity>

              <View style={styles.titleIconRow}>
                <KeyRound size={19} color={COLORS.green} />
                <Text style={styles.heading}>Verify OTP & Set Password</Text>
              </View>
              <Text style={styles.subHeading}>
                Enter the 6-digit OTP sent to {maskedEmail}.
              </Text>

              {!!info && (
                <View style={styles.infoBox}>
                  <Text style={styles.infoTxt}>{info}</Text>
                </View>
              )}

              {!!error && (
                <View style={styles.errBox}>
                  <Text style={styles.errTxt}>{error}</Text>
                </View>
              )}

              <Text style={styles.label}>6-Digit OTP *</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="123456"
                  placeholderTextColor={COLORS.textLight}
                  style={[styles.input, { letterSpacing: 4, fontWeight: '800' }]}
                />
              </View>

              <Text style={styles.label}>New Permanent Password *</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  value={newPwd}
                  onChangeText={setNewPwd}
                  secureTextEntry
                  placeholder="Minimum 4 characters"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
              </View>

              <TouchableOpacity
                onPress={handleVerifyReset}
                disabled={submitting}
                style={[styles.btn, { backgroundColor: COLORS.green }, submitting && { opacity: 0.7 }]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.btnTxt}>Reset Password Permanently</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F1F5F9' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 6,
  },
  banner: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    paddingVertical: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoWrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  logo: { width: 64, height: 36 },
  storeTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  storeSub: { color: '#DBEAFE', fontSize: 11.5, marginTop: 2 },
  form: { padding: 20 },
  heading: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  subHeading: { fontSize: 12, color: COLORS.textMuted, marginTop: 2, marginBottom: 14 },
  titleIconRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 12 },
  backLinkTxt: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  infoBox: {
    backgroundColor: COLORS.greenSoftBg,
    borderWidth: 1,
    borderColor: COLORS.greenSoftBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  infoTxt: { color: COLORS.greenDark, fontSize: 12, fontWeight: '600' },
  errBox: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errTxt: { color: COLORS.roseText, fontSize: 12, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.text, marginBottom: 6, marginTop: 8 },
  pwdLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  forgotLink: { fontSize: 11.5, fontWeight: '800', color: COLORS.navy },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: '#FFFFFF',
  },
  input: { flex: 1, fontSize: 14, color: COLORS.text, padding: 0 },
  btn: {
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    paddingVertical: 13,
    marginTop: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  btnTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  footer: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    alignItems: 'center',
  },
  footerTxt: { fontSize: 11.5, color: COLORS.textMuted },
});
