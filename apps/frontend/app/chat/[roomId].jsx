import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { ArrowLeft, Send, Lock, RefreshCw } from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../../constants/theme';
import { api } from '../../services/api';
import { ConflictException } from '../../services/errors';
import { useAuth } from '../../services/authContext';
import { useNetworkSync } from '../../services/networkSyncContext';
import { useToast } from '../../services/toastContext';

export default function ChatRoomScreen() {
  const { roomId } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { user, token } = useAuth();
  const { isOnline } = useNetworkSync();
  const { showToast } = useToast();

  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [locked, setLocked] = useState(false);
  const [draft, setDraft] = useState('');
  const listRef = useRef(null);

  const loadMessages = useCallback(
    async (silent = false) => {
      if (!token || !roomId) return;
      if (!silent) setLoading(true);
      try {
        const res = await api.getRoomMessages(roomId, token);
        const data = res?.data;
        const msgList = Array.isArray(data?.messages) ? data.messages : Array.isArray(data) ? data : [];
        const nextRoom = res?.room || data?.room || null;
        if (nextRoom) setRoom(nextRoom);
        setMessages(msgList);
        const status = nextRoom?.item?.status || nextRoom?.itemStatus;
        if (status === 'resolved' || status === 'cancelled') {
          setLocked(true);
        }
      } catch (err) {
        if (!silent) showToast(err?.message || 'Gagal memuat pesan.', 'error');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [roomId, token, showToast]
  );

  useFocusEffect(
    useCallback(() => {
      loadMessages(false);
      const timer = setInterval(() => {
        if (isOnline) loadMessages(true);
      }, 6000);
      return () => clearInterval(timer);
    }, [loadMessages, isOnline])
  );

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages.length]);

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending || locked || !token) return;
    setSending(true);
    try {
      const res = await api.sendMessageHttp(roomId, text, token);
      const created = res?.data;
      setDraft('');
      if (created?.id) {
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      } else {
        loadMessages(true);
      }
    } catch (err) {
      if (err instanceof ConflictException || err?.status === 409) {
        setLocked(true);
        showToast('Percakapan telah dikunci karena status barang selesai/dibatalkan.', 'info');
      } else {
        showToast(err?.message || 'Gagal mengirim pesan.', 'error');
      }
    } finally {
      setSending(false);
    }
  };

  const formatClock = (iso) => {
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
    <View style={[styles.root, { backgroundColor: colors.surfaceDark }]}>
      <SafeAreaView edges={['top']} style={styles.topSafe}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn} hitSlop={8}>
            <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {room?.item?.title || room?.itemTitle || 'Ruang Obrolan'}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              HTTP Sync 6s • {locked ? 'Terkunci' : isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => loadMessages(false)} style={styles.iconBtn} hitSlop={8}>
            <RefreshCw size={16} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <KeyboardAvoidingView
        style={[styles.sheet, { backgroundColor: colors.surfaceCard }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.text} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item, idx) => String(item.id || idx)}
            contentContainerStyle={styles.msgList}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Belum ada pesan. Mulailah percakapan untuk koordinasi barang.
              </Text>
            }
            renderItem={({ item }) => {
              if (item.isSystemMessage) {
                return (
                  <View style={styles.sysWrap}>
                    <View style={[styles.sysLine, { backgroundColor: colors.border }]} />
                    <Text style={[styles.sysText, { color: colors.textMuted }]}>
                      {item.message}
                    </Text>
                    <View style={[styles.sysLine, { backgroundColor: colors.border }]} />
                  </View>
                );
              }

              const mine = item.senderId === user?.id;
              return (
                <View style={[styles.bubbleRow, mine ? styles.rowRight : styles.rowLeft]}>
                  <View
                    style={[
                      styles.bubble,
                      mine
                        ? { backgroundColor: colors.surfaceDark }
                        : { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, borderWidth: 1 },
                    ]}
                  >
                    <Text style={[styles.bubbleText, { color: mine ? '#FFFFFF' : colors.text }]}>
                      {item.message}
                    </Text>
                    <Text style={[styles.bubbleTime, { color: mine ? '#A3A3A3' : colors.textMuted }]}>
                      {formatClock(item.createdAt)}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
        )}

        <SafeAreaView edges={['bottom']} style={[styles.composerSafe, { borderTopColor: colors.border }]}>
          {locked ? (
            <View style={[styles.lockedBar, { backgroundColor: colors.surfaceSubtle }]}>
              <Lock size={15} color={colors.textMuted} strokeWidth={2} />
              <Text style={[styles.lockedText, { color: colors.textMuted }]}>
                Percakapan dikunci karena laporan telah selesai atau dibatalkan.
              </Text>
            </View>
          ) : (
            <View style={styles.composerRow}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Tulis pesan..."
                placeholderTextColor={colors.textMuted}
                multiline
                style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.text }]}
              />
              <TouchableOpacity
                onPress={handleSend}
                disabled={sending || !draft.trim()}
                style={[
                  styles.sendBtn,
                  { backgroundColor: colors.surfaceDark, opacity: sending || !draft.trim() ? 0.45 : 1 },
                ]}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Send size={18} color="#FFFFFF" strokeWidth={2} />
                )}
              </TouchableOpacity>
            </View>
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topSafe: { paddingHorizontal: SPACING.md, paddingBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 6 },
  iconBtn: {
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
  headerSub: { ...TYPOGRAPHY.mono, color: '#A3A3A3', marginTop: 2 },
  sheet: {
    flex: 1,
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    overflow: 'hidden',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  msgList: { padding: SPACING.md, gap: 10, flexGrow: 1 },
  emptyText: { ...TYPOGRAPHY.caption, textAlign: 'center', marginTop: 40 },
  sysWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6 },
  sysLine: { flex: 1, height: 1 },
  sysText: { ...TYPOGRAPHY.micro, textAlign: 'center', maxWidth: '72%' },
  bubbleRow: { flexDirection: 'row' },
  rowRight: { justifyContent: 'flex-end' },
  rowLeft: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.lg,
    gap: 4,
  },
  bubbleText: { ...TYPOGRAPHY.body },
  bubbleTime: { ...TYPOGRAPHY.bodyTabular, fontSize: 10, alignSelf: 'flex-end' },
  composerSafe: { borderTopWidth: 1, padding: SPACING.sm },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    maxHeight: 110,
    borderWidth: 1,
    borderRadius: RADII.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...TYPOGRAPHY.body,
  },
  sendBtn: {
    width: MIN_TOUCH_SIZE,
    height: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedBar: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lockedText: { ...TYPOGRAPHY.caption, flex: 1 },
});
