export const CATEGORIES = [
  'Semua',
  'Elektronik',
  'Dokumen',
  'Dompet/Tas',
  'Kunci',
  'Pakaian',
  'Lainnya',
];

export const REPORT_CATEGORIES = CATEGORIES.filter((c) => c !== 'Semua');

export const CAMPUS_LOCATIONS = [
  'Gerbang Utama Kampus',
  'Gedung Rektorat & Perpustakaan',
  'Fakultas Teknik & Sains',
  'Gedung Kuliah Bersama',
  'Kantin Pusat Kampus',
  'Masjid / Tempat Ibadah',
  'Gelanggang Olahraga & Parkir Timur',
  'Area Parkir Kendaraan',
  'Lainnya (Isi Manual)',
];

export const USER_TYPES = [
  { value: 'mahasiswa', label: 'Mahasiswa', idLabel: 'NIM', placeholder: 'misal: 220101001' },
  { value: 'tendik', label: 'Tendik / Staf', idLabel: 'NIP / NUPTK', placeholder: 'misal: 19880512...' },
  { value: 'dosen', label: 'Dosen', idLabel: 'NIDN / NIP', placeholder: 'misal: 0015088502' },
  { value: 'umum', label: 'Umum', idLabel: 'NIK / Identitas', placeholder: 'misal: 3201...' },
];

export const STATUS_FILTERS_ALL = [
  { value: 'all', label: 'Semua Status' },
  { value: 'active', label: 'Aktif' },
  { value: 'stored_at_security', label: 'Di Pos Satpam' },
  { value: 'in_claim_process', label: 'Proses Klaim' },
  { value: 'resolved', label: 'Selesai' },
];

export function getStatusFiltersForType(type) {
  if (type === 'lost') {
    return STATUS_FILTERS_ALL.filter(
      (s) => s.value === 'all' || s.value === 'active' || s.value === 'resolved'
    );
  }
  return STATUS_FILTERS_ALL;
}

export function getMonoTypeMeta(type) {
  if (type === 'found') {
    return {
      label: 'Temuan',
      fullLabel: 'BARANG TEMUAN',
      bg: '#171717',
      text: '#FFFFFF',
      border: '#171717',
    };
  }
  return {
    label: 'Kehilangan',
    fullLabel: 'KEHILANGAN',
    bg: '#FFFFFF',
    text: '#0A0A0A',
    border: '#171717',
  };
}

export function getMonoStatusMeta(status) {
  switch (status) {
    case 'stored_at_security':
      return {
        label: 'Di Pos Satpam',
        bg: '#F5F5F5',
        text: '#0A0A0A',
        border: '#A3A3A3',
        borderStyle: 'solid',
        strike: false,
      };
    case 'in_claim_process':
      return {
        label: 'Proses Klaim',
        bg: '#F5F5F5',
        text: '#0A0A0A',
        border: '#0A0A0A',
        borderStyle: 'dashed',
        strike: false,
      };
    case 'resolved':
      return {
        label: 'Selesai',
        bg: '#0A0A0A',
        text: '#FFFFFF',
        border: '#0A0A0A',
        borderStyle: 'solid',
        strike: false,
      };
    case 'cancelled':
      return {
        label: 'Dibatalkan',
        bg: '#FAFAFA',
        text: '#737373',
        border: '#E5E5E5',
        borderStyle: 'solid',
        strike: true,
      };
    case 'active':
    default:
      return {
        label: 'Aktif',
        bg: '#FFFFFF',
        text: '#0A0A0A',
        border: '#D4D4D4',
        borderStyle: 'solid',
        strike: false,
      };
  }
}

export function resolveMediaUrl(url, baseOrigin) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (!baseOrigin) return url;
  return `${baseOrigin.replace(/\/$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
}
