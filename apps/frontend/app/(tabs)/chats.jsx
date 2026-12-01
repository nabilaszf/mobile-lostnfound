import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { MessageSquare, Lock, RefreshCw } from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../../constants/theme';
import { getMonoStatusMeta } from '../../constants/lostNFound';
import { api } from '../../services/api';
import { useAuth } from '../../services/authContext';
import { DarkSheetShell } from '../../components/DarkSheetShell';
import { OfflineCacheBanner } from '../../components/OfflineCacheBanner';

function formatClock(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function ChatsScreen() {
  const { colors, typography } = useAppTheme();
  const router = useRouter();
  const { isAuthenticated, token, user } = useAuth();

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [cacheSavedAt, setCacheSavedAt] = useState(null);

  const loadRooms = useCallback(
    async (isRefresh = false) => {
      if (!isAuthenticated || !token) {
        setLoading(false);
        setRooms([]);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const res = await api.getChatRoomsCached(token);
        setRooms(Array.isArray(res?.data) ? res.data : []);
        setCacheSavedAt(res?.isFromCache ? res.savedAt : null);
      } catch (err) {
        setError(err?.message || 'Gagal memuat daftar obrolan.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated, token]
  );

  useFocusEffect(
    useCallback(() => {
      loadRooms();
    }, [loadRooms])
  );

  return (
    <DarkSheetShell title="Obrolan" subtitle="Koordinasi pengembalian barang">
      {!isAuthenticated ? (
        <View style={styles.center}>
          <View
            style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}
          >
            <Lock size={24} color={colors.textPrimary} strokeWidth={1.8} />
          </View>
          <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary }]}>Masuk Diperlukan</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, textAlign: 'center', lineHeight: 19 }]}>
            Masuk dengan akun Anda untuk melihat dan membalas obrolan klaim barang.
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/(auth)/login')}
            style={[styles.primaryBtn, { backgroundColor: colors.primaryBg }]}
          >
            <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Masuk Akun</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={rooms}
          keyExtractor={(item) => String(item.id)}
          ListHeaderComponent={cacheSavedAt ? <OfflineCacheBanner savedAt={cacheSavedAt} /> : null}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadRooms(true)} tintColor={colors.textPrimary} />
          }
          ListEmptyComponent={
            loading ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.textPrimary} />
              </View>
            ) : error ? (
              <View
                style={[
                  styles.statePanel,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.borderFocus,
                    borderLeftWidth: 4,
                  },
                ]}
              >
                <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary }]}>Gagal Memuat</Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, textAlign: 'center' }]}>
                  {error}
                </Text>
                <TouchableOpacity
                  onPress={() => loadRooms()}
                  style={[styles.primaryBtn, { backgroundColor: colors.primaryBg }]}
                >
                  <RefreshCw size={15} color={colors.primaryText} strokeWidth={2} />
                  <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Muat Ulang</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View
                style={[styles.statePanel, { backgroundColor: colors.surfaceMuted, borderColor: colors.borderHairline }]}
              >
                <MessageSquare size={26} color={colors.textMuted} strokeWidth={1.8} />
                <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary, textAlign: 'center' }]}>
                  Belum ada percakapan
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, textAlign: 'center', lineHeight: 18 }]}>
                  Buka salah satu laporan di Katalog lalu tekan Hubungi Pelapor untuk memulai obrolan.
                </Text>
              </View>
            )
          }
          renderItem={({ item }) => {
            const itemStatus = item.item?.status || item.itemStatus;
            const itemTitle = item.item?.title || item.itemTitle;
            const st = getMonoStatusMeta(itemStatus);
            const isReporter = item.ownerId === user?.id || item.reporterId === user?.id;
            const counterpart =
              item.otherUser?.fullName ||
              item.otherUser?.name ||
              (isReporter ? item.claimerName : item.reporterName) ||
              'Civitas Kampus';
            const lastMsgObj =
              item.lastMessage && typeof item.lastMessage === 'object' ? item.lastMessage : null;
            const previewText = lastMsgObj
              ? lastMsgObj.message
              : typeof item.lastMessage === 'string'
              ? item.lastMessage
              : null;
            const timeIso = lastMsgObj?.createdAt || item.lastMessageAt || item.updatedAt;

            return (
              <TouchableOpacity
                onPress={() => router.push(`/chat/${item.id}`)}
                activeOpacity={0.78}
                accessibilityRole="button"
                style={[
                  styles.roomCard,
                  { backgroundColor: colors.canvas, borderColor: colors.borderHairline },
                ]}
              >
                <View style={styles.roomTop}>
                  <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary, flex: 1 }]} numberOfLines={1}>
                    {/* Tanpa foto, tampilkan nama barang — tanpa kode. */}
                    {itemTitle || 'Laporan Barang'}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyTabular, { color: colors.textMuted, fontSize: 12 }]}>
                    {formatClock(timeIso)}
                  </Text>
                </View>
                <View style={styles.roomMid}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>
                    {counterpart}
                  </Text>
                  {itemStatus ? (
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: st.bg, borderColor: st.border, borderStyle: st.borderStyle },
                      ]}
                    >
                      <Text
                        style={[
                          TYPOGRAPHY.micro,
                          {
                            color: st.text,
                            textDecorationLine: st.strike ? 'line-through' : 'none',
                          },
                        ]}
                      >
                        {st.label}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 2 }]} numberOfLines={1}>
                  {previewText || 'Ketuk untuk membuka percakapan'}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </DarkSheetShell>
  );
}

const styles = StyleSheet.create({
  listContent: { padding: SPACING.md, paddingBottom: 110, gap: 10 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: 10,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statePanel: {
    marginTop: 12,
    padding: 24,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  primaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  roomCard: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 4,
  },
  roomTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  roomMid: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADII.full, borderWidth: 1 },
});