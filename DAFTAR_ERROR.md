# DAFTAR ERROR — Audit Frontend ↔ Backend

## Ringkasan pemeriksaan (diperbarui Fase 9)

- Acuan skema: `dbgaming.sql` + `tambahan-database.txt` yang dijalankan manual. `database/schema.sql` sudah tidak ada dan tidak dipakai.
- `npx tsc --noEmit`: **lulus**.
- `npm run lint`: **lulus** (0 error, 14 warning: 13 `<img>` + 1 `postcss.config.mjs`), bukan error.
- Koneksi MySQL aktual tidak diuji ulang pada Fase 9; pastikan variabel `DB_*` di `.env.local` terisi sebelum menjalankan aplikasi.
- Kredensial Midtrans: nama variabel sesuai kode, key terisi, `MIDTRANS_IS_PRODUCTION=false`. Nilai key tidak dicatat di sini.
- Otorisasi memakai cookie sesi HttpOnly bertanda tangan + verifikasi ulang ke database + `requireRole()` di route handler. Tidak ada `middleware.ts`; penegakan akses memang dilakukan di handler API dan layout server.
- Item usang sudah dihapus dari daftar: route `/admin/laporan` duplikat, `database/schema.sql`, tombol "Muat Produk Contoh", dan peringatan lockfile/root workspace lama.
- Fase 9 hanya mengubah dokumentasi (`DAFTAR_ERROR.md`, `README.md`); tidak ada kode aplikasi atau file SQL yang diubah.

---

## Sudah beres

### Fondasi

- [x] **Kompilasi TypeScript & helper DB.** `lib/db.ts:47` memakai `ExecuteValues[]`, dan halaman admin yang gagal dikompilasi sudah tidak ada. `npx tsc --noEmit` kini lulus.
- [x] **Tipe klien Midtrans & konfigurasi lint.** `lib/midtrans.ts` tidak lagi memakai `@ts-expect-error`; `types/midtrans-client.d.ts` mendeklarasikan `CoreApi`/`Snap`. `eslint.config.mjs` memakai `FlatCompat` dan `package.json:9` memakai `eslint`.
- [x] **Proteksi server-side.** `lib/server-auth.ts` membuat sesi HMAC, cookie HttpOnly, memverifikasi ulang email/role ke database, dan menyediakan `requireRole()`. Semua route handler API penting memanggil guard; identitas tidak lagi diambil dari body/query.
- [x] **Password dan akun demo.** `lib/server-auth.ts:28-46` memakai `scrypt` + `timingSafeEqual`; login meng-upgrade password plaintext lama. Tombol demo hanya muncul saat `NEXT_PUBLIC_SHOW_DEMO=true` dan password demo di database sudah di-hash.
- [x] **Otorisasi/read API.** `/api/orders` memfilter pembeli menurut `user_email`, seller menurut item, admin melihat semua; token Snap hanya dikirim ke pemilik order. Endpoint user, produk, profil, upload, order, top up, dan paket top up sudah ada guard peran.
- [x] **Keranjang dan harga checkout.** `lib/cart.ts` memakai key per email (`k7_cart_v2:<email>`) dan menyinkronkan isi dengan katalog. `/api/midtrans/token` membaca ulang `products`/`topup_packs` dari database, membatasi `kind`, serta mengambil `name`, `price`, dan `seller_email` dari database. Tabel `carts` masih belum dipakai; alternatif key per email + validasi server sesuai dengan yang dibutuhkan.
- [x] **Validasi server.** Enum metode/status, `ship_status`, panjang nama/email, format harga (`50.000` diterima, desimal/NaN ditolak), batas `INT`, data checkout, dan detail top up divalidasi sebelum query. Pesan error generik berbahasa Indonesia; detail ke `console.error`.
- [x] **Transaksi database.** `lib/db.ts:52` menyediakan `withTransaction()`; dipakai untuk registrasi, produk, checkout, pengiriman, profil pembeli, dan status pembayaran.
- [x] **Produk hidden.** `includeHidden=1` hanya untuk seller/admin; pembeli mendapat `hidden = 0` langsung dari SQL.
- [x] **Error handling klien.** Hook di `lib/*.ts` mengecek `res.ok`/`data.error` dan melempar error; UI admin/seller/pembeli menampilkan error banner/retry dan pesan sukses/gagal.
- [x] **Kolom dan sintaks lawas.** Tidak ada fallback `r.logo`; `logo_url` dipakai. `description` NULL menjadi string kosong. `ON DUPLICATE KEY UPDATE` memakai sintaks alias `AS new`. Logout menghapus cookie melalui `/api/auth/logout`.

