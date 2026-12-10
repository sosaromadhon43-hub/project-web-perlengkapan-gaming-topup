# Kelompok 7 Gaming and TopUp Store — Top Up Game & Gaming Gear (Midtrans Sandbox + MySQL)

Aplikasi web **Kelompok 7 Gaming and TopUp Store** memakai Next.js 15 App Router, React 19, TypeScript, Tailwind 4, MySQL (`mysql2`), dan **Midtrans Snap Sandbox** untuk pembayaran non-tunai (tanpa uang asli).

## 1. Prasyarat dan urutan menjalankan

1. Pastikan MySQL aktif dan database `thsi_43664132_kel7dbgaming` sudah dibuat di server TinkerHost:

   ```bash
   mysql -h sql101.thsite.top -P 3306 -u thsi_43664132 -p -e "CREATE DATABASE IF NOT EXISTS thsi_43664132_kel7dbgaming CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```

2. Import SQL **berurutan** (jangan dibolong-bolong):

   ```bash
   mysql -h sql101.thsite.top -P 3306 -u thsi_43664132 -p thsi_43664132_kel7dbgaming < dbgaming.sql
   mysql -h sql101.thsite.top -P 3306 -u thsi_43664132 -p thsi_43664132_kel7dbgaming < database/seed.sql
   mysql -h sql101.thsite.top -P 3306 -u thsi_43664132 -p thsi_43664132_kel7dbgaming < tambahan-database.txt
   ```

   - `dbgaming.sql`: skema dasar (users, products, orders, order_items, order_shipments, carts, seller_profiles).
   - `database/seed.sql`: akun demo + profil toko + produk awal. Aman dijalankan ulang karena memakai `WHERE NOT EXISTS`.
   - `tambahan-database.txt`: migrasi manual yang sudah disiapkan terpisah. Menambahkan `products.stock`, `product_media`, `buyer_profiles`, dan tabel pendukung paket top up. `products.image_url` tetap dipakai sebagai foto sampul dan selalu sama dengan URL foto pertama di `product_media`. Kolom `order_items.ship_status` dan `order_shipments.tracking_number` sudah tersedia di skema dasar.

3. Salin `.env.example` menjadi `.env.local`, lalu isi sesuai lingkungan:

   ```bash
   cp .env.example .env.local
   ```

4. Pasang dependency dan jalankan server:

   ```bash
   npm install
   npm run dev
   ```

   Buka `http://localhost:3000`. Untuk produksi: `npm run build && npm run start`.

## 2. Variabel `.env`

Semua variabel ada di `.env.example`. Jangan pernah meng-commit `.env.local` atau nilai kredensial.

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DB_HOST` | Tidak | Default `sql101.thsite.top` (TinkerHost). |
| `DB_PORT` | Tidak | Default `3306`. |
| `DB_USER` | Tidak | Default `thsi_43664132`. |
| `DB_PASSWORD` | Tidak | Default kosong; isi di `.env.local` sesuai kredensial database. |
| `DB_NAME` | Tidak | Default `thsi_43664132_kel7dbgaming`. |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | Ya untuk Snap UI | Client key Sandbox. Jika kosong, script Snap tidak dimuat dan UI memakai simulator lokal. |
| `MIDTRANS_SERVER_KEY` | Ya | Server key Sandbox. Dipakai untuk membuat transaksi dan memverifikasi signature webhook. |
| `MIDTRANS_IS_PRODUCTION` | Tidak | Default `false`. Set `true` hanya jika benar memakai key produksi; lihat catatan batasan di bawah. |
| `SESSION_SECRET` | Ya di produksi | String acak panjang untuk menandatangani cookie sesi. Kosong hanya menimbulkan warning di `dev`, tetapi aplikasi akan gagal di produksi. Contoh pembuatan: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |
| `NEXT_PUBLIC_SHOW_DEMO` | Tidak | Default `false`. Set `true` hanya untuk menampilkan tombol isi cepat akun demo di halaman login. |

`NODE_ENV` diatur otomatis oleh Next.js dan dipakai untuk cookie `secure` serta validasi `SESSION_SECRET`.

## 3. Akun demo

Akun berikut tersedia setelah `database/seed.sql` dijalankan. Password disimpan sebagai hash `scrypt`, bukan plaintext.

| Peran | Email | Password |
| --- | --- | --- |
| Pembeli | `buyer@kelompok7.test` | `demo123` |
| Seller | `seller@kelompok7.test` | `demo123` |
| Admin | `admin@kelompok7.test` | `demo123` |

Jika `NEXT_PUBLIC_SHOW_DEMO=false`, ketik email/password tersebut manual di `/login`.

## 4. Memasang URL webhook Midtrans

Midtrans **harus** dapat menghubungi aplikasi dari internet; `localhost` tidak bisa dijadikan Payment Notification URL.

1. Jalankan tunnel untuk development:

   ```bash
   ngrok http 3000
   ```

2. Salin URL HTTPS yang muncul, lalu di dashboard **Midtrans Sandbox** buka **Settings → Configuration → Payment Notification URL** dan isi:

   ```text
   https://<subdomain-anda>.ngrok-free.app/api/midtrans/notification
   ```

   Contoh:

   ```text
   https://a1b2c3d4.ngrok-free.app/api/midtrans/notification
   ```

   Setiap kali ngrok dijalankan ulang, URL berubah; perbarui kembali di dashboard. Untuk server yang sudah punya domain, gunakan `https://<domain-anda>/api/midtrans/notification`.

