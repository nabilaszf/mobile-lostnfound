import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Modal,
  Pressable,
  ActivityIndicator,
  Share,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Shield,
  Phone,
  MapPin,
  UploadCloud,
  User,
  Pencil,
  LogOut,
  FileText,
  ChevronRight,
  X,
} from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../../constants/theme';
import { USER_TYPES, getMonoStatusMeta } from '../../constants/lostNFound';
import { api } from '../../services/api';
import { useAuth } from '../../services/authContext';
import { useNetworkSync } from '../../services/networkSyncContext';
import { useToast } from '../../services/toastContext';
import { DarkSheetShell } from '../../components/DarkSheetShell';
import { OfflineCacheBanner } from '../../components/OfflineCacheBanner';
import { QueueSheetModal } from '../../components/QueueSheetModal';

function userTypeLabel(value) {
  const found = USER_TYPES.find((t) => t.value === value);
  return found ? found.label : value || '';
}

export default function ProfileScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { user, isAuthenticated, updateProfile, logout } = useAuth();
  const { queue, syncNow, syncing } = useNetworkSync();
  const { showToast } = useToast();

  const [posts, setPosts] = useState([]);
  const [postsSavedAt, setPostsSavedAt] = useState(null);
  const [myItems, setMyItems] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

  const [queueModal, setQueueModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [unit, setUnit] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Kontrak live API: fullName / phoneNumber / facultyOrUnit (dengan fallback toleran).
  const displayName = user?.fullName || user?.name || 'Civitas Kampus';
  const displayEmail = user?.email || '';
  const displayPhone = user?.phoneNumber || user?.phone || '';
  const displayUnit = user?.facultyOrUnit || user?.unit || '';
  const displayType = user?.userType || '';

  const loadData = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const postsRes = await api.getSecurityPostsCached();
      setPosts(Array.isArray(postsRes?.data) ? postsRes.data : []);
      setPostsSavedAt(postsRes?.isFromCache ? postsRes.savedAt : null);
    } catch {
      // keep existing posts if any
    } finally {
      setLoadingPosts(false);
    }

    if (isAuthenticated && user?.id) {
      try {
        const itemsRes = await api.getItemsCached({ userId: user.id, limit: 20 });
        const list = Array.isArray(itemsRes?.data?.items) ? itemsRes.data.items : [];
        setMyItems(list.filter((it) => it.userId === user.id || it.reporter?.id === user.id));
      } catch {
        // ignore secondary error
      }
    } else {
      setMyItems([]);
    }
  }, [isAuthenticated, user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const openEditProfile = () => {
    setFullName(displayName === 'Civitas Kampus' ? '' : displayName);
    setPhone(displayPhone);
    setUnit(displayUnit);
    setEditModal(true);
  };

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      showToast('Nama lengkap wajib diisi.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      // Kontrak design.md §6.2 — PATCH /api/auth/me { fullName?, facultyOrUnit?, phoneNumber? }
      const result = await updateProfile({
        fullName: fullName.trim(),
        ...(phone.trim() ? { phoneNumber: phone.trim() } : {}),
        ...(unit.trim() ? { facultyOrUnit: unit.trim() } : {}),
      });
      if (result && result.success === false) {
        showToast(result?.error || 'Gagal memperbarui profil.', 'error');
      } else {
        setEditModal(false);
        showToast('Profil berhasil diperbarui.', 'success');
      }
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui profil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogoutPress = () => {
    if (queue.length > 0) {
      setLogoutModal(true);
    } else {
      logout({ clearQueue: false });
      showToast('Anda telah keluar dari akun.', 'info');
    }
  };
  return (
    <DarkSheetShell title="Pos & Profil" subtitle="Direktori Pos Satpam, Antrean Offline & Akun">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {postsSavedAt ? <OfflineCacheBanner savedAt={postsSavedAt} /> : null}

        {isAuthenticated && user ? (
          <View style={[styles.card, { backgroundColor: colors.canvas, borderColor: colors.borderHairline }]}>
            <View style={styles.profileTop}>
              <View style={[styles.avatar, { backgroundColor: colors.primaryBg }]}>
                <Text style={[TYPOGRAPHY.title, { color: colors.primaryText }]}>
                  {(displayName || 'C').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary }]} numberOfLines={1}>
                  {displayName}
                </Text>
                {displayEmail ? (
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]} numberOfLines={1}>
                    {displayEmail}
                  </Text>
                ) : null}
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]} numberOfLines={1}>
                  {[userTypeLabel(displayType), displayUnit, displayPhone].filter(Boolean).join(' • ') || 'Civitas Kampus'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={openEditProfile}
                style={[styles.iconPillBtn, { borderColor: colors.borderInteractive, backgroundColor: colors.surfaceSubtle }]}
                accessibilityLabel="Edit Profil"
              >
                <Pencil size={15} color={colors.textPrimary} strokeWidth={2} />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}>
            <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>Akun Civitas Kampus</Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, lineHeight: 18 }]}>
              Masuk untuk membuat laporan, mengelola klaim BAST, dan menggunakan obrolan pelapor.
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/login')}
              style={[styles.primaryBtn, { backgroundColor: colors.primaryBg }]}
            >
              <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Masuk / Daftar</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          onPress={() => setQueueModal(true)}
          activeOpacity={0.8}
          style={[styles.queueCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}
        >
          <View style={[styles.queueIconBox, { backgroundColor: colors.canvas, borderColor: colors.borderHairline }]}>
            <UploadCloud size={18} color={colors.textPrimary} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>
              Antrean Sinkronisasi Offline
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
              {queue.length > 0
                ? `${queue.length} laporan menunggu dikirim ke server`
                : 'Semua data telah tersinkronisasi'}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Shield size={16} color={colors.textPrimary} strokeWidth={2} />
          <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>
            Direktori Pos Satpam Kampus
          </Text>
        </View>

        {loadingPosts && posts.length === 0 ? (
          <ActivityIndicator size="small" color={colors.textPrimary} style={{ marginVertical: 16 }} />
        ) : (
          <View style={styles.listStack}>
            {posts.map((post) => (
              <View
                key={post.id}
                style={[styles.postCard, { backgroundColor: colors.canvas, borderColor: colors.borderHairline }]}
              >
                <View style={styles.postTop}>
                  <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary, flex: 1 }]} numberOfLines={1}>
                    {post.postName || post.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      const ext = post.phoneExtension || post.phoneExt;
                      if (ext) {
                        Share.share({ message: `${post.postName} - Ekstensi ${ext}` });
                      }
                    }}
                    activeOpacity={0.8}
                    style={[styles.extPill, { backgroundColor: colors.primaryBg }]}
                  >
                    <Phone size={11} color="#FFFFFF" style={{ marginRight: 4 }} />
                    <Text style={[TYPOGRAPHY.mono, { color: '#FFFFFF' }]}>
                      EXT {post.phoneExtension || post.phoneExt || '-'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.postMetaRow}>
                  <MapPin size={13} color={colors.textMuted} strokeWidth={2} />
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, flex: 1 }]}>
                    {post.locationDescription || post.campusArea || 'Area Kampus'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {isAuthenticated ? (
          <>
            <View style={styles.sectionHeader}>
              <FileText size={16} color={colors.textPrimary} strokeWidth={2} />
              <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>
                Laporan Saya ({myItems.length})
              </Text>
            </View>
            {myItems.length === 0 ? (
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                Belum ada laporan yang dibuat.
              </Text>
            ) : (
              <View style={styles.listStack}>
                {myItems.map((it) => {
                  const st = getMonoStatusMeta(it.status);
                  return (
                    <TouchableOpacity
                      key={it.id}
                      onPress={() => router.push(`/item/${it.id}`)}
                      style={[styles.myItemRow, { backgroundColor: colors.canvas, borderColor: colors.borderHairline }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]} numberOfLines={1}>
                          {it.title}
                        </Text>
                        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]} numberOfLines={1}>
                          {it.location}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: st.bg, borderColor: st.border, borderStyle: st.borderStyle },
                        ]}
                      >
                        <Text
                          style={[
                            TYPOGRAPHY.micro,
                            { color: st.text, textDecorationLine: st.strike ? 'line-through' : 'none' },
                          ]}
                        >
                          {st.label}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              onPress={handleLogoutPress}
              activeOpacity={0.8}
              style={[styles.logoutBtn, { borderColor: colors.borderInteractive, backgroundColor: colors.canvas }]}
            >
              <LogOut size={16} color={colors.textPrimary} strokeWidth={2} />
              <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>Keluar dari Akun</Text>
            </TouchableOpacity>
          </>
        ) : null}
      </ScrollView>

      <QueueSheetModal visible={queueModal} onClose={() => setQueueModal(false)} />

      <Modal visible={editModal} transparent animationType="slide" onRequestClose={() => setEditModal(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditModal(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.canvas, borderColor: colors.borderHairline }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.borderHairline }]}>
              <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary }]}>Edit Profil</Text>
              <TouchableOpacity onPress={() => setEditModal(false)} hitSlop={10}>
                <X size={20} color={colors.textPrimary} strokeWidth={2} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>Nama Lengkap</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Nama lengkap sesuai KTM/NIP"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { borderColor: colors.borderInteractive, color: colors.textPrimary }]}
              />
              <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>No. Telepon / WhatsApp</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="081234567890"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { borderColor: colors.borderInteractive, color: colors.textPrimary }]}
              />
              <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>Fakultas / Unit Kerja</Text>
              <TextInput
                value={unit}
                onChangeText={setUnit}
                placeholder="misal: Fakultas Teknik"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { borderColor: colors.borderInteractive, color: colors.textPrimary }]}
              />
              <TouchableOpacity
                onPress={handleSaveProfile}
                disabled={savingProfile}
                style={[styles.primaryBtn, { backgroundColor: colors.primaryBg, marginTop: 10 }]}
              >
                {savingProfile ? (
                  <ActivityIndicator size="small" color={colors.primaryText} />
                ) : (
                  <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Simpan Profil</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={logoutModal} transparent animationType="fade" onRequestClose={() => setLogoutModal(false)}>
        <View style={styles.modalBackdropCenter}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setLogoutModal(false)} />
          <View style={[styles.alertCard, { backgroundColor: colors.canvas, borderColor: colors.borderHairline }]}>
            <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary }]}>Masih Ada Antrean Offline</Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, lineHeight: 19 }]}>
              Terdapat {queue.length} laporan yang belum dikirim ke server. Pilih tindakan sebelum keluar:
            </Text>
            <TouchableOpacity
              disabled={syncing}
              onPress={async () => {
                setLogoutModal(false);
                const res = await syncNow();
                if (res?.failed > 0) {
                  showToast('Sebagian antrean gagal sinkron. Periksa panel antrean.', 'error');
                  return;
                }
                await logout({ clearQueue: false });
                showToast('Antrean tersinkron. Anda telah keluar.', 'success');
              }}
              style={[styles.primaryBtn, { backgroundColor: colors.primaryBg }]}
            >
              <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>
                {syncing ? 'Menyinkronkan...' : 'Sinkronkan Lalu Keluar'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                setLogoutModal(false);
                await logout({ clearQueue: false });
              }}
              style={[styles.ghostBtn, { borderColor: colors.borderInteractive }]}
            >
              <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>Keluar & Simpan Antrean</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                setLogoutModal(false);
                await logout({ clearQueue: true });
              }}
              style={[styles.ghostBtn, { borderColor: colors.borderHairline }]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>Keluar & Hapus Antrean</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </DarkSheetShell>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACING.md, paddingBottom: 110, gap: 12 },
  card: { padding: 14, borderRadius: RADII.md, borderWidth: 1, gap: 10 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueCard: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  queueIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  listStack: { gap: 8 },
  postCard: { padding: 12, borderRadius: RADII.md, borderWidth: 1, gap: 5 },
  postTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  extPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  postMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  myItemRow: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADII.full, borderWidth: 1 },
  primaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  ghostBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    marginTop: 4,
  },
  logoutBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(5,5,5,0.55)', justifyContent: 'flex-end' },
  modalBackdropCenter: {
    flex: 1,
    backgroundColor: 'rgba(5,5,5,0.55)',
    justifyContent: 'center',
    padding: SPACING.md,
  },
  modalSheet: {
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderWidth: 1,
  },
  modalHeader: {
    padding: SPACING.md,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalBody: { padding: SPACING.md, gap: 8, paddingBottom: 28 },
  input: {
    minHeight: MIN_TOUCH_SIZE,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    ...TYPOGRAPHY.body,
  },
  alertCard: { padding: SPACING.md, borderRadius: RADII.lg, borderWidth: 1, gap: 10 },
});