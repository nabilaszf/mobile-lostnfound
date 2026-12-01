import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '../../services/authContext';
import { useAppTheme } from '../../constants/theme';

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { login, sessionExpiredNotice, clearSessionExpiredNotice } = useAuth();
  const { colors, typography, radii, minTouch } = useAppTheme();

  const [email, setEmail] = useState(params.email ? String(params.email) : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [successNotice, setSuccessNotice] = useState(
    params.registered ? 'Registrasi berhasil. Silakan masuk dengan kata sandi Anda.' : ''
  );

  useEffect(() => {
    if (params.email) setEmail(String(params.email));
    if (params.registered) {
      setSuccessNotice('Registrasi berhasil. Silakan masuk dengan kata sandi Anda.');
    }
  }, [params.email, params.registered]);

  const handleLogin = async () => {
    const nextErr = {};
    if (!email.trim()) nextErr.email = ['Email wajib diisi.'];
    if (!password.trim()) nextErr.password = ['Kata sandi wajib diisi.'];
    if (Object.keys(nextErr).length > 0) {
      setFieldErrors(nextErr);
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    setFieldErrors({});
    clearSessionExpiredNotice();

    const res = await login(email.trim().toLowerCase(), password);
    setSubmitting(false);

    if (res.success) {
      router.replace('/(tabs)');
    } else {
      setErrorMessage(res.error || 'Email atau kata sandi tidak cocok.');
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.outer, { backgroundColor: colors.outerFrame }]}>
      <View style={styles.heroHeader}>
        <View style={[styles.emblem, { backgroundColor: colors.canvas }]}>
          <ShieldCheck size={26} color={colors.outerFrame} />
        </View>
        <Text style={[typography.header, { color: colors.primaryText, marginTop: 10 }]}>
          Lost & Found Kampus
        </Text>
        <Text style={[typography.label, { color: '#A3A3A3', marginTop: 2 }]}>
          Portal Civitas Akademika
        </Text>
      </View>

      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.canvas,
            borderTopLeftRadius: radii.sheet,
            borderTopRightRadius: radii.sheet,
          },
        ]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {/* Segmented Pill Switcher */}
            <View
              style={[
                styles.switcher,
                { backgroundColor: colors.surfaceSubtle, borderRadius: radii.pill },
              ]}
            >
              <View
                style={[
                  styles.switchItem,
                  { minHeight: 44, backgroundColor: colors.primaryBg, borderRadius: radii.pill },
                ]}
              >
                <Text style={[typography.label, { color: colors.primaryText }]}>Masuk Akun</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.replace('/(auth)/register')}
                accessibilityRole="button"
                style={[styles.switchItem, { minHeight: 44, borderRadius: radii.pill }]}
              >
                <Text style={[typography.label, { color: colors.textSecondary }]}>Daftar Civitas</Text>
              </TouchableOpacity>
            </View>

            {sessionExpiredNotice ? (
              <View
                style={[
                  styles.alertBox,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.borderFocus },
                ]}
              >
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  {sessionExpiredNotice}
                </Text>
              </View>
            ) : null}

            {successNotice ? (
              <View
                style={[
                  styles.alertBox,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.borderFocus },
                ]}
              >
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  {successNotice}
                </Text>
              </View>
            ) : null}

            {errorMessage ? (
              <View
                style={[
                  styles.alertBox,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.borderFocus },
                ]}
              >
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 6 }]}>
                EMAIL KAMPUS / TERDAFTAR
              </Text>
              <View
                style={[
                  styles.inputBox,
                  {
                    minHeight: minTouch,
                    backgroundColor: colors.canvas,
                    borderColor: fieldErrors.email ? colors.borderFocus : colors.borderHairline,
                    borderWidth: fieldErrors.email ? 1.5 : 1,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Mail size={17} color={colors.textMuted} style={{ marginRight: 10 }} />
                <TextInput
                  style={[typography.body, styles.input, { color: colors.textPrimary }]}
                  placeholder="nama@campus.ac.id"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={(val) => {
                    setEmail(val);
                    setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                />
              </View>
              {fieldErrors.email ? (
                <Text style={[typography.label, styles.fieldErr, { borderLeftColor: colors.borderFocus, color: colors.textPrimary }]}>
                  {fieldErrors.email[0]}
                </Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 6 }]}>
                KATA SANDI
              </Text>
              <View
                style={[
                  styles.inputBox,
                  {
                    minHeight: minTouch,
                    backgroundColor: colors.canvas,
                    borderColor: fieldErrors.password ? colors.borderFocus : colors.borderHairline,
                    borderWidth: fieldErrors.password ? 1.5 : 1,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Lock size={17} color={colors.textMuted} style={{ marginRight: 10 }} />
                <TextInput
                  style={[typography.body, styles.input, { color: colors.textPrimary }]}
                  placeholder="Masukkan kata sandi"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  style={styles.eyeBtn}
                >
                  {showPassword ? (
                    <EyeOff size={18} color={colors.textMuted} />
                  ) : (
                    <Eye size={18} color={colors.textMuted} />
                  )}
                </TouchableOpacity>
              </View>
              {fieldErrors.password ? (
                <Text style={[typography.label, styles.fieldErr, { borderLeftColor: colors.borderFocus, color: colors.textPrimary }]}>
                  {fieldErrors.password[0]}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={handleLogin}
              disabled={submitting}
              accessibilityRole="button"
              style={[
                styles.primaryBtn,
                {
                  minHeight: 52,
                  backgroundColor: colors.primaryBg,
                  borderRadius: radii.md,
                  opacity: submitting ? 0.65 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={colors.primaryText} size="small" />
              ) : (
                <Text style={[typography.title, { color: colors.primaryText, fontSize: 15 }]}>
                  Masuk ke Akun
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.replace('/(tabs)')}
              accessibilityRole="button"
              style={[styles.guestBtn, { minHeight: minTouch }]}
            >
              <Text style={[typography.label, { color: colors.textSecondary }]}>
                Lihat Katalog Tanpa Masuk
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1 },
  heroHeader: { alignItems: 'center', paddingVertical: 22, paddingHorizontal: 20 },
  emblem: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, overflow: 'hidden' },
  scrollContent: { padding: 20, paddingBottom: 32 },
  switcher: { flexDirection: 'row', padding: 4, marginBottom: 20 },
  switchItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  alertBox: { borderWidth: 1, borderLeftWidth: 4, padding: 12, borderRadius: 8, marginBottom: 14 },
  fieldGroup: { marginBottom: 16 },
  inputBox: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 4 },
  input: { flex: 1, paddingVertical: 11 },
  eyeBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  fieldErr: { borderLeftWidth: 2, paddingLeft: 8, marginTop: 6 },
  primaryBtn: { alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  guestBtn: { alignItems: 'center', justifyContent: 'center', marginTop: 12 },
});
