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

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getItemById(id)
      .then((res) => {
        if (active) setItem(res?.data || null);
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
    <View style={[styles.root, { backgroundColor: colors.surfaceDark }]}>
      <SafeAreaView edges={['top']} style={styles.topSafe}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Edit Laporan</Text>
            <Text style={styles.headerCode}>#{String(id || '').slice(0, 8).toUpperCase()}</Text>
          </View>
        </View>
      </SafeAreaView>

      <View style={[styles.sheet, { backgroundColor: colors.surfaceCard }]}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.text} />
          </View>
        ) : error || !item ? (
          <View style={styles.center}>
            <Text style={[styles.errText, { color: colors.textMuted }]}>{error || 'Laporan tidak ditemukan.'}</Text>
            <TouchableOpacity
              onPress={() => router.back()}
              style={[styles.backAction, { backgroundColor: colors.surfaceDark }]}
            >
              <Text style={{ color: colors.textInverse, ...TYPOGRAPHY.bodySemiBold }}>Kembali</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ItemReportForm
            mode="edit"
            itemId={item.id}
            initialData={item}
            onSuccess={() => router.replace(`/item/${item.id}`)}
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
  headerTitle: { ...TYPOGRAPHY.title, color: '#FFFFFF' },
  headerCode: { ...TYPOGRAPHY.mono, color: '#A3A3A3', marginTop: 2 },
  sheet: {
    flex: 1,
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    overflow: 'hidden',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.lg, gap: 12 },
  errText: { ...TYPOGRAPHY.body, textAlign: 'center' },
  backAction: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
