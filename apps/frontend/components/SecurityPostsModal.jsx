import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Phone, ShieldCheck, X } from 'lucide-react-native';
import { api } from '../services/api';
import { OfflineCacheBanner } from './OfflineCacheBanner';
import { useAppTheme } from '../constants/theme';

export function SecurityPostsModal({ visible, onClose }) {
  const { colors, typography, radii, minTouch } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cacheInfo, setCacheInfo] = useState(null);

  const loadPosts = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.getSecurityPostsCached();
      setPosts(res.data || []);
      setCacheInfo(res.isFromCache ? res.savedAt : null);
    } catch (err) {
      setError(err?.message || 'Gagal memuat daftar Pos Satpam.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible && posts.length === 0) loadPosts();
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.canvas,
              borderColor: colors.borderHairline,
              paddingBottom: Math.max(insets.bottom + 16, 24),
            },
          ]}
        >
          <View style={styles.handleRow}>
            <View style={[styles.handle, { backgroundColor: colors.borderInteractive }]} />
          </View>

          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={[typography.title, { color: colors.textPrimary }]}>
                Pos Satpam Resmi Kampus
              </Text>
              <Text style={[typography.label, { color: colors.textSecondary, marginTop: 2 }]}>
                Titipkan barang temuan maks. 2×24 jam & bawa KTM/NIP saat klaim.
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup panduan Pos Satpam"
              style={[styles.closeBtn, { minWidth: minTouch, minHeight: minTouch, backgroundColor: colors.surfaceSubtle }]}
            >
              <X size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {cacheInfo ? <OfflineCacheBanner savedAt={cacheInfo} /> : null}

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={colors.primaryBg} size="large" />
            </View>
          ) : error ? (
            <View style={styles.centerBox}>
              <Text style={[typography.body, { color: colors.textPrimary, textAlign: 'center', marginBottom: 12 }]}>
                {error}
              </Text>
              <TouchableOpacity
                onPress={loadPosts}
                accessibilityRole="button"
                style={[styles.retryBtn, { minHeight: minTouch, backgroundColor: colors.primaryBg, borderRadius: radii.md }]}
              >
                <Text style={[typography.label, { color: colors.primaryText }]}>Coba Lagi</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {posts.map((sp) => (
                <View
                  key={sp.id}
                  style={[
                    styles.postCard,
                    { backgroundColor: colors.surfaceMuted, borderColor: colors.borderHairline, borderRadius: radii.md },
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: colors.primaryBg }]}>
                    <ShieldCheck size={18} color={colors.primaryText} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.title, { color: colors.textPrimary, fontSize: 15 }]}>
                      {sp.postName}
                    </Text>
                    <Text style={[typography.body, { color: colors.textSecondary, marginTop: 2 }]}>
                      {sp.locationDescription}
                    </Text>
                    {sp.phoneExtension ? (
                      <TouchableOpacity
                        onPress={() => Share.share({ message: `${sp.postName} - Ext ${sp.phoneExtension}` })}
                        accessibilityRole="button"
                        style={[
                          styles.extBadge,
                          { minHeight: 40, backgroundColor: colors.canvas, borderColor: colors.borderInteractive },
                        ]}
                      >
                        <Phone size={12} color={colors.textPrimary} style={{ marginRight: 6 }} />
                        <Text style={[typography.mono, { color: colors.textPrimary }]}>
                          EXT {sp.phoneExtension}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 10 },
  handleRow: { alignItems: 'center', marginBottom: 10 },
  handle: { width: 40, height: 4, borderRadius: 2 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  closeBtn: { borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  centerBox: { paddingVertical: 32, alignItems: 'center' },
  retryBtn: { paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center' },
  postCard: { flexDirection: 'row', alignItems: 'flex-start', padding: 14, borderWidth: 1, marginBottom: 10 },
  iconBox: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  extBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    marginTop: 8,
  },
});
