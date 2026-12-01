import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Search,
  SlidersHorizontal,
  X,
  AlertCircle,
  PackageOpen,
  Shield,
  PlusCircle,
} from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../../constants/theme';
import { CATEGORIES, CAMPUS_LOCATIONS, getStatusFiltersForType } from '../../constants/lostNFound';
import { api } from '../../services/api';
import { ItemCard } from '../../components/ItemCard';
import { DarkSheetShell } from '../../components/DarkSheetShell';
import { OfflineCacheBanner } from '../../components/OfflineCacheBanner';
import { SecurityPostsModal } from '../../components/SecurityPostsModal';

const TYPE_CHIPS = [
  { key: 'all', label: 'Semua' },
  { key: 'found', label: 'Temuan' },
  { key: 'lost', label: 'Kehilangan' },
];

const PAGE_LIMIT = 12;

function SkeletonCard({ colors }) {
  return (
    <View
      style={[
        styles.skeletonCard,
        { backgroundColor: colors.surfaceMuted, borderColor: colors.borderHairline },
      ]}
    >
      <View style={styles.skeletonRow}>
        <View style={[styles.skeletonChip, { backgroundColor: colors.surfaceSubtle }]} />
        <View style={[styles.skeletonChip, { backgroundColor: colors.surfaceSubtle }]} />
      </View>
      <View style={styles.skeletonRow}>
        <View
          style={[
            styles.skeletonThumb,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline },
          ]}
        />
        <View style={{ flex: 1, gap: 8 }}>
          <View style={[styles.skeletonLine, { width: '70%', backgroundColor: colors.surfaceSubtle }]} />
          <View style={[styles.skeletonLine, { width: '95%', backgroundColor: colors.surfaceSubtle }]} />
        </View>
      </View>
      <View style={[styles.skeletonLine, { width: '45%', backgroundColor: colors.surfaceSubtle }]} />
    </View>
  );
}

