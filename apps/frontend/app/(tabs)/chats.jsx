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

export default function ChatsScreen() {
  const { colors } = useAppTheme();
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
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const res = await api.getChatRoomsCached(token);
        setRooms(Array.isArray(res?.data) ? res.data : []);
        setCacheSavedAt(res?.fromCache ? res.savedAt : null);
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

  const formatTime = (iso) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <DarkSheetShell title="Obrolan" subtitle="Koordinasi pengembalian barang via HTTP">
      {!isAuthenticated ? (
        <View style={styles.center}>
          <View style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
            <Lock size={24} color={colors.text} strokeWidth={1.8} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.text }]}>Masuk Diperlukan</Text>
          <Text style={[styles.stateDesc, { color: colors.textMuted }]}>
            Masuk dengan akun Anda untuk melihat dan membalas obrolan klaim barang.
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/(auth)/login')}
            style={[styles.primaryBtn, { backgroundColor: colors.surfaceDark }]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>Masuk Akun</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={rooms}
          keyExtractor={(item) => String(item.id)}
          ListHeaderComponent={cacheSavedAt ? <OfflineCacheBanner savedAt={cacheSavedAt} /> : null}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadRooms(true)}
              tintColor={colors.text}
            />
          }
          ListEmptyComponent={
            loading ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.text} />
              </View>
            ) : error ? (
              <View style={[styles.stateCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                <Text style={[styles.stateTitle, { color: colors.text }]}>Gagal Memuat</Text>
                <Text style={[styles.stateDesc, { color: colors.textMuted }]}>{error}</Text>
                <TouchableOpacity
                  onPress={() => loadRooms()}
                  style={[styles.primaryBtn, { backgroundColor: colors.surfaceDark }]}
                >
                  <RefreshCw size={15} color={colors.textInverse} strokeWidth={2} />
                  <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>Muat Ulang</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={[styles.stateCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                <MessageSquare size={26} color={colors.textMuted} strokeWidth={1.8} />
                <Text style={[styles.stateTitle, { color: colors.text }]}>Belum ada percakapan</Text>
                <Text style={[styles.stateDesc, { color: colors.textMuted }]}>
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
              item.otherUser?.name ||
              item.otherUser?.fullName ||
              (isReporter ? item.claimerName : item.reporterName) ||
              'Civitas Kampus';
            const lastMsgObj = item.lastMessage && typeof item.lastMessage === 'object' ? item.lastMessage : null;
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
                style={[styles.roomCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
              >
                <View style={styles.roomTop}>
                  <Text style={[styles.roomItemTitle, { color: colors.text }]} numberOfLines={1}>
                    {itemTitle || `Laporan #${String(item.itemId || '').slice(0, 8)}`}
                  </Text>
                  <Text style={[styles.roomTime, { color: colors.textMuted }]}>
                    {formatTime(timeIso)}
                  </Text>
                </View>
                <View style={styles.roomMid}>
                  <Text style={[styles.roomCounterpart, { color: colors.textSecondary }]} numberOfLines={1}>
                    {counterpart}
                  </Text>
                  {itemStatus ? (
                    <View style={[styles.badge, { backgroundColor: st.bg, borderColor: st.border }]}>
                      <Text style={[styles.badgeText, { color: st.text }]}>{st.label}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.roomPreview, { color: colors.textMuted }]} numberOfLines={1}>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl, gap: 10 },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateCard: {
    marginTop: 12,
    padding: 24,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { ...TYPOGRAPHY.title, textAlign: 'center' },
  stateDesc: { ...TYPOGRAPHY.caption, textAlign: 'center', lineHeight: 19 },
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
  primaryBtnText: { ...TYPOGRAPHY.bodySemiBold },
  roomCard: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 4,
  },
  roomTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  roomItemTitle: { ...TYPOGRAPHY.bodySemiBold, flex: 1 },
  roomTime: { ...TYPOGRAPHY.bodyTabular, fontSize: 12 },
  roomMid: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  roomCounterpart: { ...TYPOGRAPHY.caption, flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADII.full, borderWidth: 1 },
  badgeText: { ...TYPOGRAPHY.micro },
  roomPreview: { ...TYPOGRAPHY.caption, marginTop: 2 },
});