### Seller

- [x] **Ownership produk.** PATCH/DELETE produk memeriksa peran dan `seller_email` milik sesi; aksi sembunyikan produk hanya untuk admin. `sellerEmail` dari klien dibatasi sama dengan sesi seller.
- [x] **Validasi harga seller.** `app/api/products/route.ts` dan `app/api/products/[id]/route.ts` menolak harga non-integer, `<= 0`, dan `> 2147483647`.
- [x] **Feedback mutation.** Helper melempar error saat request gagal; UI menampilkan pesan sukses/error. Input file direset setelah upload, tombol logo punya state `uploading`/`try-catch`, dan hapus produk memakai konfirmasi + loading + pengecekan baris.
- [x] **Upload.** `/api/upload` mewajibkan sesi, menolak file kosong, membatasi ukuran, memeriksa magic bytes + MIME, dan memakai `randomUUID()` dengan flag `wx`. `MediaUploader` menampilkan error per file, mengurutkan media, mengubah sampul, dan menghapus dengan konfirmasi.
- [x] **Pengiriman.** `app/api/orders/[invoice]/ship/route.ts` memvalidasi whitelist status dan resi, mengecek kepemilihan, berjalan dalam transaksi, serta memperbarui `order_shipments.tracking_number` **dan** `order_items.ship_status`. UI menonaktifkan kontrol untuk order unpaid disertai penjelasan.
- [x] **Daftar seller.** Produk dan order punya error state/retry; teks panjang pada order memakai `min-w-0`/`break-words`/`flex-wrap`.
- [x] **Bersihkan media.** Media produk yang dihapus/diganti dan avatar pembeli lama dibersihkan dari storage.

### Pembeli

- [x] **Order & pembayaran.** Ownership order ditegakkan di server; identitas dan total berasal dari sesi/database, bukan body klien.
- [x] **Webhook Midtrans.** Signature SHA-512 dibandingkan dengan `timingSafeEqual`, `gross_amount` dicocokkan dengan `orders.total`, invoice tidak dikenal ditolak, dan `lib/order-payment.ts` memakai `FOR UPDATE` + transisi status maju saja. Stok dipotong tepat sekali saat transisi ke `paid` (item baru).
- [x] **Data gateway.** `expires_at`, `va_number`, dan `gateway_ref` disimpan dari notifikasi/sinkron. Keranjang hanya dikosongkan setelah status `paid`.
- [x] **Sinkron & polling.** `/api/orders/[invoice]/sync` mengembalikan status non-2xx saat gagal; helper dan UI menampilkan error. Halaman pembayaran melakukan polling 8 detik + `visibilitychange`, berhenti saat status terminal; buka ulang pembayaran juga menampilkan error.
- [x] **Validasi input.** Checkout/topup divalidasi ulang di server (nama, HP, alamat, kota, kode pos, ID game/zone) dengan pesan sesi habis di UI. `TopUpCard` menangani error; `order_items.detail` dibatasi dan data pemain disimpan terpisah; tanggal database diparsing eksplisit `+07:00`.
- [x] **Status per seller.** `/api/orders` mengirim `shipStatus` tiap item dan UI pesanan melakukan loop semua seller/item.
- [x] **Fitur baru.** Paket top up kini dari tabel database dengan CRUD admin (`/api/topup-packs`), pemenuhan order top up oleh admin (`/api/orders/[invoice]/topup`), profil pembeli di `/pembeli/profil` + `/api/buyer-profile`, dan ganti password berautentikasi (`/api/auth/password`).

### Admin & UX

- [x] **Halaman laporan.** Route duplikat `/admin/laporan` dihapus; menu memakai `/admin/report`.
- [x] **Aksi order.** UI hanya menawarkan batal untuk order `pending` dan sinkron Midtrans; helper mengecek response dan menampilkan sukses/error. Status `paid` tidak bisa diturunkan lewat API.
- [x] **Laporan.** Bucket pertama/akhir dipotong sesuai rentang pilihan; grafik dan filter memakai rentang yang sama. Header cetak memakai label preset dan tanggal `id-ID`. Grafik di halaman laporan sudah punya `aria-label`.
- [x] **Hapus data.** User/produk memakai konfirmasi, loading, pengecekan baris, dan feedback. Hapus user sendiri serta user yang masih punya order ditolak.
- [x] **RBAC & error admin.** Semua endpoint admin punya guard peran; dashboard dan laporan menampilkan banner error + retry; sinkron admin tidak lagi gagal silently.

