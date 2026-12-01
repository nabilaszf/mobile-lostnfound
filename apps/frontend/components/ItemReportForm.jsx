import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  Alert,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  Camera,
  Image as ImageIcon,
  X,
  Check,
  WifiOff,
  AlertCircle,
  Shield,
} from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../constants/theme';
import {
  REPORT_CATEGORIES,
  CAMPUS_LOCATIONS,
  resolveMediaUrl,
} from '../constants/lostNFound';
import { api } from '../services/api';
import { NetworkException, ValidationException } from '../services/errors';
import { useAuth } from '../services/authContext';
import { useNetworkSync } from '../services/networkSyncContext';
import { useToast } from '../services/toastContext';

const SPECIFIC_LOCATIONS = CAMPUS_LOCATIONS.filter((l) => l !== 'Semua');

export function ItemReportForm({
  mode = 'create',
  itemId = null,
  initialData = null,
  onSuccess,
}) {
  const { colors } = useAppTheme();
  const { token, user } = useAuth();
  const { isOnline, enqueueWrite } = useNetworkSync();
  const { showToast } = useToast();

  const isEdit = mode === 'edit';

  const [type, setType] = useState(initialData?.type || 'found');
  const [title, setTitle] = useState(initialData?.title || '');
  const [category, setCategory] = useState(initialData?.category || REPORT_CATEGORIES[0]);
  const [description, setDescription] = useState(initialData?.description || '');
  const [location, setLocation] = useState(initialData?.location || SPECIFIC_LOCATIONS[0]);
  const [dateOccurred, setDateOccurred] = useState(
    initialData?.dateOccurred ? String(initialData.dateOccurred).slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const [contactInfo, setContactInfo] = useState(initialData?.contactInfo || user?.phone || '');
  const [securityPostId, setSecurityPostId] = useState(initialData?.securityPostId ? String(initialData.securityPostId) : '');
  const [storageLockerNumber, setStorageLockerNumber] = useState(initialData?.storageLockerNumber || '');
  const [securityReceivedBy, setSecurityReceivedBy] = useState(initialData?.securityReceivedBy || '');

  const [localImage, setLocalImage] = useState(null);
  const [existingImageUrl, setExistingImageUrl] = useState(initialData?.imageUrl || null);
  const [imageRemoved, setImageRemoved] = useState(false);

  const [posts, setPosts] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [queuedNotice, setQueuedNotice] = useState(null);

  useEffect(() => {
    api.getSecurityPostsCached()
      .then((res) => {
        if (Array.isArray(res?.data)) setPosts(res.data);
      })
      .catch(() => {});
  }, []);

  const pickImage = async (fromCamera = false) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (perm.status !== 'granted') {
        showToast('Izin akses kamera/galeri diperlukan.', 'error');
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.85,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.85,
          });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setLocalImage(result.assets[0].uri);
        setImageRemoved(false);
      }
    } catch {
      showToast('Gagal membuka kamera atau galeri.', 'error');
    }
  };

  const validateClient = () => {
    const errs = {};
    if (!title.trim() || title.trim().length < 3) errs.title = 'Judul barang minimal 3 karakter.';
    if (!description.trim() || description.trim().length < 10) errs.description = 'Deskripsi minimal 10 karakter.';
    if (!dateOccurred.trim()) errs.dateOccurred = 'Tanggal kejadian wajib diisi (YYYY-MM-DD).';
    if (!contactInfo.trim()) errs.contactInfo = 'Kontak aktif wajib diisi.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const buildPayload = (uploadedUrl) => {
    const payload = {
      type,
      title: title.trim(),
      category,
      description: description.trim(),
      location,
      dateOccurred: dateOccurred.trim(),
      contactInfo: contactInfo.trim(),
      imageUrl: uploadedUrl,
    };

    if (type === 'found') {
      payload.securityPostId = securityPostId ? Number(securityPostId) : null;
      payload.storageLockerNumber = storageLockerNumber.trim() || null;
      payload.securityReceivedBy = securityReceivedBy.trim() || null;
    } else {
      payload.securityPostId = null;
      payload.storageLockerNumber = null;
      payload.securityReceivedBy = null;
    }
    return payload;
  };

  const executeSubmit = async (allowOfflineWithoutPhoto = false) => {
    if (!validateClient()) return;
    if (!token) {
      showToast('Sesi masuk diperlukan untuk mengirim laporan.', 'error');
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setQueuedNotice(null);

    try {
      let finalImageUrl = imageRemoved ? null : existingImageUrl;

      if (localImage) {
        if (!isOnline && allowOfflineWithoutPhoto) {
          finalImageUrl = imageRemoved ? null : existingImageUrl;
        } else {
          try {
            finalImageUrl = await api.uploadItemImage(localImage, token);
          } catch (uploadErr) {
            if (uploadErr instanceof NetworkException && !allowOfflineWithoutPhoto) {
              setSubmitting(false);
              Alert.alert(
                'Koneksi Offline',
                'Upload foto memerlukan koneksi internet. Simpan teks laporan ke antrean offline tanpa foto?',
                [
                  { text: 'Batal', style: 'cancel' },
                  {
                    text: 'Simpan Tanpa Foto',
                    onPress: () => executeSubmit(true),
                  },
                ]
              );
              return;
            }
            throw uploadErr;
          }
        }
      }

      const payload = buildPayload(finalImageUrl);

      if (!isOnline) {
        const queued = await enqueueWrite({
          method: isEdit ? 'PATCH' : 'POST',
          endpoint: isEdit ? `/items/${itemId}` : '/items',
          payload,
          title: payload.title,
        });
        setQueuedNotice(queued.client_ref);
        showToast('Disimpan ke antrean offline.', 'info');
        return;
      }

      const res = isEdit
        ? await api.updateItem(itemId, payload, token)
        : await api.createItem(payload, token);

      showToast(isEdit ? 'Laporan berhasil diperbarui.' : 'Laporan berhasil dipublikasikan.', 'success');
      if (onSuccess) onSuccess(res?.data || null);
    } catch (err) {
      if (err instanceof ValidationException) {
        setFieldErrors(err.fieldErrors || {});
        showToast(err.message, 'error');
      } else if (err instanceof NetworkException) {
        const payload = buildPayload(imageRemoved ? null : existingImageUrl);
        const queued = await enqueueWrite({
          method: isEdit ? 'PATCH' : 'POST',
          endpoint: isEdit ? `/items/${itemId}` : '/items',
          payload,
          title: payload.title,
        });
        setQueuedNotice(queued.client_ref);
        showToast('Jaringan terputus. Laporan masuk ke antrean sinkronisasi.', 'info');
      } else {
        showToast(err?.message || 'Gagal menyimpan laporan.', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const previewUri = localImage || (!imageRemoved && existingImageUrl ? resolveMediaUrl(existingImageUrl) : null);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {!isOnline ? (
        <View style={[styles.offlineBanner, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderStrong }]}>
          <WifiOff size={15} color={colors.text} strokeWidth={2} />
          <Text style={[styles.offlineText, { color: colors.text }]}>
            Mode offline aktif — laporan teks akan disimpan ke antrean dan disinkronkan otomatis saat online.
          </Text>
        </View>
      ) : null}

      {queuedNotice ? (
        <View style={[styles.queuedBox, { backgroundColor: colors.surfaceDark }]}>
          <Check size={16} color={colors.textInverse} strokeWidth={2.5} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.queuedTitle, { color: colors.textInverse }]}>
              Tersimpan di Antrean Offline
            </Text>
            <Text style={styles.queuedRef}>REF #{queuedNotice.slice(0, 8).toUpperCase()}</Text>
          </View>
        </View>
      ) : null}

      <Text style={[styles.label, { color: colors.text }]}>Jenis Laporan</Text>
      <View style={[styles.segmentWrap, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
        {[
          { key: 'found', label: 'Barang Ditemukan' },
          { key: 'lost', label: 'Kehilangan Barang' },
        ].map((opt) => {
          const active = type === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              disabled={isEdit}
              onPress={() => setType(opt.key)}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: colors.surfaceDark },
                isEdit && { opacity: active ? 1 : 0.45 },
              ]}
            >
              <Text style={[styles.segmentText, { color: active ? colors.textInverse : colors.textSecondary }]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Field label="Judul / Nama Barang" error={fieldErrors.title} colors={colors}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Contoh: Kartu Mahasiswa ITB / Tumbler Hitam"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            { backgroundColor: colors.surfaceCard, borderColor: fieldErrors.title ? colors.text : colors.border, color: colors.text },
          ]}
        />
      </Field>

      <Text style={[styles.label, { color: colors.text }]}>Kategori Barang</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {REPORT_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <TouchableOpacity
              key={cat}
              onPress={() => setCategory(cat)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.surfaceDark : colors.surfaceSubtle,
                  borderColor: active ? colors.surfaceDark : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? colors.textInverse : colors.textSecondary }]}>
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Field label="Deskripsi & Ciri Khusus" error={fieldErrors.description} colors={colors}>
        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          placeholder="Warna, merek, stiker, kondisi fisik, atau isi barang..."
          placeholderTextColor={colors.textMuted}
          style={[
            styles.textArea,
            { backgroundColor: colors.surfaceCard, borderColor: fieldErrors.description ? colors.text : colors.border, color: colors.text },
          ]}
        />
      </Field>

      <Text style={[styles.label, { color: colors.text }]}>Lokasi Kejadian di Kampus</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {SPECIFIC_LOCATIONS.map((loc) => {
          const active = location === loc;
          return (
            <TouchableOpacity
              key={loc}
              onPress={() => setLocation(loc)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.surfaceDark : colors.surfaceSubtle,
                  borderColor: active ? colors.surfaceDark : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? colors.textInverse : colors.textSecondary }]}>
                {loc}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.rowTwo}>
        <View style={{ flex: 1 }}>
          <Field label="Tanggal (YYYY-MM-DD)" error={fieldErrors.dateOccurred} colors={colors}>
            <TextInput
              value={dateOccurred}
              onChangeText={setDateOccurred}
              placeholder="2026-12-01"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceCard, borderColor: colors.border, color: colors.text }]}
            />
          </Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Kontak Aktif" error={fieldErrors.contactInfo} colors={colors}>
            <TextInput
              value={contactInfo}
              onChangeText={setContactInfo}
              placeholder="0812xxxx / @ig"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceCard, borderColor: colors.border, color: colors.text }]}
            />
          </Field>
        </View>
      </View>

      {type === 'found' ? (
        <View style={[styles.custodySection, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
          <View style={styles.custodyHeader}>
            <Shield size={15} color={colors.text} strokeWidth={2} />
            <Text style={[styles.custodyTitle, { color: colors.text }]}>
              Penitipan Pos Satpam (Opsional)
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <TouchableOpacity
              onPress={() => setSecurityPostId('')}
              style={[
                styles.chip,
                {
                  backgroundColor: !securityPostId ? colors.surfaceDark : colors.surfaceCard,
                  borderColor: !securityPostId ? colors.surfaceDark : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: !securityPostId ? colors.textInverse : colors.textSecondary }]}>
                Belum Dititipkan
              </Text>
            </TouchableOpacity>
            {posts.map((p) => {
              const active = String(p.id) === String(securityPostId);
              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => setSecurityPostId(String(p.id))}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.surfaceDark : colors.surfaceCard,
                      borderColor: active ? colors.surfaceDark : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? colors.textInverse : colors.textSecondary }]}>
                    {p.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {securityPostId ? (
            <View style={styles.rowTwo}>
              <View style={{ flex: 1 }}>
                <Field label="Nomor Loker" error={fieldErrors.storageLockerNumber} colors={colors}>
                  <TextInput
                    value={storageLockerNumber}
                    onChangeText={setStorageLockerNumber}
                    placeholder="LKR-A02"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { backgroundColor: colors.surfaceCard, borderColor: colors.border, color: colors.text }]}
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Petugas Penerima" error={fieldErrors.securityReceivedBy} colors={colors}>
                  <TextInput
                    value={securityReceivedBy}
                    onChangeText={setSecurityReceivedBy}
                    placeholder="Nama petugas"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { backgroundColor: colors.surfaceCard, borderColor: colors.border, color: colors.text }]}
                  />
                </Field>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      <Text style={[styles.label, { color: colors.text }]}>Foto Barang (Maks. 5 MB, Opsional)</Text>
      {previewUri ? (
        <View style={[styles.previewCard, { borderColor: colors.border }]}>
          <Image source={{ uri: previewUri }} style={styles.previewImg} resizeMode="cover" />
          <TouchableOpacity
            onPress={() => {
              setLocalImage(null);
              setImageRemoved(true);
            }}
            style={styles.removeImgBtn}
          >
            <X size={16} color="#FFFFFF" strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.photoBtnRow}>
          {Platform.OS !== 'web' ? (
            <TouchableOpacity
              onPress={() => pickImage(true)}
              style={[styles.photoBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
            >
              <Camera size={18} color={colors.text} strokeWidth={1.8} />
              <Text style={[styles.photoBtnText, { color: colors.text }]}>Ambil Kamera</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            onPress={() => pickImage(false)}
            style={[styles.photoBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
          >
            <ImageIcon size={18} color={colors.text} strokeWidth={1.8} />
            <Text style={[styles.photoBtnText, { color: colors.text }]}>Pilih Galeri</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity
        onPress={() => executeSubmit(false)}
        disabled={submitting}
        activeOpacity={0.82}
        style={[styles.submitBtn, { backgroundColor: colors.surfaceDark, opacity: submitting ? 0.6 : 1 }]}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={colors.textInverse} />
        ) : (
          <Text style={[styles.submitBtnText, { color: colors.textInverse }]}>
            {isEdit
              ? 'Simpan Perubahan'
              : isOnline
              ? 'Publikasikan Laporan'
              : 'Simpan ke Antrean Offline'}
          </Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

function Field({ label, error, colors, children }) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      {children}
      {error ? (
        <View style={[styles.errorRow, { borderLeftColor: colors.text }]}>
          <AlertCircle size={13} color={colors.text} strokeWidth={2} />
          <Text style={[styles.errorText, { color: colors.text }]}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACING.md,
    paddingBottom: 110,
    gap: 12,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  offlineText: {
    ...TYPOGRAPHY.caption,
    flex: 1,
  },
  queuedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
  },
  queuedTitle: {
    ...TYPOGRAPHY.captionBold,
  },
  queuedRef: {
    ...TYPOGRAPHY.mono,
    color: '#A3A3A3',
    marginTop: 2,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: RADII.full,
    borderWidth: 1,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    ...TYPOGRAPHY.captionBold,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    ...TYPOGRAPHY.captionBold,
  },
  input: {
    minHeight: MIN_TOUCH_SIZE,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    ...TYPOGRAPHY.body,
  },
  textArea: {
    minHeight: 100,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 14,
    ...TYPOGRAPHY.body,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderLeftWidth: 2,
    paddingLeft: 8,
  },
  errorText: {
    ...TYPOGRAPHY.micro,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  chipText: {
    ...TYPOGRAPHY.captionBold,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  custodySection: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10,
  },
  custodyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  custodyTitle: {
    ...TYPOGRAPHY.captionBold,
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  photoBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  photoBtnText: {
    ...TYPOGRAPHY.captionBold,
  },
  previewCard: {
    height: 180,
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  removeImgBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: RADII.full,
    backgroundColor: '#0A0A0A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    minHeight: 52,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitBtnText: {
    ...TYPOGRAPHY.bodySemiBold,
  },
});
