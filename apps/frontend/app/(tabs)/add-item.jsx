import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useAuth } from '../../services/authContext';
import { useAppTheme, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY, SPACING } from '../../constants/theme';
import { DarkSheetShell } from '../../components/DarkSheetShell';
import { ItemReportForm } from '../../components/ItemReportForm';

export default function AddItemScreen() {
  const { isAuthenticated } = useAuth();
  const { colors } = useAppTheme();
  const router = useRouter();

  return (
    <DarkSheetShell title="Buat Laporan" subtitle="Laporkan barang hilang atau temuan di kampus">
      {!isAuthenticated ? (
        <View style={styles.authGate}>
          <View style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
            <Lock size={24} color={colors.text} strokeWidth={1.8} />
          </View>
          <Text style={[styles.gateTitle, { color: colors.text }]}>Masuk Diperlukan</Text>
          <Text style={[styles.gateDesc, { color: colors.textMuted }]}>
            Masuk dengan akun civitas kampus untuk melaporkan barang hilang atau temuan.
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/(auth)/login')}
            activeOpacity={0.82}
            style={[styles.loginBtn, { backgroundColor: colors.surfaceDark }]}
          >
            <Text style={[styles.loginBtnText, { color: colors.textInverse }]}>Masuk Akun</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ItemReportForm
          mode="create"
          onSuccess={(created) => {
            if (created?.id) router.replace(`/item/${created.id}`);
            else router.replace('/(tabs)');
          }}
        />
      )}
    </DarkSheetShell>
  );
}

const styles = StyleSheet.create({
  authGate: {
    flex: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  gateTitle: {
    ...TYPOGRAPHY.title,
  },
  gateDesc: {
    ...TYPOGRAPHY.caption,
    textAlign: 'center',
    lineHeight: 20,
  },
  loginBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  loginBtnText: {
    ...TYPOGRAPHY.bodySemiBold,
  },
});
