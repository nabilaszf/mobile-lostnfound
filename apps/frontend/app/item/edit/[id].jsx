import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { api } from '../../../services/api';
import { useAppTheme, RADII, SPACING, TYPOGRAPHY, MIN_TOUCH_SIZE } from '../../../constants/theme';
import { ItemReportForm } from '../../../components/ItemReportForm';

export default function EditItemScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();

  // Kembali ke layar sebelumnya; fallback bila riwayat navigasi kosong.
  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getItemById(id)
      .then((res) => {
        // api.getItemById sudah meng-unwrap envelope { success, data } -> objek item.
        if (active) setItem(res || null);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Gagal memuat data laporan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <View style={[styles.root, { backgroundColor: colors.outerFrame }]}>
      <SafeAreaView edges={['top']} style={styles.topSafe}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={8}>
            <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.title, { color: '#FFFFFF' }]}>Edit Laporan</Text>
            <Text style={[TYPOGRAPHY.caption, { color: '#A3A3A3', marginTop: 1 }]} numberOfLines={1}>
              {item?.title || 'Memuat data laporan...'}
            </Text>
          </View>
        </View>
      </SafeAreaView>

      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.canvas,
            borderTopLeftRadius: RADII.sheet,
            borderTopRightRadius: RADII.sheet,
          },
        ]}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.textPrimary} />
          </View>
        ) : error || !item ? (
          <View style={styles.center}>
            <Text style={[TYPOGRAPHY.body, { color: colors.textMuted, textAlign: 'center' }]}>
              {error || 'Laporan tidak ditemukan.'}
            </Text>
            <TouchableOpacity
              onPress={handleBack}
              style={[styles.backAction, { backgroundColor: colors.primaryBg }]}
            >
              <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.primaryText }]}>Kembali</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ItemReportForm
            mode="edit"
            itemId={item.id}
            initialData={item}
            onSuccess={() => {
              // Kembali ke layar detail — datanya dimuat ulang otomatis saat layar
              // kembali fokus (useFocusEffect), tanpa menumpuk salinan detail baru.
              if (router.canGoBack()) router.back();
              else router.replace(`/item/${item.id}`);
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topSafe: { paddingHorizontal: SPACING.md, paddingBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 6 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.full,
    backgroundColor: '#171717',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    overflow: 'hidden',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: 12,
  },
  backAction: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});