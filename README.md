# Dashboard Beli Putus - PWA

Isi folder ini:
- index.html            : aplikasi (halaman utama)
- manifest.webmanifest  : pengaturan PWA (layar penuh, ikon 192 dan 512 px)
- sw.js                 : service worker (hanya menyimpan cangkang aplikasi, bukan data)
- icons/                : icon-192, icon-512, versi maskable, apple-touch-icon
- Code.gs               : server data (Apps Script), TANPA halaman web, dilindungi kode akses

## A. Server (Apps Script)
1. Ganti isi Code.gs di proyek Apps Script dengan file Code.gs ini. Hapus file Index.html dari proyek Apps Script (tidak dipakai lagi).
2. Project Settings > Script properties > tambah ACCESS_CODE = kode akses pilihan Anda (min. 8 karakter, hindari yang mudah ditebak).
3. Di editor, pilih fungsi setupAkses lalu Run. Kode asli otomatis dihapus dari properti; yang tersimpan hanya hash-nya.
4. Deploy > New deployment > Web app: Execute as = Me, Who has access = Anyone. Salin URL berakhiran /exec.
   (Data tetap tertutup: tanpa token dari kode akses, server hanya membalas "Silakan masuk".)
5. Jangan bagikan folder Google Drive "Dashboard" ke siapa pun; skrip membacanya atas nama Anda.
6. Jika perangkat hilang atau kode bocor: jalankan cabutSemuaSesi() (semua perangkat keluar), atau ubah ACCESS_CODE lalu jalankan setupAkses() lagi.

## B. Aplikasi (hosting statis, HTTPS)
1. Buka index.html, ganti PASTE_URL_WEB_APP_APPS_SCRIPT_DI_SINI dengan URL /exec dari langkah A4.
2. Unggah seluruh folder (index.html, manifest.webmanifest, sw.js, icons/) ke hosting statis gratis, mis. GitHub Pages, Netlify atau Firebase Hosting. Semua file harus berada di folder yang sama.
3. Buka alamatnya di Chrome (Android/desktop): menu > Instal aplikasi / Tambahkan ke layar utama. Di iPhone (Safari): Bagikan > Tambah ke Layar Utama.
4. Setiap ada perubahan Code.gs: Deploy > Manage deployments > New version (URL tetap sama).

Catatan: mode layar penuh (display: fullscreen) berlaku di Android/desktop Chrome. iOS tidak mendukungnya dan membuka aplikasi sebagai layar penuh tanpa bilah alamat (standalone).
