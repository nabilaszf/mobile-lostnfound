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

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [unit, setUnit] = useState(user?.unit || '');
  const [userType, setUserType] = useState(user?.userType || 'mahasiswa');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadData = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const postsRes = await api.getSecurityPostsCached();
      setPosts(Array.isArray(postsRes?.data) ? postsRes.data : []);
      setPostsSavedAt(postsRes?.fromCache ? postsRes.savedAt : null);
    } catch {
      // keep existing posts if any
    } finally {
      setLoadingPosts(false);
    }

    if (isAuthenticated && user?.id) {
      try {
        const itemsRes = await api.getItemsCached({ userId: user.id, limit: 20 });
        setMyItems(Array.isArray(itemsRes?.data) ? itemsRes.data : []);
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
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setUnit(user?.unit || '');
    setUserType(user?.userType || 'mahasiswa');
    setEditModal(true);
  };

  const handleSaveProfile = async () => {
    if (!name.trim()) {
      showToast('Nama lengkap wajib diisi.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
        unit: unit.trim() || undefined,
        userType,
      });
      setEditModal(false);
      showToast('Profil berhasil diperbarui.', 'success');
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
          <View style={[styles.card, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
            <View style={styles.profileTop}>
              <View style={[styles.avatar, { backgroundColor: colors.surfaceDark }]}>
                <User size={20} color="#FFFFFF" strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
                  {user.name}
                </Text>
                <Text style={[styles.profileMeta, { color: colors.textMuted }]} numberOfLines={1}>
                  {user.email}
                </Text>
                <Text style={[styles.profileMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                  {[user.userType, user.unit, user.phone].filter(Boolean).join(' • ') || 'Civitas Kampus'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={openEditProfile}
                style={[styles.iconPillBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
                accessibilityLabel="Edit Profil"
              >
                <Pencil size={15} color={colors.text} strokeWidth={2} />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Akun Civitas Kampus</Text>
            <Text style={[styles.cardDesc, { color: colors.textMuted }]}>
              Masuk untuk membuat laporan, mengelola klaim BAST, dan menggunakan obrolan pelapor.
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/login')}
              style={[styles.primaryBtn, { backgroundColor: colors.surfaceDark }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>Masuk / Daftar</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          onPress={() => setQueueModal(true)}
          activeOpacity={0.8}
          style={[styles.queueCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
        >
          <View style={[styles.queueIconBox, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
            <UploadCloud size={18} color={colors.text} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Antrean Sinkronisasi Offline</Text>
            <Text style={[styles.cardDesc, { color: colors.textMuted }]}>
              {queue.length > 0
                ? `${queue.length} laporan menunggu dikirim ke server`
                : 'Semua data telah tersinkronisasi'}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Shield size={16} color={colors.text} strokeWidth={2} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Direktori Pos Satpam Kampus</Text>
        </View>

        {loadingPosts && posts.length === 0 ? (
          <ActivityIndicator size="small" color={colors.text} style={{ marginVertical: 16 }} />
        ) : (
          <View style={styles.listStack}>
            {posts.map((post) => (
              <View
                key={post.id}
                style={[styles.postCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
              >
                <View style={styles.postTop}>
                  <Text style={[styles.postName, { color: colors.text }]} numberOfLines={1}>
                    {post.name}
                  </Text>
                  <View style={[styles.extPill, { backgroundColor: colors.surfaceDark }]}>
                    <Text style={styles.extText}>EXT {post.phoneExt || '-'}</Text>
                  </View>
                </View>
                <View style={styles.postMetaRow}>
                  <MapPin size={13} color={colors.textMuted} strokeWidth={2} />
                  <Text style={[styles.postMetaText, { color: colors.textSecondary }]}>
                    {post.campusArea || 'Area Kampus'}
                  </Text>
                </View>
                {post.operationalHours ? (
                  <View style={styles.postMetaRow}>
                    <Phone size={13} color={colors.textMuted} strokeWidth={2} />
                    <Text style={[styles.postMetaText, { color: colors.textMuted }]}>
                      Jam Operasional: {post.operationalHours}
                    </Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {isAuthenticated ? (
          <>
            <View style={styles.sectionHeader}>
              <FileText size={16} color={colors.text} strokeWidth={2} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Laporan Saya ({myItems.length})</Text>
            </View>
            {myItems.length === 0 ? (
              <Text style={[styles.cardDesc, { color: colors.textMuted }]}>Belum ada laporan yang dibuat.</Text>
            ) : (
              <View style={styles.listStack}>
                {myItems.map((it) => {
                  const st = getMonoStatusMeta(it.status);
                  return (
                    <TouchableOpacity
                      key={it.id}
                      onPress={() => router.push(`/item/${it.id}`)}
                      style={[styles.myItemRow, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.myItemTitle, { color: colors.text }]} numberOfLines={1}>
                          {it.title}
                        </Text>
                        <Text style={[styles.cardDesc, { color: colors.textMuted }]} numberOfLines={1}>
                          {it.location}
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: st.bg, borderColor: st.border }]}>
                        <Text style={[styles.statusText, { color: st.text }]}>{st.label}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              onPress={handleLogoutPress}
              activeOpacity={0.8}
              style={[styles.logoutBtn, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceCard }]}
            >
              <LogOut size={16} color={colors.text} strokeWidth={2} />
              <Text style={[styles.logoutText, { color: colors.text }]}>Keluar dari Akun</Text>
            </TouchableOpacity>
          </>
        ) : null}
      </ScrollView>

      <QueueSheetModal visible={queueModal} onClose={() => setQueueModal(false)} />

      <Modal visible={editModal} transparent animationType="slide" onRequestClose={() => setEditModal(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditModal(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Edit Profil</Text>
              <TouchableOpacity onPress={() => setEditModal(false)} hitSlop={10}>
                <X size={20} color={colors.text} strokeWidth={2} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={[styles.label, { color: colors.text }]}>Nama Lengkap</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={[styles.input, { borderColor: colors.border, color: colors.text }]}
              />
              <Text style={[styles.label, { color: colors.text }]}>No. Telepon / WhatsApp</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                style={[styles.input, { borderColor: colors.border, color: colors.text }]}
              />
              <Text style={[styles.label, { color: colors.text }]}>Fakultas / Unit</Text>
              <TextInput
                value={unit}
                onChangeText={setUnit}
                style={[styles.input, { borderColor: colors.border, color: colors.text }]}
              />
              <Text style={[styles.label, { color: colors.text }]}>Peran Civitas</Text>
              <View style={styles.roleRow}>
                {USER_TYPES.map((ut) => {
                  const active = userType === ut.value;
                  return (
                    <TouchableOpacity
                      key={ut.value}
                      onPress={() => setUserType(ut.value)}
                      style={[
                        styles.roleChip,
                        {
                          backgroundColor: active ? colors.surfaceDark : colors.surfaceSubtle,
                          borderColor: active ? colors.surfaceDark : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ ...TYPOGRAPHY.micro, color: active ? colors.textInverse : colors.text }}>
                        {ut.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TouchableOpacity
                onPress={handleSaveProfile}
                disabled={savingProfile}
                style={[styles.primaryBtn, { backgroundColor: colors.surfaceDark, marginTop: 8 }]}
              >
                {savingProfile ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>Simpan Profil</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={logoutModal} transparent animationType="fade" onRequestClose={() => setLogoutModal(false)}>
        <View style={styles.modalBackdropCenter}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setLogoutModal(false)} />
          <View style={[styles.alertCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Masih Ada Antrean Offline</Text>
            <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
              Terdapat {queue.length} laporan yang belum dikirim ke server. Pilih tindakan sebelum keluar:
            </Text>
            <TouchableOpacity
              disabled={syncing}
              onPress={async () => {
                await syncNow();
                setLogoutModal(false);
                await logout({ clearQueue: false });
              }}
              style={[styles.primaryBtn, { backgroundColor: colors.surfaceDark }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>
                {syncing ? 'Menyinkronkan...' : 'Sinkronkan Lalu Keluar'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                setLogoutModal(false);
                await logout({ clearQueue: false });
              }}
              style={[styles.secondaryBtn, { borderColor: colors.borderStrong }]}
            >
              <Text style={[styles.logoutText, { color: colors.text }]}>Keluar & Simpan Antrean</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                setLogoutModal(false);
                await logout({ clearQueue: true });
              }}
              style={[styles.secondaryBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.logoutText, { color: colors.textMuted }]}>Keluar & Hapus Antrean</Text>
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
  profileName: { ...TYPOGRAPHY.title },
  profileMeta: { ...TYPOGRAPHY.caption },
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
  cardTitle: { ...TYPOGRAPHY.bodySemiBold },
  cardDesc: { ...TYPOGRAPHY.caption, lineHeight: 18 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  sectionTitle: { ...TYPOGRAPHY.bodySemiBold },
  listStack: { gap: 8 },
  postCard: { padding: 12, borderRadius: RADII.md, borderWidth: 1, gap: 5 },
  postTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  postName: { ...TYPOGRAPHY.bodySemiBold, flex: 1 },
  extPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADII.full },
  extText: { ...TYPOGRAPHY.mono, color: '#FFFFFF' },
  postMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  postMetaText: { ...TYPOGRAPHY.caption },
  myItemRow: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  myItemTitle: { ...TYPOGRAPHY.bodySemiBold },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADII.full, borderWidth: 1 },
  statusText: { ...TYPOGRAPHY.micro },
  primaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryBtnText: { ...TYPOGRAPHY.bodySemiBold },
  secondaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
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
  logoutText: { ...TYPOGRAPHY.bodySemiBold },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalBackdropCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: SPACING.md },
  modalSheet: { borderTopLeftRadius: RADII.sheet, borderTopRightRadius: RADII.sheet, borderWidth: 1 },
  modalHeader: {
    padding: SPACING.md,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { ...TYPOGRAPHY.title },
  modalBody: { padding: SPACING.md, gap: 10, paddingBottom: 28 },
  label: { ...TYPOGRAPHY.captionBold },
  input: {
    minHeight: MIN_TOUCH_SIZE,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    ...TYPOGRAPHY.body,
  },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roleChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADII.full, borderWidth: 1 },
  alertCard: { padding: SPACING.md, borderRadius: RADII.lg, borderWidth: 1, gap: 10 },
});
