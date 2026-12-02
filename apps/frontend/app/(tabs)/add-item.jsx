import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Lock, PlusCircle } from 'lucide-react-native';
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
          <View
            style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}
          >
            <Lock size={24} color={colors.textPrimary} strokeWidth={1.8} />
          </View>
          <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary }]}>Masuk Diperlukan</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, textAlign: 'center', lineHeight: 19 }]}>
            Masuk dengan akun civitas kampus untuk melaporkan barang hilang atau temuan.
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/(auth)/login')}
            activeOpacity={0.82}
            style={[styles.loginBtn, { backgroundColor: colors.primaryBg }]}
          >
            <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Masuk Akun</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ItemReportForm
          mode="create"
          onSuccess={(created) => {
            // push (bukan replace) agar riwayat navigasi tetap ada —
            // tombol kembali di layar detail tetap berfungsi.
            if (created?.id) router.push(`/item/${created.id}`);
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
  loginBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
});