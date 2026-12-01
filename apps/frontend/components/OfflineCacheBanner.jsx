import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Database } from 'lucide-react-native';
import { useAppTheme } from '../constants/theme';

export function OfflineCacheBanner({ savedAt }) {
  const { colors, typography, radii } = useAppTheme();
  const formatted = savedAt
    ? new Date(savedAt).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.borderFocus,
          borderRadius: radii.sm,
        },
      ]}
    >
      <Database size={15} color={colors.textPrimary} style={{ marginRight: 8 }} />
      <Text style={[typography.label, { color: colors.textPrimary, flex: 1 }]}>
        Menampilkan data cache offline • Terakhir disimpan: {formatted}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderLeftWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginTop: 10,
  },
});
