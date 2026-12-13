# Asset Network Inventory Pertamina RU II Dumai | 7 Pengembangan

Paket frontend lengkap dari versi sebelumnya, ditambah 3 halaman Admin: Manajemen Gudang, Analitik Bulanan, dan Backup Database. Riwayat Aktivitas tetap tidak ada.

## 7 fitur
1. **Keamanan akun:** registrasi menghasilkan status `PENDING` di tab login kolom F; Admin mengubah ke `APPROVED` atau `REJECTED` melalui Kelola Pengguna. Login hanya diizinkan untuk `APPROVED`. Backend tetap memeriksa ADMIN/USER.
2. **Kecepatan:** cache 60 detik dan penggabungan permintaan data yang sedang berjalan.
3. **Responsif:** layout lama tetap dipertahankan, termasuk mode gelap/terang dan sidebar mobile.
4. **Grafik bulanan:** menggunakan tanggal masuk gudang di tab baru `Gudang`, bukan mengarang tanggal penarikan historis.
5. **Manajemen gudang:** mencatat perangkat berdasarkan tipe dan nomor baris, lokasi gudang, rak, tanggal, dan status.
6. **Berita Acara:** fitur lama memilih perangkat lintas kategori dan memasukkan foto lokal ke PDF, 4 foto per halaman lampiran.
7. **Backup:** tombol Admin membuat salinan spreadsheet di Google Drive melalui `DriveApp.makeCopy()`.

## Spreadsheet
- `Switch`: B:F data mulai baris 6
- `Access Point`: B:H data mulai baris 7
- `Indoor Rack`: B:J data mulai baris 5
- `login`: B NO, C GMAIL, D PASSWORDS (hash), E HAK AKSES, **F STATUS AKUN**; header baris 4, data mulai baris 5.
- `Gudang`: dibuat otomatis saat Admin membuka/menyimpan data gudang, header baris 1: TYPE, ROW_NUMBER, GUDANG, RAK, TANGGAL, STATUS, UPDATED_AT.

## PENTING: Migrasi akun lama
Setelah memasang backend baru, akun lama yang kolom F-nya kosong dianggap `PENDING` dan **tidak bisa login**. Sebelum deploy, cadangkan sheet lalu isi `APPROVED` pada F untuk akun lama yang sah, terutama akun ADMIN pertama. Akun baru dari Register otomatis PENDING.

## Instalasi
1. Backup seluruh spreadsheet, website, dan Apps Script lama.
2. Gunakan **Code_Google_Apps_Script_7_Fitur.gs** (file unduhan terpisah) untuk mengganti backend; jangan menggabungkan dua versi `doPost`.
3. Setujui akun Admin lama di kolom F. Deploy `New version` pada deployment yang dipakai website.
4. Perbarui `js/config.js` jika URL Web App berubah. Nonaktifkan deployment lama yang masih dapat mengubah data tanpa login.
5. Unggah frontend lengkap dari ZIP ke hosting HTTPS. Login sebagai Admin. Uji pada **salinan spreadsheet** terlebih dahulu.
6. Untuk Backup, izinkan akses Drive saat Apps Script meminta otorisasi. File salinan tersimpan di Drive pemilik deployment.

## Batasan dan keamanan
- Password masih menggunakan hash SHA-256 bersalt sederhana; ini belum setara autentikasi perusahaan. Untuk produksi gunakan Google Workspace/OIDC, rate limiting, verifikasi email dan audit keamanan.
- Cache 60 detik tidak menjamin waktu muat pertama; bergantung pada Apps Script dan jaringan.
- Statistik bulanan hanya tersedia untuk catatan yang memiliki tanggal masuk gudang. Untuk tren tanggal penarikan sesungguhnya, perlu kolom tanggal penarikan.
- Identifikasi gudang dengan nomor baris rentan jika baris inventaris digeser secara manual; sebaiknya tambahkan ID perangkat permanen sebelum penggunaan produksi.
- Kode telah diperiksa sintaks, tetapi belum diuji terhadap spreadsheet nyata.
- Code.gs tidak disertakan di ZIP frontend sesuai permintaan sebelumnya.