3. Endpoint yang dipakai aplikasi adalah `POST /api/midtrans/notification`. Server memverifikasi signature SHA-512 dari `order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY` memakai perbandingan konstan-waktu, memastikan `gross_amount` sama dengan `orders.total`, dan menolak invoice yang tidak dikenal. Notifikasi terlambat tidak bisa menurunkan status `paid`; pemotongan stok juga hanya terjadi sekali saat transisi ke `paid`.

4. Jika webhook belum terpasang, halaman pembayaran tetap melakukan polling tiap 8 detik selama status `pending` serta menyediakan tombol **Cek & Sinkronkan**. Webhook tetap disarankan agar status dan stok diperbarui tanpa halaman dibuka.

**Batasan saat ini:** script Snap dan label UI masih mengarah ke Sandbox (`MIDTRANS_IS_PRODUCTION` belum sepenuhnya diikuti). Untuk tugas kuliah, biarkan `MIDTRANS_IS_PRODUCTION=false`.

## 5. Batas media foto dan video

Konstanta ada di `lib/media.ts`; server menolak file kosong, ukuran berlebih, MIME palsu, dan isi berkas yang tidak cocok dengan tipe yang dideklarasikan (magic bytes).

| Jenis | Format | Ukuran maksimal | Jumlah |
| --- | --- | --- | --- |
| Foto produk | JPG, PNG, WebP | 3 MB per file | 8 foto per produk |
| Video produk | MP4, WebM | 20 MB per file | 1 video per produk |
| Total media produk | — | — | 9 item per produk |
| Avatar pembeli | JPG, PNG, WebP | 2 MB | 1 file |
| Logo toko seller | JPG, PNG, WebP | 3 MB | 1 file |

- Video produk maksimal **30 detik**, tetapi **durasi hanya divalidasi di klien** (`components/seller/MediaUploader.tsx`) melalui metadata `<video>`. Server tidak memeriksa durasi karena tidak boleh menambah dependency seperti `ffprobe`/`ffmpeg`; tetap patuhi batas saat menguji.
- Urutan foto diatur di uploader. Foto pertama menjadi sampul (`products.image_url`); sisanya beserta video masuk ke `product_media`.
- Pembeli hanya boleh mengunggah `purpose=avatar` dan tidak boleh mengunggah video. Nama file memakai UUID agar tidak tabrakan.

## 6. Profil pembeli

Halaman `/pembeli/profil` menyimpan data ke `buyer_profiles`, dengan nama tampilan tetap di `users.name`:

