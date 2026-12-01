import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Archive, MapPin, ShieldCheck } from 'lucide-react-native';
import { BASE_ORIGIN } from '../services/api';
import { getMonoStatusMeta, getMonoTypeMeta, resolveMediaUrl } from '../constants/lostNFound';
import { useAppTheme } from '../constants/theme';

/**
 * design.md §5.2 — Anatomi Kartu Barang.
 * Aturan foto: bila barang TIDAK memiliki foto, kode #id TIDAK ditampilkan —
 * kartu cukup menampilkan nama barang (placeholder + judul).
 */
export const ItemCard = ({ item, onPress }) => {
  const { colors, typography } = useAppTheme();
  const typeMeta = getMonoTypeMeta(item.type);
  const statusMeta = getMonoStatusMeta(item.status);
  const imageUri = resolveMediaUrl(item.imageUrl || item.image_url, BASE_ORIGIN);
  const createdAt = item.createdAt || item.created_at;
  const postName = item.securityPostName || item.securityPost?.postName;
  const lockerNo = item.storageLockerNumber;
  const reporterName = item.reporterName || item.reporter?.fullName;

  let dateText = '';
  if (createdAt) {
    try {
      dateText = new Date(createdAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      dateText = '';
    }
  }

  const shortId = item.id ? `#${String(item.id).slice(0, 8)}` : '';

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={`${typeMeta.label}, ${item.title}, status ${statusMeta.label}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.canvas,
          borderColor: colors.borderHairline,
          borderRadius: 12,
          opacity: item.status === 'cancelled' ? 0.72 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.badges}>
          <View style={[styles.badge, { backgroundColor: typeMeta.bg, borderColor: typeMeta.border }]}>
            <Text style={[typography.label, { color: typeMeta.text, fontSize: 11 }]}>
              {typeMeta.label}
            </Text>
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
                typography.label,
                {
                  color: statusMeta.text,
                  fontSize: 11,
                  textDecorationLine: statusMeta.strike ? 'line-through' : 'none',
                },
              ]}
            >
              {statusMeta.label}
            </Text>
          </View>
        </View>

        {imageUri && shortId ? (
          <Text style={[typography.mono, { color: colors.textMuted }]}>{shortId}</Text>
        ) : null}
      </View>

      <View style={styles.middleRow}>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={[styles.thumb, { backgroundColor: colors.surfaceSubtle }]}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[
              styles.thumbPlaceholder,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline },
            ]}
          >
            <Text
              style={[
                typography.label,
                { color: colors.textPrimary, textAlign: 'center', fontSize: 11 },
              ]}
              numberOfLines={3}
            >
              {item.title}
            </Text>
          </View>
        )}

        <View style={{ flex: 1 }}>
          <Text style={[typography.title, { color: colors.textPrimary }]} numberOfLines={2}>
            {item.title}
          </Text>
          {item.description ? (
            <Text
              style={[typography.body, { color: colors.textSecondary, fontSize: 13, marginTop: 2 }]}
              numberOfLines={2}
            >
              {item.description}
            </Text>
          ) : null}
        </View>
      </View>

      {postName || lockerNo ? (
        <View
          style={[
            styles.custodyStrip,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline },
          ]}
        >
          <ShieldCheck size={13} color={colors.textPrimary} style={{ marginRight: 6 }} />
          <Text style={[typography.label, { color: colors.textPrimary, flex: 1 }]} numberOfLines={1}>
            {postName || 'Pos Satpam'}
          </Text>
          {lockerNo ? (
            <View style={styles.lockerWrap}>
              <Archive size={12} color={colors.textSecondary} style={{ marginRight: 4 }} />
              <Text style={[typography.mono, { color: colors.textPrimary }]}>{lockerNo}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.footerRow}>
        <View style={styles.locWrap}>
          <MapPin size={13} color={colors.textMuted} style={{ marginRight: 4 }} />
          <Text style={[typography.label, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>
            {item.location || 'Area Kampus'}
          </Text>
        </View>

        <Text style={[typography.bodyTabular, { color: colors.textMuted, fontSize: 12 }]}>
          {[reporterName, dateText].filter(Boolean).join(' • ')}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 14,
    marginVertical: 6,
    gap: 10,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  middleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 64, height: 64, borderRadius: 8 },
  thumbPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  custodyStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  lockerWrap: { flexDirection: 'row', alignItems: 'center', marginLeft: 8 },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locWrap: { flexDirection: 'row', alignItems: 'center', flex: 1 },
});