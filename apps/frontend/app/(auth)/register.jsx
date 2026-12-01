import React, { useState } from 'react';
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
import { useRouter } from 'expo-router';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '../../services/authContext';
import { USER_TYPES } from '../../constants/lostNFound';
import { useAppTheme } from '../../constants/theme';

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const { colors, typography, radii, minTouch } = useAppTheme();

  const [fullName, setFullName] = useState('');
  const [userType, setUserType] = useState('mahasiswa');
  const [identityNumber, setIdentityNumber] = useState('');
  const [facultyOrUnit, setFacultyOrUnit] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const selectedTypeMeta = USER_TYPES.find((t) => t.value === userType) || USER_TYPES[0];

  const handleRegister = async () => {
    const next = {};
    if (!fullName.trim()) next.fullName = ['Nama lengkap wajib diisi.'];
    if (!identityNumber.trim()) next.identityNumber = [`${selectedTypeMeta.idLabel} wajib diisi.`];
    if (!email.trim()) next.email = ['Email wajib diisi.'];
    if (password.length < 6) next.password = ['Kata sandi minimal 6 karakter.'];

    if (Object.keys(next).length > 0) {
      setFieldErrors(next);
      return;
    }

    setSubmitting(true);
    setServerError('');
    setFieldErrors({});

    const res = await register({
      email: email.trim().toLowerCase(),
      password,
      fullName: fullName.trim(),
      userType,
      identityNumber: identityNumber.trim(),
      ...(facultyOrUnit.trim() ? { facultyOrUnit: facultyOrUnit.trim() } : {}),
      ...(phoneNumber.trim() ? { phoneNumber: phoneNumber.trim() } : {}),
    });

    setSubmitting(false);

    if (res.success) {
      if (res.autoLogin) {
        router.replace('/(tabs)');
      } else {
        router.replace({
          pathname: '/(auth)/login',
          params: { email: email.trim(), registered: 'true' },
        });
      }
    } else {
      setServerError(res.error || 'Pendaftaran gagal.');
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.outer, { backgroundColor: colors.outerFrame }]}>
      <View style={styles.heroHeader}>
        <View style={[styles.emblem, { backgroundColor: colors.canvas }]}>
          <ShieldCheck size={24} color={colors.outerFrame} />
        </View>
        <Text style={[typography.header, { color: colors.primaryText, marginTop: 8 }]}>
          Daftar Civitas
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
            <View
              style={[
                styles.switcher,
                { backgroundColor: colors.surfaceSubtle, borderRadius: radii.pill },
              ]}
            >
              <TouchableOpacity
                onPress={() => router.replace('/(auth)/login')}
                accessibilityRole="button"
                style={[styles.switchItem, { minHeight: 44, borderRadius: radii.pill }]}
              >
                <Text style={[typography.label, { color: colors.textSecondary }]}>Masuk Akun</Text>
              </TouchableOpacity>
              <View
                style={[
                  styles.switchItem,
                  { minHeight: 44, backgroundColor: colors.primaryBg, borderRadius: radii.pill },
                ]}
              >
                <Text style={[typography.label, { color: colors.primaryText }]}>Daftar Civitas</Text>
              </View>
            </View>

            {serverError ? (
              <View
                style={[
                  styles.alertBox,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.borderFocus },
                ]}
              >
                <Text style={[typography.label, { color: colors.textPrimary }]}>{serverError}</Text>
              </View>
            ) : null}

            <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 8 }]}>
              STATUS CIVITAS *
            </Text>
            <View style={styles.typeGrid}>
              {USER_TYPES.map((item) => {
                const active = userType === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    onPress={() => setUserType(item.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.typeChip,
                      {
                        minHeight: 44,
                        borderRadius: radii.sm,
                        backgroundColor: active ? colors.primaryBg : colors.surfaceSubtle,
                        borderColor: active ? colors.primaryBg : colors.borderHairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.label,
                        { color: active ? colors.primaryText : colors.textPrimary },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 6 }]}>
                NAMA LENGKAP *
              </Text>
              <TextInput
                style={[
                  typography.body,
                  styles.input,
                  {
                    minHeight: minTouch,
                    borderColor: fieldErrors.fullName ? colors.borderFocus : colors.borderHairline,
                    borderRadius: radii.md,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Nama lengkap sesuai KTM/NIP"
                placeholderTextColor={colors.textMuted}
                value={fullName}
                onChangeText={(v) => {
                  setFullName(v);
                  setFieldErrors((p) => ({ ...p, fullName: undefined }));
                }}
              />
              {fieldErrors.fullName ? (
                <Text style={[typography.label, styles.fieldErr, { borderLeftColor: colors.borderFocus, color: colors.textPrimary }]}>
                  {fieldErrors.fullName[0]}
                </Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 6 }]}>
                NOMOR IDENTITAS ({selectedTypeMeta.idLabel}) *
              </Text>
              <TextInput
                style={[
                  typography.bodyTabular,
                  styles.input,
                  {
                    minHeight: minTouch,
                    borderColor: fieldErrors.identityNumber ? colors.borderFocus : colors.borderHairline,
                    borderRadius: radii.md,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder={selectedTypeMeta.placeholder}
                placeholderTextColor={colors.textMuted}
                value={identityNumber}
                onChangeText={(v) => {
                  setIdentityNumber(v);
                  setFieldErrors((p) => ({ ...p, identityNumber: undefined }));
                }}
              />
              {fieldErrors.identityNumber ? (
                <Text style={[typography.label, styles.fieldErr, { borderLeftColor: colors.borderFocus, color: colors.textPrimary }]}>
                  {fieldErrors.identityNumber[0]}
                </Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 6 }]}>
                FAKULTAS / UNIT KERJA
              </Text>
              <TextInput
                style={[
                  typography.body,
                  styles.input,
                  { minHeight: minTouch, borderColor: colors.borderHairline, borderRadius: radii.md, color: colors.textPrimary },
                ]}
                placeholder="misal: Fakultas Teknik"
                placeholderTextColor={colors.textMuted}
                value={facultyOrUnit}
                onChangeText={setFacultyOrUnit}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 6 }]}>
                NOMOR WHATSAPP / TELEPON
              </Text>
              <TextInput
                style={[
                  typography.bodyTabular,
                  styles.input,
                  { minHeight: minTouch, borderColor: colors.borderHairline, borderRadius: radii.md, color: colors.textPrimary },
                ]}
                placeholder="081234567890"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 6 }]}>
                EMAIL *
              </Text>
              <TextInput
                style={[
                  typography.body,
                  styles.input,
                  {
                    minHeight: minTouch,
                    borderColor: fieldErrors.email ? colors.borderFocus : colors.borderHairline,
                    borderRadius: radii.md,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="nama@campus.ac.id"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
              />
              {fieldErrors.email ? (
                <Text style={[typography.label, styles.fieldErr, { borderLeftColor: colors.borderFocus, color: colors.textPrimary }]}>
                  {fieldErrors.email[0]}
                </Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typography.eyebrow, { color: colors.textMuted, marginBottom: 6 }]}>
                KATA SANDI (MIN 6 KARAKTER) *
              </Text>
              <View
                style={[
                  styles.pwBox,
                  {
                    minHeight: minTouch,
                    borderColor: fieldErrors.password ? colors.borderFocus : colors.borderHairline,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <TextInput
                  style={[typography.body, { flex: 1, paddingVertical: 11, color: colors.textPrimary }]}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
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
              onPress={handleRegister}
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
                  Buat Akun Civitas
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1 },
  heroHeader: { alignItems: 'center', paddingVertical: 16, paddingHorizontal: 20 },
  emblem: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, overflow: 'hidden' },
  scrollContent: { padding: 20, paddingBottom: 36 },
  switcher: { flexDirection: 'row', padding: 4, marginBottom: 16 },
  switchItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  alertBox: { borderWidth: 1, borderLeftWidth: 4, padding: 12, borderRadius: 8, marginBottom: 14 },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  typeChip: { paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  fieldGroup: { marginBottom: 14 },
  input: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 11 },
  pwBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingLeft: 12, paddingRight: 4 },
  eyeBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  fieldErr: { borderLeftWidth: 2, paddingLeft: 8, marginTop: 6 },
  primaryBtn: { alignItems: 'center', justifyContent: 'center', marginTop: 8 },
});
