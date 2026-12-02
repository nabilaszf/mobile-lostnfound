import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Keyboard,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { ArrowLeft, Send, Lock, RefreshCw } from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../../constants/theme';
import { api } from '../../services/api';
import { ConflictException } from '../../services/errors';
import { useAuth } from '../../services/authContext';
import { useNetworkSync } from '../../services/networkSyncContext';
import { useToast } from '../../services/toastContext';

const POLL_INTERVAL_MS = 6000; // design.md §5.5 — polling HTTP saat room aktif (5–8s)

// Lebar maksimal kolom konten chat — di tablet/layar lebar, konten tetap proporsional.
const CHAT_MAX_WIDTH = 720;

function formatClock(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function ChatRoomScreen() {
  const { roomId } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { user, token } = useAuth();
  const { isOnline } = useNetworkSync();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();

  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [locked, setLocked] = useState(false);
  const [draft, setDraft] = useState('');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardPad, setKeyboardPad] = useState(0);
  const listRef = useRef(null);
  const keyboardVisibleRef = useRef(false);
  const lastKbHeightRef = useRef(0);
  // Tinggi window terakhir saat keyboard TERTUTUP — acuan mendeteksi apakah device
  // ikut mengecilkan window saat keyboard muncul (adjustResize) atau tidak (edge-to-edge).
  const closedWindowHRef = useRef(Dimensions.get('window').height);

  // ——— Keyboard avoidance ADAPTIF per device ———
  // • Device yang me-resize window (adjustResize): window sudah menyempit sebesar
  //   keyboard -> tidak butuh padding tambahan.
  // • Device edge-to-edge (window tidak berubah): composer perlu diangkat setinggi keyboard.
  // Perhitungan dipantau ulang setiap perubahan ukuran window agar selalu pas di HP maupun tablet.
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const computePad = () => {
      const shrink = Math.max(0, closedWindowHRef.current - Dimensions.get('window').height);
      return Math.max(0, lastKbHeightRef.current - shrink);
    };

    const dimSub = Dimensions.addEventListener('change', ({ window }) => {
      if (keyboardVisibleRef.current) {
        setKeyboardPad(computePad());
      } else {
        closedWindowHRef.current = window.height;
      }
    });

    const showSub = Keyboard.addListener(showEvent, (e) => {
      lastKbHeightRef.current = e?.endCoordinates?.height || 0;
      keyboardVisibleRef.current = true;
      setKeyboardVisible(true);
      setKeyboardPad(computePad());
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardVisibleRef.current = false;
      closedWindowHRef.current = Dimensions.get('window').height;
      setKeyboardVisible(false);
      setKeyboardPad(0);
    });

    return () => {
      dimSub?.remove();
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Saat keyboard muncul, daftar pesan ikut digulir agar pesan terakhir tetap terlihat.
  useEffect(() => {
    if (keyboardVisible) {
      const t = setTimeout(() => {
        try {
          listRef.current?.scrollToEnd({ animated: true });
        } catch {
          // list belum siap digulir
        }
      }, 120);
      return () => clearTimeout(t);
    }
  }, [keyboardVisible, keyboardPad]);

  const loadMessages = useCallback(
    async (silent = false) => {
      if (!token || !roomId) return;
      if (!silent) setLoading(true);
      try {
        // api.getRoomMessages mengembalikan { messages, room }.
        const res = await api.getRoomMessages(roomId, token);
        const msgList = Array.isArray(res?.messages)
          ? res.messages
          : Array.isArray(res?.data?.messages)
          ? res.data.messages
          : Array.isArray(res?.data)
          ? res.data
          : [];
        const nextRoom = res?.room || res?.data?.room || null;
        if (nextRoom) setRoom(nextRoom);
        setMessages(msgList);
        const status = nextRoom?.item?.status || nextRoom?.itemStatus;
        setLocked(status === 'resolved' || status === 'cancelled');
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
      }, POLL_INTERVAL_MS);
      return () => clearInterval(timer);
    }, [loadMessages, isOnline])
  );

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        try {
          listRef.current?.scrollToEnd({ animated: true });
        } catch {
          // list belum siap digulir
        }
      }, 80);
    }
  }, [messages.length]);

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending || locked || !token) return;
    setSending(true);
    try {
      const created = await api.sendMessageHttp(roomId, text, token);
      setDraft('');
      if (created?.id) {
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      } else {
        loadMessages(true);
      }
    } catch (err) {
      if (err instanceof ConflictException || err?.status === 409) {
        setLocked(true);
        showToast('Percakapan dikunci karena laporan selesai/dibatalkan.', 'info');
      } else {
        showToast(err?.message || 'Gagal mengirim pesan.', 'error');
      }
    } finally {
      setSending(false);
    }
  };

  // Bawah composer: tinggi keyboard tersisa saat aktif, atau safe-area saat tertutup.
  const composerBottomPad = keyboardVisible ? keyboardPad : insets.bottom;

  // Kembali ke daftar obrolan; fallback bila riwayat navigasi kosong.
  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/chats');
  };
  return (
    <View style={[styles.root, { backgroundColor: colors.outerFrame }]}>
      <SafeAreaView edges={['top']} style={styles.topSafe}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={handleBack} style={styles.iconBtn} hitSlop={8}>
            <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.title, { color: '#FFFFFF' }]} numberOfLines={1}>
              {room?.item?.title || room?.itemTitle || 'Ruang Obrolan'}
            </Text>
            <Text style={[TYPOGRAPHY.mono, { color: '#A3A3A3', marginTop: 2 }]} numberOfLines={1}>
              HTTP Sync 6s • {locked ? 'Terkunci' : isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => loadMessages(false)} style={styles.iconBtn} hitSlop={8}>
            <RefreshCw size={16} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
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
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(entry, idx) => String(entry.id || idx)}
            contentContainerStyle={styles.msgList}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, textAlign: 'center', marginTop: 40 }]}>
                Belum ada pesan. Mulailah percakapan untuk koordinasi barang.
              </Text>
            }
            renderItem={({ item: entry }) => {
              if (entry.isSystemMessage) {
                return (
                  <View style={styles.sysWrap}>
                    <View style={[styles.sysLine, { backgroundColor: colors.borderHairline }]} />
                    <Text style={[TYPOGRAPHY.micro, { color: colors.textMuted, textAlign: 'center', maxWidth: '72%' }]}>
                      {entry.message}
                    </Text>
                    <View style={[styles.sysLine, { backgroundColor: colors.borderHairline }]} />
                  </View>
                );
              }

              const mine = entry.senderId === user?.id || entry.sender?.id === user?.id;
              return (
                <View style={[styles.bubbleRow, mine ? styles.rowRight : styles.rowLeft]}>
                  <View
                    style={[
                      styles.bubble,
                      mine
                        ? { backgroundColor: colors.primaryBg }
                        : {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.borderHairline,
                            borderWidth: 1,
                          },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.body, { color: mine ? '#FFFFFF' : colors.textPrimary }]}>
                      {entry.message}
                    </Text>
                    <Text
                      style={[
                        TYPOGRAPHY.bodyTabular,
                        { color: mine ? '#A3A3A3' : colors.textMuted, fontSize: 10, alignSelf: 'flex-end' },
                      ]}
                    >
                      {formatClock(entry.createdAt)}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
        )}

        {/* Composer: paddingBottom adaptif per device — mengikuti keyboard/safe-area. */}
        <View
          style={[
            styles.composerSafe,
            {
              borderTopColor: colors.borderHairline,
              paddingBottom: SPACING.sm + composerBottomPad,
            },
          ]}
        >
          {locked ? (
            <View style={[styles.lockedBar, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}>
              <Lock size={15} color={colors.textMuted} strokeWidth={2} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, flex: 1 }]}>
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
                onFocus={() => {
                  setTimeout(() => {
                    try {
                      listRef.current?.scrollToEnd({ animated: true });
                    } catch {
                      // list belum siap
                    }
                  }, 250);
                }}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderHairline,
                    color: colors.textPrimary,
                  },
                ]}
              />
              <TouchableOpacity
                onPress={handleSend}
                disabled={sending || !draft.trim()}
                accessibilityRole="button"
                accessibilityLabel="Kirim pesan"
                style={[
                  styles.sendBtn,
                  { backgroundColor: colors.primaryBg, opacity: sending || !draft.trim() ? 0.45 : 1 },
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
        </View>
      </View>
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
  sheet: { flex: 1, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  msgList: {
    padding: SPACING.md,
    gap: 10,
    flexGrow: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: CHAT_MAX_WIDTH,
  },
  sysWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6 },
  sysLine: { flex: 1, height: 1 },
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
  composerSafe: { borderTopWidth: 1, paddingHorizontal: SPACING.sm, paddingTop: SPACING.sm },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    alignSelf: 'center',
    width: '100%',
    maxWidth: CHAT_MAX_WIDTH,
  },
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
    borderWidth: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: CHAT_MAX_WIDTH,
  },
});