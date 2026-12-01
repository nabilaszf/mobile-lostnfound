import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Wifi, WifiOff } from 'lucide-react-native';
import { useNetworkSync } from '../services/networkSyncContext';
import { QueueSheetModal } from './QueueSheetModal';
import { useAppTheme } from '../constants/theme';

export function DarkSheetShell({ title, subtitle, rightExtra = null, children }) {
  const { colors, typography, radii } = useAppTheme();
  const { isOnline, queue } = useNetworkSync();
  const [queueOpen, setQueueOpen] = useState(false);

  return (
    <SafeAreaView edges={['top']} style={[styles.outer, { backgroundColor: colors.outerFrame }]}>
      <View style={[styles.glowBar, { backgroundColor: colors.outerGlow }]} />
      <View style={styles.header}>
        <View style={{ flex: 1, marginRight: 10 }}>
          <Text style={[typography.header, { color: colors.primaryText }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[typography.label, { color: '#A3A3A3', marginTop: 1 }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.pillsRow}>
          <View
            style={[
              styles.statusPill,
              { backgroundColor: '#171717', borderColor: '#262626', borderRadius: radii.pill },
            ]}
          >
            {isOnline ? (
              <Wifi size={12} color="#FFFFFF" style={{ marginRight: 5 }} />
            ) : (
              <WifiOff size={12} color="#A3A3A3" style={{ marginRight: 5 }} />
            )}
            <Text style={[typography.mono, { color: isOnline ? '#FFFFFF' : '#D4D4D4' }]}>
              {isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => setQueueOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Buka antrean sinkronisasi, ${queue.length} item`}
            style={[
              styles.queuePill,
              {
                minHeight: 40,
                backgroundColor: queue.length > 0 ? '#FFFFFF' : '#171717',
                borderColor: queue.length > 0 ? '#FFFFFF' : '#262626',
                borderRadius: radii.pill,
              },
            ]}
          >
            <Text
              style={[
                typography.mono,
                { color: queue.length > 0 ? '#0A0A0A' : '#D4D4D4' },
              ]}
            >
              Antrean: {queue.length}
            </Text>
          </TouchableOpacity>
          {rightExtra}
        </View>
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
        {children}
      </View>

      <QueueSheetModal visible={queueOpen} onClose={() => setQueueOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, position: 'relative' },
  glowBar: {
    position: 'absolute',
    top: 0,
    left: '15%',
    right: '15%',
    height: 2,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
  },
  pillsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  queuePill: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  sheet: { flex: 1, overflow: 'hidden' },
});
