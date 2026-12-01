# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

- **Primary Users (Mobile App):** Civitas Akademika kampus — **Mahasiswa** (rentang usia 17–25 tahun, memakai NIM & KTM), **Tenaga Kependidikan / Staf** (NIP/NUPTK), **Dosen** (NIDN/NIP), dan tamu/pengguna **Umum** di lingkungan kampus. Mereka menggunakan ponsel Android maupun iOS untuk melaporkan barang hilang atau temuan dengan cepat, mencari barang di katalog, memantau penitipan di Pos Satpam, dan berkoordinasi via chat in-app.
- **Related Operational Actor (Outside Mobile Scope):** **Petugas Satpam** dan **Koordinator Keamanan Kampus** mengoperasikan Dashboard Web Admin terpisah (penerimaan fisik/intake, alokasi loker pos, uji klaim kepemilikan, penerbitan BAST Digital, ekspor PDF, serta analitik KPI/hotspot).

## Product Purpose

**Lost & Found (`lostnfound`)** adalah sistem terpadu pelaporan dan pengembalian barang hilang/temuan di lingkungan kampus. Produk ini menggantikan penyebaran informasi yang berceceran di grup media sosial yang tidak terstruktur, sulit ditelusuri, dan rawan klaim palsu. Keberhasilan berarti barang temuan cepat tercatat, fisik barang aman dititipkan di Pos Satpam kampus, pemilik sah mudah melacak lokasi pos & lokernya, serta pengembalian tercatat akuntabel melalui BAST Digital.

## Positioning

Berbeda dengan forum atau grup chat kampus yang hanya mengandalkan serah terima pribadi tanpa verifikasi formal, **Lost & Found** memusatkan pengamanan fisik barang temuan di **Pos Satpam Kampus** resmi dengan kode tiket pelaporan, pelacakan nomor rak/loker, ruang obrolan terikat per barang, dan mekanisme uji bukti kepemilikan berujung **Berita Acara Serah Terima (BAST) Digital** yang bersifat *append-only*.

## Operating Context

- **Lingkungan Fisik Kampus:** Ruang kelas, gedung kuliah, perpustakaan, kantin, tempat ibadah, gelanggang olahraga, dan area parkir/basement kampus yang terkadang memiliki sinyal seluler lemah.
- **SOP Penitipan 2x24 Jam:** Penemu barang membuat laporan `found` di aplikasi mobile, menerima kode tiket, lalu menyerahkan fisik barang ke Pos Satpam terdekat maksimal 2x24 jam. Petugas mencatat intake (`stored_at_security`) beserta nama pos dan nomor loker.
- **SOP Klaim & BAST:** Pemilik sah datang langsung ke Pos Satpam terkait membawa kartu identitas (KTM/Kartu Pegawai) dan membuktikan kepemilikan (misalnya membuka kunci gawai atau menyebutkan isi dompet). Status `resolved` hanya diterbitkan melalui validasi BAST oleh Satpam.
- **Infrastruktur Backend:** Terhubung ke layanan **BE-LostNFound** (`https://api-lnf.vercel.app`, ElysiaJS + Bun + Neon PostgreSQL + S3-compatible storage).

## Capabilities and Constraints

- **Kemampuan Utama Mobile:**
  - Registrasi & login akun civitas berbasis JWT (`userType`, `identityNumber` NIM/NIP/NIDN, `facultyOrUnit`, `phoneNumber`) serta edit profil.
  - Publikasi laporan `lost` atau `found` dengan kategori standar (`Elektronik`, `Dokumen`, `Dompet/Tas`, `Kunci`, `Pakaian`, `Lainnya`), zona gedung kampus + lokasi spesifik, dan upload foto lewat presigned URL (`< 500 KB` kompresi klien).
  - Penelusuran feed beranda (filter tipe, kategori, status termasuk `stored_at_security`, pencarian debounced, dan paginasi), detail barang lengkap dengan banner Pos Satpam & nomor loker, serta panduan lokasi Pos Satpam resmi.
  - Edit & pembatalan laporan oleh pemilik hanya diperbolehkan saat status masih `active`.
  - Percakapan per barang (`chat_rooms`) menggunakan WebSocket `/ws/chat` dengan fallback otomatis ke HTTP polling & POST (mengingat backend produksi berjalan di Vercel Serverless yang tidak mendukung WebSocket persisten).
  - Penanganan kondisi offline/jaringan lemah melalui banner status koneksi dan retry otomatis.
- **Batasan & Aturan Produk:**
  - Pengguna umum (`role: 'user'`) tidak dapat mengubah status barang menjadi `resolved` secara mandiri maupun mengakses modul intake/BAST/admin.
  - Foto bukti identitas (KTM) & dokumentasi serah terima BAST disimpan di bucket privat dengan presigned URL berbatas waktu maksimal 15 menit.
  - Bahasa antarmuka menggunakan Bahasa Indonesia.
  - Nama kampus spesifik dan pembatasan domain email institusi saat ini dibiarkan terbuka (skala kampus umum).

## Brand Commitments

- **Nama Aplikasi:** `Lost N Found` (slug `lostnfound`, package `com.biru.lostnfound`).
- **Aset Visual Tersedia:** Logo dan ikon aplikasi tersedia di `apps/frontend/assets/images/` (`logo.png`, `icon.png`, `adaptive-icon.png`, `splash.png`).
- **Nada Komunikasi:** Jelas, informatif, dapat dipercaya untuk prosedur keamanan kampus, dan menggunakan istilah resmi lapangan (`Pos Satpam`, `Loker`, `Kode Tiket`, `KTM`, `BAST`).

## Evidence on Hand

- Dokumen spesifikasi & arsitektur sistem di repositori: `assets/documents/lostnfound-srs.md`, `assets/documents/analisis-kebutuhan.md`, dan `assets/documents/rancangan-sistem.md`.
- Backend produksi aktif di `https://api-lnf.vercel.app` beserta dokumentasi OpenAPI `/swagger` dan data 4 Pos Satpam resmi (`GET /api/security/posts`).
- Aset gambar merek di `apps/frontend/assets/images/`.
- *Tidak tersedia (jangan dibuat-buat):* testimoni pengguna nyata, studi kasus kampus tertentu, angka SLA produksi historis, maupun informasi harga/lisensi komersial.

## Product Principles

1. **Keamanan Fisik Terpusat:** Barang temuan diarahkan ke Pos Satpam resmi, bukan transaksi tatap muka bebas tanpa pencatatan.
2. **Kejelasan Status & Lokasi:** Civitas harus selalu melihat dengan jelas status barang (`active`, `stored_at_security`, `in_claim_process`, `resolved`, `cancelled`) beserta nama pos dan nomor loker bila tersedia.
3. **Pelaporan Cepat di Lapangan:** Lapor kehilangan atau temuan harus ringkas, mendukung kompresi foto otomatis, dan memberi panduan jelas (banner 2x24 jam & kode tiket).
4. **Tangguh di Jaringan Kampus:** Aplikasi tetap informatif dan aman digunakan saat sinyal melemah di area basement/parkir maupun pada keterbatasan serverless WebSocket.
