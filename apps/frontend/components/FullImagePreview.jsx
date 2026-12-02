import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TYPOGRAPHY } from '../constants/theme';

/**
 * Full image preview — Monochrome Operational Editorial (design.md §2):
 * • Layar penuh gelap #050505 dengan header tombol X + nama barang (Poppins).
 * • Cubit (pinch) untuk memperbesar/memperkecil & geser saat diperbesar (native zoom).
 * • Tutup via tombol X atau tombol back (Android) lewat Modal onRequestClose.
 */
export function FullImagePreview({ visible, uri, title = '', onClose }) {
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = Dimensions.get('window');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (visible) {
      setLoading(true);
      setFailed(false);
    }
  }, [visible, uri]);

  const imageHeight = Math.round(screenH * 0.78);

  return (
    <Modal visible={visible && !!uri} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Tutup pratinjau gambar"
            style={styles.closeBtn}
            hitSlop={6}
          >
            <X size={18} color="#FFFFFF" strokeWidth={2.2} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.title, { color: '#FFFFFF', flex: 1 }]} numberOfLines={1}>
            {title || 'Pratinjau Foto'}
          </Text>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          maximumZoomScale={5}
          minimumZoomScale={1}
          bouncesZoom
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
        >
          <Image
            source={{ uri }}
            style={{ width: screenW, height: imageHeight }}
            resizeMode="contain"
            onLoadEnd={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setFailed(true);
            }}
          />
        </ScrollView>

        {loading && !failed ? (
          <View style={styles.centerOverlay} pointerEvents="none">
            <ActivityIndicator size="large" color="#FFFFFF" />
          </View>
        ) : null}

        {failed ? (
          <View style={styles.centerOverlay} pointerEvents="none">
            <Text style={[TYPOGRAPHY.caption, { color: '#A3A3A3' }]}>Gagal memuat gambar.</Text>
          </View>
        ) : null}

        <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]} pointerEvents="none">
          <Text style={[TYPOGRAPHY.mono, { color: '#737373' }]}>
            CUBIT UNTUK PERBESAR • TUTUP VIA X / BACK
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#050505' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#171717',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  centerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { alignItems: 'center', paddingVertical: 8 },
});