export default function CatalogScreen() {
  const { colors, typography } = useAppTheme();
  const router = useRouter();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);
  const [cacheSavedAt, setCacheSavedAt] = useState(null);

  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [locationFilter, setLocationFilter] = useState('Semua');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [filterVisible, setFilterVisible] = useState(false);
  const [postsVisible, setPostsVisible] = useState(false);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const allowed = getStatusFiltersForType(typeFilter).map((s) => s.value);
    if (statusFilter !== 'all' && !allowed.includes(statusFilter)) {
      setStatusFilter('all');
    }
  }, [typeFilter, statusFilter]);

  const fetchItems = useCallback(
    async ({ page = 1, append = false, isRefresh = false } = {}) => {
      const myReq = ++reqIdRef.current;
      if (append) setLoadingMore(true);
      else if (isRefresh) setRefreshing(true);
      else setLoading(true);

      if (!append) setErrorInfo(null);

      try {
        const params = {
          page,
          limit: PAGE_LIMIT,
          type: typeFilter === 'all' ? undefined : typeFilter,
          status: statusFilter === 'all' ? undefined : statusFilter,
          category: categoryFilter === 'Semua' ? undefined : categoryFilter,
          location: locationFilter === 'Semua' ? undefined : locationFilter,
          search: debouncedSearch || undefined,
        };

        // design.md §4 — halaman 1 memakai readWithCache (fallback cache HANYA
        // saat NetworkException); halaman lanjutan selalu langsung ke jaringan.
        const res =
          page === 1 && !append
            ? await api.getItemsCached(params)
            : { data: await api.getItems(params), isFromCache: false, savedAt: null };

        if (myReq !== reqIdRef.current) return;

        const payload = res?.data || {};
        const list = Array.isArray(payload.items) ? payload.items : Array.isArray(payload) ? payload : [];
        const meta = payload.meta || { page, limit: PAGE_LIMIT, total: list.length, totalPages: 1 };

        setItems((prev) => {
          if (!append) return list;
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...list.filter((x) => !seen.has(x.id))];
        });
        setPagination(meta);
        setCacheSavedAt(res?.isFromCache ? res.savedAt : null);
      } catch (err) {
        if (myReq !== reqIdRef.current) return;
        setErrorInfo({
          status: err?.status || 0,
          message: err?.message || 'Gagal memuat katalog barang.',
        });
      } finally {
        if (myReq === reqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [typeFilter, statusFilter, categoryFilter, locationFilter, debouncedSearch]
  );

  useFocusEffect(
    useCallback(() => {
      fetchItems({ page: 1 });
    }, [fetchItems])
  );

  const activeExtraCount =
    (categoryFilter !== 'Semua' ? 1 : 0) + (locationFilter !== 'Semua' ? 1 : 0);
  const hasActiveFilter =
    typeFilter !== 'all' || statusFilter !== 'all' || activeExtraCount > 0 || !!debouncedSearch;

  const resetAllFilters = () => {
    setTypeFilter('all');
    setStatusFilter('all');
    setCategoryFilter('Semua');
    setLocationFilter('Semua');
    setSearchInput('');
  };
  const renderHeaderControls = () => (
    <View style={styles.controlsWrap}>
      {cacheSavedAt ? <OfflineCacheBanner savedAt={cacheSavedAt} /> : null}

      <View style={styles.searchRow}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline },
          ]}
        >
          <Search size={16} color={colors.textMuted} strokeWidth={2} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Cari barang, lokasi, pelapor..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.textPrimary }]}
            returnKeyType="search"
          />
          {searchInput.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearchInput('')}
              hitSlop={10}
              accessibilityLabel="Bersihkan pencarian"
            >
              <X size={16} color={colors.textMuted} strokeWidth={2} />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          onPress={() => setFilterVisible(true)}
          activeOpacity={0.78}
          accessibilityLabel="Filter lanjutan"
          style={[
            styles.filterBtn,
            {
              backgroundColor: activeExtraCount > 0 ? colors.primaryBg : colors.canvas,
              borderColor: activeExtraCount > 0 ? colors.primaryBg : colors.borderInteractive,
            },
          ]}
        >
          <SlidersHorizontal
            size={16}
            color={activeExtraCount > 0 ? colors.primaryText : colors.textPrimary}
            strokeWidth={2}
          />
          {activeExtraCount > 0 ? (
            <Text style={[styles.filterCountText, { color: colors.primaryText }]}>
              {activeExtraCount}
            </Text>
          ) : null}
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {TYPE_CHIPS.map((chip) => {
          const active = typeFilter === chip.key;
          return (
            <TouchableOpacity
              key={chip.key}
              onPress={() => setTypeFilter(chip.key)}
              activeOpacity={0.8}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primaryBg : colors.surfaceSubtle,
                  borderColor: active ? colors.primaryBg : colors.borderHairline,
                },
              ]}
            >
              <Text
                style={[styles.chipText, { color: active ? colors.primaryText : colors.textSecondary }]}
              >
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {getStatusFiltersForType(typeFilter).map((chip) => {
          const active = statusFilter === chip.value;
          return (
            <TouchableOpacity
              key={chip.value}
              onPress={() => setStatusFilter(chip.value)}
              activeOpacity={0.8}
              style={[
                styles.chipSmall,
                {
                  backgroundColor: active ? colors.canvas : colors.surfaceSubtle,
                  borderColor: active ? colors.borderFocus : colors.borderHairline,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipSmallText,
                  { color: active ? colors.textPrimary : colors.textSecondary },
                ]}
              >
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.summaryRow}>
        <Text style={[styles.summaryText, { color: colors.textMuted }]}>
          {pagination.total} laporan tercatat
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          {hasActiveFilter ? (
            <TouchableOpacity onPress={resetAllFilters} activeOpacity={0.7} hitSlop={6}>
              <Text style={[styles.resetText, { color: colors.textPrimary }]}>Reset Filter</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            onPress={() => fetchItems({ page: 1, isRefresh: true })}
            activeOpacity={0.7}
            hitSlop={6}
            disabled={refreshing}
          >
            <Text style={[styles.resetText, { color: colors.textPrimary }]}>Muat Ulang</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderSkeletons = () => (
    <View>
      {[0, 1, 2].map((n) => (
        <SkeletonCard key={n} colors={colors} />
      ))}
    </View>
  );

  // design.md §2.2 — panel gagal: border kiri tebal #0A0A0A, kode [HTTP XXX] mono.
  const renderFailure = () => (
    <View
      style={[
        styles.statePanel,
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.borderFocus,
          borderLeftWidth: 4,
        },
      ]}
    >
      <AlertCircle size={22} color={colors.textPrimary} strokeWidth={1.8} />
      <Text style={[typography.mono, { color: colors.textSecondary }]}>
        {errorInfo?.status ? `[HTTP ${errorInfo.status}]` : '[NETWORK]'}
      </Text>
      <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary, textAlign: 'center' }]}>
        Tidak dapat memuat data
      </Text>
      <Text
        style={[
          TYPOGRAPHY.caption,
          { color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
        ]}
      >
        {errorInfo?.message || 'Terjadi gangguan jaringan atau server.'}
      </Text>
      <TouchableOpacity
        onPress={() => fetchItems({ page: 1 })}
        activeOpacity={0.85}
        style={[styles.primaryBtn, { backgroundColor: colors.primaryBg }]}
      >
        <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Coba Lagi</Text>
      </TouchableOpacity>
    </View>
  );

  const renderEmpty = () => (
    <View
      style={[styles.statePanel, { backgroundColor: colors.surfaceMuted, borderColor: colors.borderHairline }]}
    >
      <PackageOpen size={28} color={colors.textMuted} strokeWidth={1.8} />
      <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary, textAlign: 'center' }]}>
        Belum ada laporan sesuai
      </Text>
      <Text
        style={[
          TYPOGRAPHY.caption,
          { color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
        ]}
      >
        Ubah kata kunci pencarian atau filter untuk menemukan laporan lainnya.
      </Text>
      {hasActiveFilter ? (
        <TouchableOpacity
          onPress={resetAllFilters}
          activeOpacity={0.85}
          style={[styles.ghostBtn, { borderColor: colors.borderInteractive }]}
        >
          <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>Reset Filter</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity
        onPress={() => router.push('/(tabs)/add-item')}
        activeOpacity={0.85}
        style={[styles.primaryBtn, { backgroundColor: colors.primaryBg }]}
      >
        <PlusCircle size={16} color={colors.primaryText} strokeWidth={2} />
        <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Buat Laporan</Text>
      </TouchableOpacity>
    </View>
  );

  const renderListEmpty = () => {
    if (loading) return renderSkeletons();
    if (errorInfo) return renderFailure();
    return renderEmpty();
  };
  return (
    <DarkSheetShell
      title="Katalog Barang"
      subtitle="Pusat Barang Hilang & Temuan Kampus"
      rightExtra={
        <TouchableOpacity
          onPress={() => setPostsVisible(true)}
          activeOpacity={0.78}
          style={styles.headerIconBtn}
          accessibilityLabel="Direktori Pos Satpam"
        >
          <Shield size={16} color="#FFFFFF" strokeWidth={2} />
        </TouchableOpacity>
      }
    >
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <ItemCard item={item} onPress={() => router.push(`/item/${item.id}`)} />
        )}
        ListHeaderComponent={renderHeaderControls()}
        ListEmptyComponent={renderListEmpty()}
        ListFooterComponent={
          pagination.page < pagination.totalPages && items.length > 0 ? (
            <TouchableOpacity
              onPress={() => fetchItems({ page: pagination.page + 1, append: true })}
              disabled={loadingMore}
              activeOpacity={0.8}
              style={[
                styles.loadMoreBtn,
                { borderColor: colors.borderInteractive, backgroundColor: colors.surfaceSubtle },
              ]}
            >
              {loadingMore ? (
                <ActivityIndicator size="small" color={colors.textPrimary} />
              ) : (
                <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>
                  Muat Lebih Banyak ({items.length}/{pagination.total})
                </Text>
              )}
            </TouchableOpacity>
          ) : null
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews
        initialNumToRender={8}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchItems({ page: 1, isRefresh: true })}
            tintColor={colors.textPrimary}
          />
        }
      />

      <Modal
        visible={filterVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setFilterVisible(false)} />
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.canvas, borderColor: colors.borderHairline },
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: colors.borderHairline }]}>
              <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary }]}>Filter Lanjutan</Text>
              <TouchableOpacity onPress={() => setFilterVisible(false)} hitSlop={10}>
                <X size={20} color={colors.textPrimary} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <Text style={[TYPOGRAPHY.captionBold, { color: colors.textSecondary }]}>Kategori Barang</Text>
              <View style={styles.wrapRow}>
                {CATEGORIES.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setCategoryFilter(cat)}
                      activeOpacity={0.8}
                      style={[
                        styles.chipSmall,
                        {
                          backgroundColor: active ? colors.primaryBg : colors.surfaceSubtle,
                          borderColor: active ? colors.primaryBg : colors.borderHairline,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipSmallText,
                          { color: active ? colors.primaryText : colors.textPrimary },
                        ]}
                      >
                        {cat === 'Semua' ? 'Semua Kategori' : cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[TYPOGRAPHY.captionBold, { color: colors.textSecondary, marginTop: 14 }]}>
                Lokasi Kampus
              </Text>
              <View style={styles.wrapRow}>
                {['Semua', ...CAMPUS_LOCATIONS].map((loc) => {
                  const active = locationFilter === loc;
                  return (
                    <TouchableOpacity
                      key={loc}
                      onPress={() => setLocationFilter(loc)}
                      activeOpacity={0.8}
                      style={[
                        styles.chipSmall,
                        {
                          backgroundColor: active ? colors.primaryBg : colors.surfaceSubtle,
                          borderColor: active ? colors.primaryBg : colors.borderHairline,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipSmallText,
                          { color: active ? colors.primaryText : colors.textPrimary },
                        ]}
                      >
                        {loc === 'Semua' ? 'Semua Lokasi' : loc}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: colors.borderHairline }]}>
              <TouchableOpacity
                onPress={() => {
                  setCategoryFilter('Semua');
                  setLocationFilter('Semua');
                }}
                style={[styles.ghostBtn, { flex: 1, borderColor: colors.borderInteractive }]}
              >
                <Text style={[TYPOGRAPHY.captionBold, { color: colors.textPrimary }]}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setFilterVisible(false)}
                style={[styles.primaryBtn, { flex: 1.5, backgroundColor: colors.primaryBg }]}
              >
                <Text style={[TYPOGRAPHY.captionBold, { color: colors.primaryText }]}>Terapkan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <SecurityPostsModal visible={postsVisible} onClose={() => setPostsVisible(false)} />
    </DarkSheetShell>
  );
}

