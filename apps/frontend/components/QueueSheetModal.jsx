import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RefreshCw, Trash2, X } from 'lucide-react-native';
import { useNetworkSync } from '../services/networkSyncContext';
import { useToast } from '../services/toastContext';
import { useAppTheme } from '../constants/theme';

export function QueueSheetModal({ visible, onClose }) {
  const { colors, typography, radii, minTouch } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { isOnline, queue, syncing, syncNow, retryQueueItem, discardQueueItem } = useNetworkSync();
  const { showToast } = useToast();
  const [expanded, setExpanded] = useState(false);

  const handleSyncAll = async () => {
    const res = await syncNow();
    if (res.synced > 0) {
      showToast(`${res.synced} antrean tersinkronisasi.`);
    } else if (res.failed > 0) {
      showToast(`${res.failed} item gagal sinkron. Periksa rincian.`, 'error');
    } else {
      showToast('Tidak ada item tertunda untuk disinkron.', 'info');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.canvas,
              borderColor: colors.borderHairline,
              paddingBottom: Math.max(insets.bottom + 16, 24),
            },
          ]}
        >
          <View style={styles.handleRow}>
            <View style={[styles.handle, { backgroundColor: colors.borderInteractive }]} />
          </View>

          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={[typography.title, { color: colors.textPrimary }]}>
                Antrean Sinkronisasi ({queue.length})
              </Text>
              <Text style={[typography.label, { color: colors.textSecondary, marginTop: 2 }]}>
                {isOnline ? 'Terhubung • Siap dikirim FIFO' : 'Offline • Tersimpan aman di perangkat'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup antrean"
              style={[styles.closeBtn, { minWidth: minTouch, minHeight: minTouch, backgroundColor: colors.surfaceSubtle }]}
            >
              <X size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {queue.length > 0 ? (
            <TouchableOpacity
              onPress={handleSyncAll}
              disabled={!isOnline || syncing}
              accessibilityRole="button"
              style={[
                styles.syncAllBtn,
                {
                  minHeight: minTouch,
                  backgroundColor: colors.primaryBg,
                  borderRadius: radii.md,
                  opacity: !isOnline || syncing ? 0.55 : 1,
                },
              ]}
            >
              <RefreshCw size={16} color={colors.primaryText} style={{ marginRight: 8 }} />
              <Text style={[typography.label, { color: colors.primaryText }]}>
                {syncing ? 'Menyinkronkan...' : 'Sinkronkan Semua'}
              </Text>
            </TouchableOpacity>
          ) : null}

          <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
            {queue.length === 0 ? (
              <View style={[styles.emptyBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.borderHairline }]}>
                <Text style={[typography.body, { color: colors.textSecondary }]}>
                  Semua perubahan sudah tersinkron dengan server.
                </Text>
              </View>
            ) : (
              queue.map((item) => (
                <View
                  key={item.client_ref}
                  style={[
                    styles.itemCard,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: item.status === 'failed' ? colors.borderFocus : colors.borderHairline,
                      borderLeftWidth: item.status === 'failed' ? 4 : 1,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <View style={styles.rowTop}>
                    <Text style={[typography.title, { color: colors.textPrimary, fontSize: 14, flex: 1 }]} numberOfLines={1}>
                      {item.summary}
                    </Text>
                    <Text style={[typography.label, { color: colors.textSecondary }]}>
                      {item.status === 'failed' ? 'Gagal' : 'Tertunda'}
                    </Text>
                  </View>

                  <TouchableOpacity onPress={() => setExpanded((v) => !v)}>
                    <Text style={[typography.mono, { color: colors.textMuted, marginTop: 4 }]} numberOfLines={expanded ? 3 : 1}>
                      ref:{item.client_ref}
                    </Text>
                  </TouchableOpacity>

                  {item.lastError ? (
                    <Text style={[typography.mono, { color: colors.textPrimary, marginTop: 6 }]}>
                      {item.lastError}
                    </Text>
                  ) : null}

                  <View style={styles.itemActions}>
                    <TouchableOpacity
                      onPress={() => retryQueueItem(item.client_ref)}
                      disabled={!isOnline || syncing}
                      accessibilityRole="button"
                      style={[
                        styles.smallBtn,
                        {
                          minHeight: 44,
                          backgroundColor: colors.canvas,
                          borderColor: colors.borderFocus,
                          borderRadius: radii.sm,
                          opacity: !isOnline ? 0.5 : 1,
                        },
                      ]}
                    >
                      <RefreshCw size={14} color={colors.textPrimary} style={{ marginRight: 6 }} />
                      <Text style={[typography.label, { color: colors.textPrimary }]}>Coba Ulang</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => discardQueueItem(item.client_ref)}
                      accessibilityRole="button"
                      style={[
                        styles.smallBtn,
                        {
                          minHeight: 44,
                          backgroundColor: colors.canvas,
                          borderColor: colors.borderInteractive,
                          borderRadius: radii.sm,
                        },
                      ]}
                    >
                      <Trash2 size={14} color={colors.textSecondary} style={{ marginRight: 6 }} />
                      <Text style={[typography.label, { color: colors.textSecondary }]}>Buang</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 10 },
  handleRow: { alignItems: 'center', marginBottom: 10 },
  handle: { width: 40, height: 4, borderRadius: 2 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  closeBtn: { borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  syncAllBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyBox: { padding: 20, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  itemCard: { padding: 12, borderWidth: 1, marginBottom: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  smallBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
