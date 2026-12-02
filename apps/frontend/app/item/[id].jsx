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
  Linking,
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
  Maximize2,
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
import { FullImagePreview } from '../../components/FullImagePreview';

function formatDate(iso) {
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
}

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
  const [previewVisible, setPreviewVisible] = useState(false);

  const loadItem = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getItemByIdCached(id);
      setItem(res?.data || null);
      setCacheSavedAt(res?.isFromCache ? res.savedAt : null);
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

  const isOwner = Boolean(
    user?.id && (item?.userId === user.id || item?.reporter?.id === user.id)
  );
  const photoUrl = resolveMediaUrl(item?.imageUrl);
  const typeMeta = getMonoTypeMeta(item?.type);
  const statusMeta = getMonoStatusMeta(item?.status);

  const reporterName = item?.reporter?.fullName || item?.reporter?.name || item?.reporterName || 'Civitas Kampus';
  const reporterRole = item?.reporter?.userType || item?.reporterUserType;
  const reporterUnit = item?.reporter?.facultyOrUnit || item?.reporter?.unit || item?.reporterUnit;
  const postObj = item?.securityPost || null;
  const postName = postObj?.postName || item?.securityPostName;

  const contactDigits = String(item?.contactInfo || '').replace(/\D/g, '');
  const hasPhoneContact = contactDigits.length >= 8;

  const handleOpenChat = async () => {
    if (!isAuthenticated || !token) {
      router.push('/(auth)/login');
      return;
    }
    setBusyAction(true);
    try {
      const res = await api.findOrCreateRoom(item.id, token);
      const roomId = res?.id || res?.roomId || res?.data?.id || res?.data?.roomId;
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
    const claimId = item?.claimValidation?.id || item?.claimId;
    if (!claimId || !token) {
      showToast('Ringkasan BAST belum tersedia untuk laporan ini.', 'info');
      return;
    }
    setBastModal(true);
    setBastLoading(true);
    try {
      const res = await api.getClaimById(claimId, token);
      setBastData(res?.data || res || null);
    } catch (err) {
      showToast(err?.message || 'Gagal memuat ringkasan BAST.', 'error');
      setBastModal(false);
    } finally {
      setBastLoading(false);
    }
  };

  const openWhatsApp = () => {
    const url = `https://wa.me/${contactDigits}`;
    Linking.openURL(url).catch(() => showToast('Tidak dapat membuka WhatsApp.', 'error'));
  };

  const openDialer = () => {
    Linking.openURL(`tel:${contactDigits}`).catch(() => showToast('Tidak dapat membuka panggilan.', 'error'));
  };
  // Kembali ke layar sebelumnya; fallback ke katalog bila riwayat navigasi kosong.
  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  // Aturan pengguna: barang TANPA foto -> header menampilkan NAMA barang, bukan kode #id.
  const headerSub = photoUrl && item?.id ? `#${String(item.id).slice(0, 8).toUpperCase()}` : item?.title || '';

  return (
    <View style={[styles.root, { backgroundColor: colors.outerFrame }]}>
      <SafeAreaView edges={['top']} style={styles.topSafe}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityLabel="Kembali"
          >
            <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.title, { color: '#FFFFFF' }]} numberOfLines={1}>
              Detail Laporan
            </Text>
            {headerSub ? (
              <Text
                style={[
                  photoUrl ? TYPOGRAPHY.mono : TYPOGRAPHY.caption,
                  { color: '#A3A3A3', marginTop: 2 },
                ]}
                numberOfLines={1}
              >
                {headerSub}
              </Text>
            ) : null}
          </View>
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
        ) : error || !item ? (
          <View style={styles.center}>
            <Text style={[TYPOGRAPHY.body, { color: colors.textMuted, textAlign: 'center' }]}>
              {error || 'Laporan tidak ditemukan.'}
            </Text>
            <TouchableOpacity
              onPress={loadItem}
              style={[styles.primaryBtn, { backgroundColor: colors.primaryBg }]}
            >
              <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Muat Ulang</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {cacheSavedAt ? <OfflineCacheBanner savedAt={cacheSavedAt} /> : null}

            <View
              style={[styles.mediaBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}
            >
              {photoUrl ? (
                <Pressable onPress={() => setPreviewVisible(true)} style={styles.mediaPress}>
                  <Image source={{ uri: photoUrl }} style={styles.mediaImg} resizeMode="cover" />
                  <View style={styles.zoomPill} pointerEvents="none">
                    <Maximize2 size={13} color="#FFFFFF" strokeWidth={2} />
                    <Text style={[TYPOGRAPHY.micro, { color: '#FFFFFF' }]}>Lihat</Text>
                  </View>
                </Pressable>
              ) : (
                <View style={styles.mediaPlaceholder}>
                  <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary, textAlign: 'center' }]} numberOfLines={3}>
                    {item.title}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, textAlign: 'center' }]}>
                    Tidak ada lampiran foto
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: typeMeta.bg, borderColor: typeMeta.border }]}>
                <Text style={[TYPOGRAPHY.micro, { color: typeMeta.text }]}>{typeMeta.label}</Text>
              </View>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: statusMeta.bg,
                    borderColor: statusMeta.border,
                    borderStyle: statusMeta.borderStyle,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.micro,
                    { color: statusMeta.text, textDecorationLine: statusMeta.strike ? 'line-through' : 'none' },
                  ]}
                >
                  {statusMeta.label}
                </Text>
              </View>
              {item.category ? (
                <View style={[styles.badge, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}>
                  <Text style={[TYPOGRAPHY.micro, { color: colors.textSecondary }]}>{item.category}</Text>
                </View>
              ) : null}
            </View>

            <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary, fontSize: 18 }]}>{item.title}</Text>
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, lineHeight: 22 }]}>
              {item.description || 'Tidak ada deskripsi tambahan.'}
            </Text>

            <View style={[styles.infoCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}>
              <InfoRow icon={MapPin} label="LOKASI KEJADIAN" value={item.location || '-'} colors={colors} />
              <InfoRow icon={Calendar} label="DILAPORKAN" value={formatDate(item.createdAt)} colors={colors} tabular />
              <InfoRow
                icon={User}
                label="PELAPOR"
                value={[reporterName, reporterRole, reporterUnit].filter(Boolean).join(' • ')}
                colors={colors}
              />
              <InfoRow
                icon={Phone}
                label="KONTAK PELAPOR"
                value={item.contactInfo || 'Hubungi via obrolan'}
                colors={colors}
                tabular
              />
              {hasPhoneContact ? (
                <View style={styles.contactRow}>
                  <TouchableOpacity
                    onPress={openWhatsApp}
                    activeOpacity={0.85}
                    style={[styles.contactBtn, { backgroundColor: colors.primaryBg }]}
                  >
                    <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>WhatsApp</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={openDialer}
                    activeOpacity={0.85}
                    style={[styles.contactBtn, { borderWidth: 1, borderColor: colors.borderFocus, backgroundColor: colors.canvas }]}
                  >
                    <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>Telepon</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {postName ? (
              <View style={[styles.custodyCard, { borderColor: colors.borderInteractive, backgroundColor: colors.canvas }]}>
                <View style={styles.custodyHeader}>
                  <Shield size={16} color={colors.textPrimary} strokeWidth={2} />
                  <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>
                    Status Penitipan Pos Satpam
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>{postName}</Text>
                {postObj?.locationDescription ? (
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {postObj.locationDescription}
                  </Text>
                ) : null}
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  {item.storageLockerNumber ? `Loker: ${item.storageLockerNumber}` : 'Loker belum ditetapkan'}
                  {item.securityReceivedBy ? ` • Petugas: ${item.securityReceivedBy}` : ''}
                </Text>
                {item.securityReceivedAt ? (
                  <Text style={[TYPOGRAPHY.bodyTabular, { color: colors.textMuted, fontSize: 12 }]}>
                    Diterima: {formatDate(item.securityReceivedAt)}
                  </Text>
                ) : null}
                {postObj?.phoneExtension ? (
                  <Text style={[TYPOGRAPHY.mono, { color: colors.textPrimary }]}>EXT {postObj.phoneExtension}</Text>
                ) : null}
              </View>
            ) : null}

            {isOwner && item.status === 'resolved' && (item.claimValidation?.id || item.claimId) ? (
              <TouchableOpacity
                onPress={handleOpenBast}
                style={[styles.secondaryBtn, { borderColor: colors.borderFocus, backgroundColor: colors.surfaceSubtle }]}
              >
                <FileCheck2 size={18} color={colors.textPrimary} strokeWidth={2} />
                <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>
                  Lihat Ringkasan BAST Klaim
                </Text>
              </TouchableOpacity>
            ) : null}

            {isOwner && item.status === 'active' ? (
              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={() => router.push(`/item/edit/${item.id}`)}
                  style={[styles.secondaryBtn, { flex: 1, borderColor: colors.borderFocus }]}
                >
                  <Pencil size={16} color={colors.textPrimary} strokeWidth={2} />
                  <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleCancelReport}
                  disabled={busyAction}
                  style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.primaryBg }]}
                >
                  {busyAction ? (
                    <ActivityIndicator size="small" color={colors.primaryText} />
                  ) : (
                    <>
                      <Ban size={16} color={colors.primaryText} strokeWidth={2} />
                      <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.primaryText }]}>Batalkan</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : !isOwner && item.status !== 'resolved' && item.status !== 'cancelled' ? (
              <TouchableOpacity
                onPress={handleOpenChat}
                disabled={busyAction}
                style={[styles.primaryBtn, { backgroundColor: colors.primaryBg }]}
              >
                {busyAction ? (
                  <ActivityIndicator size="small" color={colors.primaryText} />
                ) : (
                  <>
                    <MessageSquare size={18} color={colors.primaryText} strokeWidth={2} />
                    <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.primaryText }]}>
                      {isAuthenticated ? 'Hubungi / Buka Obrolan' : 'Masuk untuk Hubungi Pelapor'}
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
          <View style={[styles.modalCard, { backgroundColor: colors.canvas, borderColor: colors.borderHairline }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.borderHairline }]}>
              <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary, flex: 1 }]}>
                Berita Acara Serah Terima (BAST)
              </Text>
              <TouchableOpacity onPress={() => setBastModal(false)} hitSlop={10}>
                <X size={20} color={colors.textPrimary} strokeWidth={2} />
              </TouchableOpacity>
            </View>
            {bastLoading ? (
              <View style={{ padding: 24, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.textPrimary} />
              </View>
            ) : (
              <View style={styles.bastBody}>
                <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                  Penerima / Pengklaim: {bastData?.claimerName || bastData?.claimer?.fullName || '-'}
                </Text>
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                  Identitas (NIM/NIP): {bastData?.claimerIdentity || bastData?.claimerNim || '-'}
                </Text>
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                  Kontak: {bastData?.claimerContact || bastData?.claimer?.phoneNumber || '-'}
                </Text>
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                  Tanggal Selesai: {formatDate(bastData?.validatedAt || bastData?.createdAt)}
                </Text>
                {bastData?.notes ? (
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                    Catatan: {bastData.notes}
                  </Text>
                ) : null}
              </View>
            )}
          </View>
        </View>
      </Modal>
      <FullImagePreview
        visible={previewVisible}
        uri={photoUrl}
        title={item?.title}
        onClose={() => setPreviewVisible(false)}
      />
    </View>
  );
}

function InfoRow({ icon: Icon, label, value, colors, tabular = false }) {
  return (
    <View style={styles.infoRow}>
      <Icon size={15} color={colors.textMuted} strokeWidth={2} />
      <View style={{ flex: 1 }}>
        <Text style={[TYPOGRAPHY.micro, { color: colors.textMuted }]}>{label}</Text>
        <Text
          style={[
            tabular ? TYPOGRAPHY.bodyTabular : TYPOGRAPHY.bodySemiBold,
            { color: colors.textPrimary, marginTop: 1 },
          ]}
        >
          {value}
        </Text>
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
  sheet: {
    flex: 1,
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    overflow: 'hidden',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.lg, gap: 12 },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 14 },
  mediaBox: {
    height: 220,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mediaImg: { width: '100%', height: '100%' },
  mediaPress: { width: '100%', height: '100%' },
  zoomPill: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(5, 5, 5, 0.72)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  mediaPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: 6,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  infoCard: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 12,
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  contactRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  contactBtn: {
    minHeight: 40,
    borderRadius: RADII.full,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  custodyCard: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 4,
  },
  custodyHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,5,5,0.55)',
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
  bastBody: { padding: SPACING.md, gap: 8 },
});