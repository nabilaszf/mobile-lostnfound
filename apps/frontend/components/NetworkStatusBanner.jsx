import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff } from 'lucide-react-native';
import { useNetworkSync } from '../services/networkSyncContext';
import { useAppTheme } from '../constants/theme';

export function NetworkStatusBanner() {
  const { isOnline } = useNetworkSync();
  const { colors, typography } = useAppTheme();
  const insets = useSafeAreaInsets();

  if (isOnline) return null;

  return (
    <View
      accessibilityLiveRegion="assertive"
      style={[
        styles.banner,
        {
          backgroundColor: colors.outerFrame,
          borderBottomColor: colors.borderInteractive,
          paddingTop: Math.max(insets.top, 8),
        },
      ]}
    >
      <WifiOff size={15} color={colors.primaryText} style={{ marginRight: 8 }} />
      <Text style={[typography.label, { color: colors.primaryText, flex: 1 }]}>
        Mode Offline • Perubahan tulis akan masuk ke antrean perangkat.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
});