---

## Masih terbuka

### Fondasi & Seller

- [ ] **HIGH — upload masih ditulis ke `public/uploads` saat runtime.** `app/api/upload/route.ts:123-125` menulis langsung ke direktori publik dan tidak ada route handler yang menyajikan file dengan validasi nama. Pada `next start`/deploy, file baru bisa 404 (lanjutan item lama).
- [ ] **MEDIUM — rate limit upload belum ada.** Auth, ukuran, dan magic bytes sudah ada, tetapi belum ada pembatasan jumlah request per akun.
- [ ] **MEDIUM — cleanup logo seller belum menyeluruh.** `/api/profiles` belum memanggil `cleanupUnusedUploads()` saat PUT/reset; logo lama bisa menjadi file yatim. Cleanup media produk dan avatar pembeli sudah beres.
- [ ] **MEDIUM — timezone database belum seragam dengan dump.** `dbgaming.sql:12` memakai `TIME_ZONE='+00:00'`, sementara `lib/db.ts:7,41` memakai `+07:00`. Parsing aplikasi sudah konsisten, tetapi acuan dump belum disamakan.
- [ ] **MEDIUM — dashboard seller masih menampilkan 0 saat DB error.** `app/seller/page.tsx` belum punya state `error`/retry seperti halaman produk dan order seller.
- [ ] **MEDIUM — `SESSION_SECRET` belum ada di `.env.local` contoh.** Production akan melempar error bila kosong; README sudah menjelaskan cara mengisinya (item baru).
- [ ] **MEDIUM — `useSession()` fallback ke localStorage saat request gagal.** `lib/auth.ts:40-42` dapat menampilkan peran stale di UI saat network error, meskipun API tetap aman lewat RBAC (item baru).
- [ ] **MEDIUM — ganti password tidak mencabut sesi lama.** `/api/auth/password` menyimpan hash baru, tetapi payload sesi hanya berisi `exp`; cookie lama tetap valid sampai kedaluwarsa (item baru).
- [ ] **LOW — durasi video tidak divalidasi server.** Hanya klien yang memeriksa batas 30 detik karena constraint tidak menambah dependency; tetap dicatat sebagai batasan yang disengaja.

### Pembeli

- [ ] **MEDIUM — invoice mudah tabrakan.** `/api/midtrans/token` masih memakai `INV-${Date.now()}-${3 digit random}` (900 kemungkinan per ms) tanpa retry duplicate key.
- [ ] **MEDIUM — script Snap dan label UI hard-coded Sandbox.** `app/layout.tsx:38` serta label di PembayaranView/PaymentMethodPicker/laporan tidak mengikuti `MIDTRANS_IS_PRODUCTION` (item lama + item baru untuk label).
- [ ] **MEDIUM — `va_number` belum ditampilkan.** Sudah disimpan ke database oleh webhook/sync, tetapi tipe `Order` dan mapping API belum mengembalikannya ke UI pembeli.
- [ ] **MEDIUM — katalog publik masih tertutup RoleGuard pembeli.** `/` mengarahkan ke `/pembeli/produk`, sedangkan `app/pembeli/layout.tsx` mengredirect pengunjung tanpa sesi ke `/login`.
- [ ] **LOW — layout responsif belum menyeluruh.** Total + countdown di `PembayaranView`, grup 4 tombol qty di keranjang, dan tabel 4 kolom di `InvoiceView` masih berisiko overflow di layar sempit (sebagian sudah diperbaiki).
- [ ] **LOW — menu mobile "Masuk / Daftar" masih satu tautan ke `/login`**, padahal desktop memisahkan login dan register.

### Admin & UX

- [ ] **LOW — grafik dashboard belum aksesibel.** `app/admin/page.tsx` masih hanya memakai `title`; laporan sudah punya `aria-label`.
- [ ] **LOW — semantik tab login/register belum lengkap.** Masih `role="tab"` tanpa `tabpanel`, `aria-controls`, atau navigasi arrow-key.
- [ ] **LOW — menu navbar belum menutup saat Escape.** `aria-label` tetap "Buka menu" dan belum ada `aria-controls`.
- [ ] **LOW — satu aksi admin menonaktifkan semua tombol lain.** `app/admin/orders/page.tsx` memakai satu state `busy` global, sehingga sinkron satu invoice membuat tombol invoice lain ikut mati (item baru).