- Nama (3–100 karakter), email (read-only), nomor HP, alamat (15–500 karakter), kota, kode pos (5 digit), dan foto profil.
- Foto JPG/PNG/WebP maksimal 2 MB; foto lama dibersihkan saat diganti atau dihapus.
- Ganti password tersedia di halaman yang sama (password lama wajib diverifikasi, password baru 6–255 karakter).
- Data profil otomatis mengisi form checkout; jika mencentang opsi simpan alamat, profil ikut diperbarui saat checkout.
- API `/api/buyer-profile` hanya menerima sesi berperan `buyer`; validasi penting dilakukan ulang di server.

## 7. Skenario uji manual per peran

### Pembeli

1. Daftar/login, buka `/pembeli/profil`, ubah nama/HP/alamat/kota/kode pos dan foto, simpan; ganti password, logout, lalu login dengan password baru.
2. Buka `/pembeli/topup`, pilih paket, isi User ID/Zone ID, bayar dengan metode Sandbox; cek invoice muncul dan status berubah setelah webhook/sinkron.
3. Buka katalog/detail produk, pastikan galeri menampilkan foto dan video, lalu tambahkan ke keranjang. Logout dan login sebagai akun pembeli lain: keranjang tidak ikut terbawa.
4. Checkout, ubah jumlah/harga lewat DevTools lalu kirim: total harus tetap dihitung ulang dari database. Biarkan pembayaran `pending`, pastikan keranjang belum kosong; setelah lunas, keranjang baru dibersihkan.
5. Buka `/pembeli/pesanan`: status kirim tampil per seller/item, bukan hanya seller pertama. Cek halaman invoice dan tombol **Cek & Sinkronkan** saat webhook belum aktif.
6. Coba buka `/admin` atau memanggil API admin: harus ditolak.

### Seller

1. Login, buka `/seller/products`. Tambah produk dengan 8 foto + 1 video; coba video lebih dari 30 detik (ditolak di klien) dan file bukan gambar/video (ditolak server).
2. Pastikan foto pertama menjadi sampul, atur urutan media, jadikan foto lain sebagai sampul, hapus media dengan konfirmasi, lalu simpan/edit produk.
3. Hapus produk: muncul konfirmasi, tombol berstatus loading, dan pesan sukses/error. Produk milik seller lain tidak bisa diubah/dihapus.
4. Buka `/seller/orders`. Untuk order lunas, ubah status `diproses → dikirim → selesai` dan isi resi; untuk order belum lunas, kontrol pengiriman harus nonaktif dengan penjelasan.
5. Buka `/seller/profile`, simpan/reset logo dan data toko; perhatikan state loading serta pesan sukses/error.
6. Coba memanggil API dengan `sellerEmail` akun lain: perubahan harus ditolak karena identitas diambil dari sesi.

### Admin

1. Buka `/admin`: dashboard, kelola paket top up di `/admin/topup`, daftar user, produk, dan laporan di `/admin/report`.
2. Di `/admin/orders`, lakukan sinkron Midtrans dan batal hanya untuk order `pending`. Status `paid` tidak boleh diturunkan lewat UI/API.
3. Di `/admin/products`, sembunyikan/tampilkan produk dan hapus dengan konfirmasi. Di `/admin/users`, coba hapus akun sendiri dan akun yang masih punya order: keduanya harus ditolak.
4. Di laporan, coba preset harian/bulanan dan rentang kustom: grafik dan tabel harus memakai rentang yang sama, bucket pertama/akhir terpotong sesuai tanggal pilihan, dan header cetak memakai label preset serta tanggal `id-ID`.
5. Matikan MySQL sebentar: muncul banner error dan tombol retry, bukan angka nol yang menyesatkan.
6. Pastikan akun pembeli tidak bisa memanggil endpoint admin (401/403).

### Uji webhook

- Dengan ngrok aktif, bayar satu order Sandbox dan pastikan status menjadi `paid`, stok berkurang satu kali, dan pengiriman seller aktif.
- Kirim ulang notifikasi yang sama: status tetap `paid` dan stok tidak berkurang dua kali.
- Kirim notifikasi dengan signature salah (`403`) atau `gross_amount` berbeda (`400`): keduanya harus ditolak.

## 8. Verifikasi

```bash
npx tsc --noEmit
npm run lint
```

Ringkasan temuan dan status perbaikan ada di `DAFTAR_ERROR.md`.
