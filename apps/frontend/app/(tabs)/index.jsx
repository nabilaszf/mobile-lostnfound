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
  RefreshCw,
  AlertCircle,
  PackageOpen,
  Shield,
} from 'lucide-react-native';
import { useAppTheme, SPACING, RADII, MIN_TOUCH_SIZE, TYPOGRAPHY } from '../../constants/theme';
import {
  CATEGORIES,
  CAMPUS_LOCATIONS,
  USER_TYPES,
  getStatusFiltersForType,
} from '../../constants/lostNFound';
import { api } from '../../services/api';
import { ItemCard } from '../../components/ItemCard';
import { DarkSheetShell } from '../../components/DarkSheetShell';
import { OfflineCacheBanner } from '../../components/OfflineCacheBanner';
import { SecurityPostsModal } from '../../components/SecurityPostsModal';

const TYPE_CHIPS = [
  { key: 'all', label: 'Semua' },
  { key: 'found', label: 'Ditemukan' },
  { key: 'lost', label: 'Kehilangan' },
];

export default function CatalogScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);
  const [cacheSavedAt, setCacheSavedAt] = useState(null);

  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [locationFilter, setLocationFilter] = useState('Semua');
  const [userTypeFilter, setUserTypeFilter] = useState('all');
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
    if (statusFilter && !allowed.includes(statusFilter)) {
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
          limit: 12,
          type: typeFilter === 'all' ? undefined : typeFilter,
          status: statusFilter === 'all' ? undefined : statusFilter,
          category: categoryFilter === 'Semua' ? undefined : categoryFilter,
          location: locationFilter === 'Semua' ? undefined : locationFilter,
          userType: userTypeFilter === 'all' ? undefined : userTypeFilter,
          search: debouncedSearch || undefined,
        };

        const res = page === 1 && !append
          ? await api.getItemsCached(params)
          : { ...(await api.getItems(params)), fromCache: false, savedAt: null };

        if (myReq !== reqIdRef.current) return;

        const list = Array.isArray(res?.data) ? res.data : [];
        setItems((prev) => {
          if (!append) return list;
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...list.filter((x) => !seen.has(x.id))];
        });
        setPagination(res?.pagination || { total: list.length, page, totalPages: 1 });
        setCacheSavedAt(res?.fromCache ? res.savedAt : null);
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
    [typeFilter, statusFilter, categoryFilter, locationFilter, userTypeFilter, debouncedSearch]
  );

  useFocusEffect(
    useCallback(() => {
      fetchItems({ page: 1 });
    }, [fetchItems])
  );

  const activeExtraCount =
    (categoryFilter !== 'Semua' ? 1 : 0) +
    (locationFilter !== 'Semua' ? 1 : 0) +
    (userTypeFilter !== 'all' ? 1 : 0);

  const resetAllFilters = () => {
    setTypeFilter('all');
    setStatusFilter('all');
    setCategoryFilter('Semua');
    setLocationFilter('Semua');
    setUserTypeFilter('all');
    setSearchInput('');
  };

  const renderHeaderControls = () => (
    <View style={styles.controlsWrap}>
      {cacheSavedAt ? <OfflineCacheBanner savedAt={cacheSavedAt} /> : null}

      <View style={styles.searchRow}>
        <View style={[styles.searchBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
          <Search size={16} color={colors.textMuted} strokeWidth={2} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Cari barang, lokasi, pelapor..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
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
          style={[
            styles.filterBtn,
            {
              backgroundColor: activeExtraCount > 0 ? colors.surfaceDark : colors.surfaceCard,
              borderColor: activeExtraCount > 0 ? colors.surfaceDark : colors.border,
            },
          ]}
        >
          <SlidersHorizontal
            size={16}
            color={activeExtraCount > 0 ? colors.textInverse : colors.text}
            strokeWidth={2}
          />
          {activeExtraCount > 0 ? (
            <Text style={[styles.filterCountText, { color: colors.textInverse }]}>{activeExtraCount}</Text>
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
                  backgroundColor: active ? colors.surfaceDark : colors.surfaceSubtle,
                  borderColor: active ? colors.surfaceDark : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? colors.textInverse : colors.textSecondary }]}>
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
                  backgroundColor: active ? colors.surfaceMuted : colors.surfaceCard,
                  borderColor: active ? colors.borderFocus : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipSmallText, { color: active ? colors.text : colors.textSecondary }]}>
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
        {(typeFilter !== 'all' || statusFilter !== 'all' || activeExtraCount > 0 || debouncedSearch) ? (
          <TouchableOpacity onPress={resetAllFilters} activeOpacity={0.7}>
            <Text style={[styles.resetText, { color: colors.text }]}>Reset Filter</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  const renderEmptyOrError = () => {
    if (loading) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.text} />
          <Text style={[styles.stateDesc, { color: colors.textMuted }]}>Memuat katalog barang kampus...</Text>
        </View>
      );
    }

    if (errorInfo && items.length === 0) {
      return (
        <View style={[styles.stateCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
          <AlertCircle size={26} color={colors.text} strokeWidth={1.8} />
          <Text style={[styles.stateCode, { color: colors.textSecondary }]}>
            {errorInfo.status ? `[HTTP ${errorInfo.status}]` : '[NETWORK ERROR]'}
          </Text>
          <Text style={[styles.stateTitle, { color: colors.text }]}>Tidak dapat memuat data</Text>
          <Text style={[styles.stateDesc, { color: colors.textMuted }]}>{errorInfo.message}</Text>
          <TouchableOpacity
            onPress={() => fetchItems({ page: 1 })}
            activeOpacity={0.8}
            style={[styles.primaryBtn, { backgroundColor: colors.surfaceDark }]}
          >
            <RefreshCw size={15} color={colors.textInverse} strokeWidth={2} />
            <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>Muat Ulang</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={[styles.stateCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
        <PackageOpen size={28} color={colors.textMuted} strokeWidth={1.8} />
        <Text style={[styles.stateTitle, { color: colors.text }]}>Belum ada laporan sesuai</Text>
        <Text style={[styles.stateDesc, { color: colors.textMuted }]}>
          Ubah kata kunci pencarian atau filter status untuk melihat laporan lain.
        </Text>
        <TouchableOpacity
          onPress={resetAllFilters}
          activeOpacity={0.8}
          style={[styles.secondaryBtn, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceCard }]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Tampilkan Semua</Text>
        </TouchableOpacity>
      </View>
    );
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
        ListEmptyComponent={renderEmptyOrError()}
        ListFooterComponent={
          pagination.page < pagination.totalPages ? (
            <TouchableOpacity
              onPress={() => fetchItems({ page: pagination.page + 1, append: true })}
              disabled={loadingMore}
              activeOpacity={0.8}
              style={[styles.loadMoreBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
            >
              {loadingMore ? (
                <ActivityIndicator size="small" color={colors.text} />
              ) : (
                <Text style={[styles.loadMoreText, { color: colors.text }]}>
                  Muat Lebih Banyak ({items.length}/{pagination.total})
                </Text>
              )}
            </TouchableOpacity>
          ) : null
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchItems({ page: 1, isRefresh: true })}
            tintColor={colors.text}
          />
        }
      />

      <Modal visible={filterVisible} transparent animationType="slide" onRequestClose={() => setFilterVisible(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setFilterVisible(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Filter Lanjutan</Text>
              <TouchableOpacity onPress={() => setFilterVisible(false)} hitSlop={10}>
                <X size={20} color={colors.text} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>Kategori Barang</Text>
              <View style={styles.wrapRow}>
                {CATEGORIES.map((c) => {
                  const active = categoryFilter === c;
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setCategoryFilter(c)}
                      style={[
                        styles.chipSmall,
                        {
                          backgroundColor: active ? colors.surfaceDark : colors.surfaceSubtle,
                          borderColor: active ? colors.surfaceDark : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipSmallText, { color: active ? colors.textInverse : colors.text }]}>
                        {c === 'Semua' ? 'Semua Kategori' : c}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>Lokasi Kampus</Text>
              <View style={styles.wrapRow}>
                {['Semua', ...CAMPUS_LOCATIONS].map((loc) => {
                  const active = locationFilter === loc;
                  return (
                    <TouchableOpacity
                      key={loc}
                      onPress={() => setLocationFilter(loc)}
                      style={[
                        styles.chipSmall,
                        {
                          backgroundColor: active ? colors.surfaceDark : colors.surfaceSubtle,
                          borderColor: active ? colors.surfaceDark : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipSmallText, { color: active ? colors.textInverse : colors.text }]}>
                        {loc}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>Peran Pelapor</Text>
              <View style={styles.wrapRow}>
                <TouchableOpacity
                  onPress={() => setUserTypeFilter('all')}
                  style={[
                    styles.chipSmall,
                    {
                      backgroundColor: userTypeFilter === 'all' ? colors.surfaceDark : colors.surfaceSubtle,
                      borderColor: userTypeFilter === 'all' ? colors.surfaceDark : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.chipSmallText, { color: userTypeFilter === 'all' ? colors.textInverse : colors.text }]}>
                    Semua Civitas
                  </Text>
                </TouchableOpacity>
                {USER_TYPES.map((ut) => {
                  const active = userTypeFilter === ut.value;
                  return (
                    <TouchableOpacity
                      key={ut.value}
                      onPress={() => setUserTypeFilter(ut.value)}
                      style={[
                        styles.chipSmall,
                        {
                          backgroundColor: active ? colors.surfaceDark : colors.surfaceSubtle,
                          borderColor: active ? colors.surfaceDark : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipSmallText, { color: active ? colors.textInverse : colors.text }]}>
                        {ut.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: colors.border }]}>
              <TouchableOpacity
                onPress={resetAllFilters}
                style={[styles.secondaryBtn, { flex: 1, borderColor: colors.borderStrong }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setFilterVisible(false)}
                style={[styles.primaryBtn, { flex: 1.5, backgroundColor: colors.surfaceDark }]}
              >
                <Text style={[styles.primaryBtnText, { color: colors.textInverse }]}>Terapkan</Text>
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
  controlsWrap: {
    gap: 10,
    marginBottom: 12,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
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
  searchInput: {
    flex: 1,
    ...TYPOGRAPHY.body,
    paddingVertical: 8,
  },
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
  filterCountText: {
    ...TYPOGRAPHY.captionBold,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  chipText: {
    ...TYPOGRAPHY.captionBold,
  },
  chipSmall: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  chipSmallText: {
    ...TYPOGRAPHY.micro,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryText: {
    ...TYPOGRAPHY.caption,
  },
  resetText: {
    ...TYPOGRAPHY.captionBold,
    textDecorationLine: 'underline',
  },
  centerState: {
    paddingVertical: 56,
    alignItems: 'center',
    gap: 10,
  },
  stateCard: {
    marginTop: 16,
    padding: 24,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  stateCode: {
    ...TYPOGRAPHY.mono,
  },
  stateTitle: {
    ...TYPOGRAPHY.title,
    textAlign: 'center',
  },
  stateDesc: {
    ...TYPOGRAPHY.caption,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: {
    ...TYPOGRAPHY.bodySemiBold,
  },
  secondaryBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    ...TYPOGRAPHY.bodySemiBold,
  },
  loadMoreBtn: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  loadMoreText: {
    ...TYPOGRAPHY.captionBold,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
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
  modalTitle: {
    ...TYPOGRAPHY.title,
  },
  modalBody: {
    padding: SPACING.md,
  },
  filterLabel: {
    ...TYPOGRAPHY.captionBold,
    marginTop: 12,
    marginBottom: 8,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modalFooter: {
    padding: SPACING.md,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
  },
});
