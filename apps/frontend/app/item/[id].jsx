import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  User,
  Phone,
  Shield,
  MessageSquare,
  Pencil,
  Ban,
  FileCheck2,
  X,
} from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../../constants/theme';
import {
  getMonoTypeMeta,
  getMonoStatusMeta,
  resolveMediaUrl,
} from '../../constants/lostNFound';
import { api } from '../../services/api';
import { useAuth } from '../../services/authContext';
import { useToast } from '../../services/toastContext';
import { OfflineCacheBanner } from '../../components/OfflineCacheBanner';

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { user, token, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cacheSavedAt, setCacheSavedAt] = useState(null);
  const [busyAction, setBusyAction] = useState(false);

  const [bastModal, setBastModal] = useState(false);
  const [bastLoading, setBastLoading] = useState(false);
  const [bastData, setBastData] = useState(null);

  const loadItem = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getItemByIdCached(id);
      setItem(res?.data || null);
      setCacheSavedAt(res?.fromCache ? res.savedAt : null);
    } catch (err) {
      setError(err?.message || 'Gagal memuat detail laporan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadItem();
    }, [loadItem])
  );

  const isOwner = Boolean(user?.id && (item?.userId === user.id || item?.reporter?.id === user.id));
  const photoUrl = resolveMediaUrl(item?.imageUrl);
  const typeMeta = getMonoTypeMeta(item?.type);
  const statusMeta = getMonoStatusMeta(item?.status);

  const handleOpenChat = async () => {
    if (!isAuthenticated || !token) {
      router.push('/(auth)/login');
      return;
    }
    setBusyAction(true);
    try {
      const res = await api.findOrCreateRoom(item.id, token);
      const roomId = res?.data?.id || res?.data?.roomId;
      if (roomId) router.push(`/chat/${roomId}`);
      else showToast('Ruang obrolan tidak ditemukan.', 'error');
    } catch (err) {
      showToast(err?.message || 'Gagal membuka ruang obrolan.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCancelReport = () => {
    Alert.alert(
      'Batalkan Laporan',
      'Laporan yang dibatalkan tidak lagi tampil sebagai laporan aktif. Lanjutkan?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Batalkan',
          style: 'destructive',
          onPress: async () => {
            setBusyAction(true);
            try {
              await api.cancelItem(item.id, token);
              showToast('Laporan dibatalkan.', 'success');
              loadItem();
            } catch (err) {
              showToast(err?.message || 'Gagal membatalkan laporan.', 'error');
            } finally {
              setBusyAction(false);
            }
          },
        },
      ]
    );
  };

  const handleOpenBast = async () => {
    const claimId = item?.claimValidation?.id;
    if (!claimId || !token) return;
    setBastModal(true);
    setBastLoading(true);
    try {
      const res = await api.getClaimById(claimId, token);
      setBastData(res?.data || null);
    } catch (err) {
      showToast(err?.message || 'Gagal memuat ringkasan BAST.', 'error');
      setBastModal(false);
    } finally {
      setBastLoading(false);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return String(iso).slice(0, 10);
    }
  };

  const postName = item?.securityPost?.name || item?.securityPostName;
  const reporterName = item?.reporter?.name || item?.reporterName || 'Civitas Kampus';
  const reporterRole = item?.reporter?.userType || item?.reporterUserType;
  const reporterUnit = item?.reporter?.unit || item?.reporterUnit;

  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceDark }]}>
      <SafeAreaView edges={['top']} style={styles.topSafe}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>Detail Laporan</Text>
            <Text style={styles.headerCode}>#{String(id || '').slice(0, 8).toUpperCase()}</Text>
          </View>
        </View>
      </SafeAreaView>

      <View style={[styles.sheet, { backgroundColor: colors.surfaceCard }]}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.text} />
          </View>
        ) : error || !item ? (
          <View style={styles.center}>
            <Text style={[styles.errText, { color: colors.textMuted }]}>{error || 'Laporan tidak ditemukan.'}</Text>
            <TouchableOpacity
              onPress={loadItem}
              style={[styles.primaryBtn, { backgroundColor: colors.surfaceDark }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>Muat Ulang</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {cacheSavedAt ? <OfflineCacheBanner savedAt={cacheSavedAt} /> : null}

            <View style={[styles.mediaBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
              {photoUrl ? (
                <Image source={{ uri: photoUrl }} style={styles.mediaImg} resizeMode="cover" />
              ) : (
                <View style={styles.mediaPlaceholder}>
                  <Text style={[styles.placeholderTitle, { color: colors.text }]} numberOfLines={3}>
                    {item.title}
                  </Text>
                  <Text style={[styles.placeholderSub, { color: colors.textMuted }]}>
                    Tidak ada lampiran foto
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: typeMeta.bg, borderColor: typeMeta.border }]}>
                <Text style={[styles.badgeText, { color: typeMeta.text }]}>{typeMeta.label}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: statusMeta.bg, borderColor: statusMeta.border }]}>
                <Text style={[styles.badgeText, { color: statusMeta.text }]}>{statusMeta.label}</Text>
              </View>
              {item.category ? (
                <View style={[styles.badge, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                  <Text style={[styles.badgeText, { color: colors.textSecondary }]}>{item.category}</Text>
                </View>
              ) : null}
            </View>

            <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {item.description || 'Tidak ada deskripsi tambahan.'}
            </Text>

            <View style={[styles.infoCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
              <InfoRow icon={MapPin} label="Lokasi Kampus" value={item.location || '-'} colors={colors} />
              <InfoRow icon={Calendar} label="Tanggal Kejadian" value={formatDate(item.dateOccurred)} colors={colors} />
              <InfoRow
                icon={User}
                label="Pelapor"
                value={[reporterName, reporterRole, reporterUnit].filter(Boolean).join(' • ')}
                colors={colors}
              />
              <InfoRow icon={Phone} label="Kontak Pelapor" value={item.contactInfo || 'Hubungi via obrolan'} colors={colors} />
            </View>

            {postName ? (
              <View style={[styles.custodyCard, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceCard }]}>
                <View style={styles.custodyHeader}>
                  <Shield size={16} color={colors.text} strokeWidth={2} />
                  <Text style={[styles.custodyTitle, { color: colors.text }]}>Status Penitipan Pos Satpam</Text>
                </View>
                <Text style={[styles.custodyName, { color: colors.text }]}>{postName}</Text>
                <Text style={[styles.custodyMeta, { color: colors.textSecondary }]}>
                  {item.storageLockerNumber ? `Loker: ${item.storageLockerNumber}` : 'Loker belum ditetapkan'}
                  {item.securityReceivedBy ? ` • Petugas: ${item.securityReceivedBy}` : ''}
                </Text>
              </View>
            ) : null}

            {isOwner && item.status === 'resolved' && item.claimValidation?.id ? (
              <TouchableOpacity
                onPress={handleOpenBast}
                style={[styles.secondaryBtn, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceSubtle }]}
              >
                <FileCheck2 size={18} color={colors.text} strokeWidth={2} />
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Lihat Ringkasan BAST Klaim</Text>
              </TouchableOpacity>
            ) : null}

            {isOwner && item.status === 'active' ? (
              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={() => router.push(`/item/edit/${item.id}`)}
                  style={[styles.secondaryBtn, { flex: 1, borderColor: colors.borderStrong }]}
                >
                  <Pencil size={16} color={colors.text} strokeWidth={2} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleCancelReport}
                  disabled={busyAction}
                  style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.surfaceDark }]}
                >
                  <Ban size={16} color={colors.textInverse} strokeWidth={2} />
                  <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>Batalkan</Text>
                </TouchableOpacity>
              </View>
            ) : !isOwner && item.status === 'active' ? (
              <TouchableOpacity
                onPress={handleOpenChat}
                disabled={busyAction}
                style={[styles.primaryBtn, { backgroundColor: colors.surfaceDark }]}
              >
                {busyAction ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <>
                    <MessageSquare size={18} color={colors.textInverse} strokeWidth={2} />
                    <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>
                      {isAuthenticated ? 'Hubungi Pelapor / Klaim' : 'Masuk untuk Hubungi Pelapor'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        )}
      </View>

      <Modal visible={bastModal} transparent animationType="fade" onRequestClose={() => setBastModal(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setBastModal(false)} />
          <View style={[styles.modalCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Berita Acara Serah Terima (BAST)</Text>
              <TouchableOpacity onPress={() => setBastModal(false)} hitSlop={10}>
                <X size={20} color={colors.text} strokeWidth={2} />
              </TouchableOpacity>
            </View>
            {bastLoading ? (
              <View style={{ padding: 24, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.text} />
              </View>
            ) : (
              <View style={styles.bastBody}>
                <Text style={[styles.bastRow, { color: colors.text }]}>
                  Penerima / Pengklaim: {bastData?.claimerName || '-'}
                </Text>
                <Text style={[styles.bastRow, { color: colors.textSecondary }]}>
                  Identitas (NIM/NIP): {bastData?.claimerNim || '-'}
                </Text>
                <Text style={[styles.bastRow, { color: colors.textSecondary }]}>
                  Kontak: {bastData?.claimerContact || '-'}
                </Text>
                <Text style={[styles.bastRow, { color: colors.textSecondary }]}>
                  Tanggal Selesai: {formatDate(bastData?.validatedAt || bastData?.createdAt)}
                </Text>
                {bastData?.notes ? (
                  <Text style={[styles.bastNotes, { color: colors.textSecondary }]}>Catatan: {bastData.notes}</Text>
                ) : null}
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function InfoRow({ icon: Icon, label, value, colors }) {
  return (
    <View style={styles.infoRow}>
      <Icon size={15} color={colors.textMuted} strokeWidth={2} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: colors.text }]}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topSafe: { paddingHorizontal: SPACING.md, paddingBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 6 },
  backBtn: {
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
  headerCode: { ...TYPOGRAPHY.mono, color: '#A3A3A3', marginTop: 2 },
  sheet: {
    flex: 1,
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    overflow: 'hidden',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.lg, gap: 12 },
  errText: { ...TYPOGRAPHY.body, textAlign: 'center' },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 14 },
  mediaBox: {
    height: 220,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mediaImg: { width: '100%', height: '100%' },
  mediaPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: 6,
  },
  placeholderTitle: { ...TYPOGRAPHY.title, textAlign: 'center' },
  placeholderSub: { ...TYPOGRAPHY.caption, textAlign: 'center' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  badgeText: { ...TYPOGRAPHY.micro },
  title: { ...TYPOGRAPHY.heading },
  description: { ...TYPOGRAPHY.body, lineHeight: 22 },
  infoCard: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 12,
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  infoLabel: { ...TYPOGRAPHY.micro },
  infoValue: { ...TYPOGRAPHY.bodySemiBold, marginTop: 1 },
  custodyCard: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 4,
  },
  custodyHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  custodyTitle: { ...TYPOGRAPHY.captionBold },
  custodyName: { ...TYPOGRAPHY.bodySemiBold, marginTop: 2 },
  custodyMeta: { ...TYPOGRAPHY.caption },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  primaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { ...TYPOGRAPHY.bodySemiBold },
  secondaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: { ...TYPOGRAPHY.bodySemiBold },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: SPACING.md,
  },
  modalCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    padding: SPACING.md,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { ...TYPOGRAPHY.title, flex: 1 },
  bastBody: { padding: SPACING.md, gap: 8 },
  bastRow: { ...TYPOGRAPHY.body },
  bastNotes: { ...TYPOGRAPHY.caption, marginTop: 4 },
});