const styles = StyleSheet.create({
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.full,
    backgroundColor: '#171717',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: 110,
  },
  controlsWrap: { gap: 10, marginBottom: 12 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, ...TYPOGRAPHY.body, paddingVertical: 8 },
  filterBtn: {
    minWidth: MIN_TOUCH_SIZE,
    height: MIN_TOUCH_SIZE,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 4,
  },
  filterCountText: { ...TYPOGRAPHY.captionBold },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADII.full, borderWidth: 1 },
  chipText: { ...TYPOGRAPHY.captionBold },
  chipSmall: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  chipSmallText: { ...TYPOGRAPHY.micro },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryText: { ...TYPOGRAPHY.caption },
  resetText: { ...TYPOGRAPHY.captionBold, textDecorationLine: 'underline' },
  skeletonCard: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 14,
    marginBottom: 10,
    gap: 12,
  },
  skeletonRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  skeletonChip: { width: 70, height: 20, borderRadius: RADII.full },
  skeletonThumb: { width: 64, height: 64, borderRadius: 8, borderWidth: 1 },
  skeletonLine: { height: 12, borderRadius: 6 },
  statePanel: {
    marginTop: 16,
    padding: 24,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  primaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  ghostBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  loadMoreBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,5,5,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '78%',
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderWidth: 1,
  },
  modalHeader: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalBody: { padding: SPACING.md },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  modalFooter: {
    padding: SPACING.md,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
  },
});