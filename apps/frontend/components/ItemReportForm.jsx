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
  Pressable,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Image as ImageIcon, X, Check, WifiOff, AlertCircle } from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../constants/theme';
import { REPORT_CATEGORIES, CAMPUS_LOCATIONS, resolveMediaUrl } from '../constants/lostNFound';
import { api } from '../services/api';
import { NetworkException, ValidationException } from '../services/errors';
import { useAuth } from '../services/authContext';
import { useNetworkSync } from '../services/networkSyncContext';
import { useToast } from '../services/toastContext';
import { FullImagePreview } from '../components/FullImagePreview';

const SPECIFIC_LOCATIONS = CAMPUS_LOCATIONS.filter((l) => l !== 'Lainnya (Isi Manual)');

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
  const [contactInfo, setContactInfo] = useState(
    initialData?.contactInfo || user?.phoneNumber || user?.phone || ''
  );

  const [localImage, setLocalImage] = useState(null);
  const [existingImageUrl, setExistingImageUrl] = useState(initialData?.imageUrl || null);
  const [imageRemoved, setImageRemoved] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [queuedNotice, setQueuedNotice] = useState(null);
  const [previewVisible, setPreviewVisible] = useState(false);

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
    if (!title.trim() || title.trim().length < 3) errs.title = ['Judul barang minimal 3 karakter.'];
    if (!String(location).trim() || String(location).trim().length < 3) {
      errs.location = ['Lokasi minimal 3 karakter.'];
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Kontrak design.md §6.2 — POST /api/items:
  // { title, description?, category?, type, location, imageUrl?, contactInfo? }
  const buildPayload = (uploadedUrl) => {
    const payload = {
      type,
      title: title.trim(),
      location: String(location).trim(),
    };
    if (category) payload.category = category;
    const desc = description.trim();
    if (desc) payload.description = desc;
    const contact = contactInfo.trim();
    if (contact) payload.contactInfo = contact;
    if (uploadedUrl) payload.imageUrl = uploadedUrl;
    return payload;
  };

  const saveToQueue = async (finalImageUrl) => {
    const payload = buildPayload(finalImageUrl);
    const queued = await enqueueWrite({
      method: isEdit ? 'PATCH' : 'POST',
      path: isEdit ? `/items/${itemId}` : '/items',
      payload,
      summary: payload.title,
    });
    setQueuedNotice(queued?.client_ref || null);
    return queued;
  };

  // Kosongkan form setelah laporan baru berhasil dibuat —
  // saat user kembali ke tab Lapor, form sudah bersih (anti submit ganda).
  const resetForm = () => {
    if (isEdit) return;
    setType('found');
    setTitle('');
    setCategory(REPORT_CATEGORIES[0]);
    setDescription('');
    setLocation(SPECIFIC_LOCATIONS[0]);
    setContactInfo(user?.phoneNumber || user?.phone || '');
    setLocalImage(null);
    setExistingImageUrl(null);
    setImageRemoved(false);
    setQueuedNotice(null);
    setFieldErrors({});
  };

  const executeSubmit = async (skipPhoto = false) => {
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

      if (localImage && !skipPhoto) {
        if (!isOnline) {
          setSubmitting(false);
          Alert.alert(
            'Koneksi Offline',
            'Upload foto memerlukan koneksi internet. Simpan teks laporan ke antrean offline tanpa foto?',
            [
              { text: 'Batal', style: 'cancel' },
              {
                text: 'Simpan Tanpa Foto',
                onPress: () => {
                  executeSubmit(true);
                  showToast('Laporan teks masuk ke antrean sinkronisasi.', 'info');
                },
              },
            ]
          );
          return;
        }
        try {
          finalImageUrl = await api.uploadItemImage(localImage, token);
        } catch (uploadErr) {
          if (uploadErr instanceof NetworkException) {
            setSubmitting(false);
            Alert.alert(
              'Koneksi Terputus',
              'Upload foto gagal karena jaringan. Simpan teks laporan ke antrean offline tanpa foto?',
              [
                { text: 'Batal', style: 'cancel' },
                {
                  text: 'Simpan Tanpa Foto',
                  onPress: () => {
                    executeSubmit(true);
                    showToast('Laporan teks masuk ke antrean sinkronisasi.', 'info');
                  },
                },
              ]
            );
            return;
          }
          throw uploadErr;
        }
      }

      const payload = buildPayload(finalImageUrl);

      // Offline -> antrean tulis (design.md §4).
      if (!isOnline) {
        await saveToQueue(finalImageUrl);
        showToast('Disimpan ke antrean offline.', 'info');
        return;
      }

      const res = isEdit
        ? await api.updateItem(itemId, payload, token)
        : await api.createItem(payload, token);

      showToast(isEdit ? 'Laporan berhasil diperbarui.' : 'Laporan berhasil dipublikasikan.', 'success');
      if (!isEdit) resetForm();
      if (onSuccess) onSuccess(res?.data || res || null);
    } catch (err) {
      if (err instanceof ValidationException) {
        setFieldErrors(err.fieldErrors || {});
        showToast(err.message, 'error');
      } else if (err instanceof NetworkException) {
        await saveToQueue(imageRemoved ? null : existingImageUrl);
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
        <View
          style={[
            styles.offlineBanner,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.borderFocus,
              borderLeftWidth: 4,
              borderLeftColor: colors.borderFocus,
            },
          ]}
        >
          <WifiOff size={15} color={colors.textPrimary} strokeWidth={2} />
          <Text style={[TYPOGRAPHY.caption, { color: colors.textPrimary, flex: 1 }]}>
            Mode offline aktif — laporan teks akan disimpan ke antrean dan disinkronkan otomatis saat online.
          </Text>
        </View>
      ) : null}

      {queuedNotice ? (
        <View style={[styles.queuedBox, { backgroundColor: colors.primaryBg }]}>
          <Check size={16} color={colors.primaryText} strokeWidth={2.5} />
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>
              Tersimpan di Antrean Offline
            </Text>
            <Text style={[TYPOGRAPHY.mono, { color: '#A3A3A3', marginTop: 2 }]}>
              REF #{String(queuedNotice).slice(0, 8).toUpperCase()}
            </Text>
          </View>
        </View>
      ) : null}

      <Text style={[styles.label, { color: colors.textPrimary }]}>Jenis Laporan</Text>
      <View style={[styles.segmentWrap, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}>
        {[
          { key: 'found', label: 'Barang Temuan (Found)' },
          { key: 'lost', label: 'Barang Hilang (Lost)' },
        ].map((opt) => {
          const active = type === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              disabled={isEdit}
              onPress={() => setType(opt.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: colors.primaryBg },
                isEdit && { opacity: active ? 1 : 0.45 },
              ]}
            >
              <Text style={[TYPOGRAPHY.captionBold, { color: active ? colors.primaryText : colors.textSecondary }]}>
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
          placeholder="Contoh: Kartu Mahasiswa / Tumbler Hitam"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            {
              backgroundColor: colors.canvas,
              borderColor: fieldErrors.title ? colors.borderFocus : colors.borderHairline,
              borderWidth: fieldErrors.title ? 1.5 : 1,
              color: colors.textPrimary,
            },
          ]}
        />
      </Field>

      <Text style={[styles.label, { color: colors.textPrimary }]}>Kategori Barang</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {REPORT_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <TouchableOpacity
              key={cat}
              onPress={() => setCategory(cat)}
              activeOpacity={0.8}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primaryBg : colors.surfaceSubtle,
                  borderColor: active ? colors.primaryBg : colors.borderHairline,
                },
              ]}
            >
              <Text style={[TYPOGRAPHY.captionBold, { color: active ? colors.primaryText : colors.textSecondary }]}>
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
            {
              backgroundColor: colors.canvas,
              borderColor: fieldErrors.description ? colors.borderFocus : colors.borderHairline,
              borderWidth: fieldErrors.description ? 1.5 : 1,
              color: colors.textPrimary,
            },
          ]}
        />
      </Field>

      <Text style={[styles.label, { color: colors.textPrimary }]}>Lokasi Kejadian di Kampus</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {SPECIFIC_LOCATIONS.map((loc) => {
          const active = location === loc;
          return (
            <TouchableOpacity
              key={loc}
              onPress={() => setLocation(loc)}
              activeOpacity={0.8}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primaryBg : colors.surfaceSubtle,
                  borderColor: active ? colors.primaryBg : colors.borderHairline,
                },
              ]}
            >
              <Text style={[TYPOGRAPHY.captionBold, { color: active ? colors.primaryText : colors.textSecondary }]}>
                {loc}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {fieldErrors.location ? <FieldErrorText error={fieldErrors.location} colors={colors} /> : null}

      <Field label="Kontak Aktif (WhatsApp / Telepon / Sosmed)" error={fieldErrors.contactInfo} colors={colors}>
        <TextInput
          value={contactInfo}
          onChangeText={setContactInfo}
          placeholder="0812xxxx / @instagram"
          placeholderTextColor={colors.textMuted}
          keyboardType="default"
          style={[
            styles.input,
            {
              backgroundColor: colors.canvas,
              borderColor: fieldErrors.contactInfo ? colors.borderFocus : colors.borderHairline,
              borderWidth: fieldErrors.contactInfo ? 1.5 : 1,
              color: colors.textPrimary,
            },
          ]}
        />
      </Field>
      <Text style={[styles.label, { color: colors.textPrimary }]}>Foto Barang (Maks. 5 MB, Opsional)</Text>
      {previewUri ? (
        <View style={[styles.previewCard, { borderColor: colors.borderHairline }]}>
          <Pressable onPress={() => setPreviewVisible(true)} style={styles.previewImg}>
            <Image source={{ uri: previewUri }} style={styles.previewImg} resizeMode="cover" />
          </Pressable>
          <TouchableOpacity
            onPress={() => {
              setLocalImage(null);
              setImageRemoved(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Hapus foto"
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
              activeOpacity={0.85}
              style={[styles.photoBtn, { borderColor: colors.borderInteractive, backgroundColor: colors.surfaceSubtle }]}
            >
              <Camera size={18} color={colors.textPrimary} strokeWidth={1.8} />
              <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>Ambil Kamera</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            onPress={() => pickImage(false)}
            activeOpacity={0.85}
            style={[styles.photoBtn, { borderColor: colors.borderInteractive, backgroundColor: colors.surfaceSubtle }]}
          >
            <ImageIcon size={18} color={colors.textPrimary} strokeWidth={1.8} />
            <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>Pilih Galeri</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity
        onPress={() => executeSubmit(false)}
        disabled={submitting}
        activeOpacity={0.82}
        accessibilityRole="button"
        style={[styles.submitBtn, { backgroundColor: colors.primaryBg, opacity: submitting ? 0.6 : 1 }]}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={colors.primaryText} />
        ) : (
          <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.primaryText }]}>
            {isEdit
              ? 'Simpan Perubahan'
              : isOnline
              ? 'Publikasikan Laporan'
              : 'Simpan ke Antrean Offline'}
          </Text>
        )}
      </TouchableOpacity>
      <FullImagePreview
        visible={previewVisible}
        uri={previewUri}
        title={title || 'Foto Barang'}
        onClose={() => setPreviewVisible(false)}
      />
    </ScrollView>
  );
}

function FieldErrorText({ error, colors }) {
  const text = Array.isArray(error) ? error[0] : error;
  if (!text) return null;
  return (
    <View style={[styles.errorRow, { borderLeftColor: colors.borderFocus }]}>
      <AlertCircle size={13} color={colors.textPrimary} strokeWidth={2} />
      <Text style={[TYPOGRAPHY.micro, { color: colors.textPrimary }]}>{text}</Text>
    </View>
  );
}

function Field({ label, error, colors, children }) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
      {children}
      {error ? <FieldErrorText error={error} colors={colors} /> : null}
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
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  queuedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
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
  fieldGroup: { gap: 6 },
  label: { ...TYPOGRAPHY.captionBold },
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
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  photoBtnRow: { flexDirection: 'row', gap: 10 },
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
  previewCard: {
    height: 180,
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImg: { width: '100%', height: '100%' },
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
});