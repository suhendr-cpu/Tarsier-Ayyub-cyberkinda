# Membuat dan memasang APK CYBER CLOWNE

Workflow GitHub Actions membuat APK debug yang sudah ditandatangani otomatis
untuk uji coba dan instalasi manual di Android. Anda tidak perlu membuat
keystore atau mengisi kata sandi signing.

## 1. Siapkan URL aplikasi

APK membuka aplikasi web yang berjalan di server, jadi server harus sudah
dipublikasikan dan tetap online.

1. Di AI Studio, buka **Publish** lalu **Visit** dan salin URL aplikasi HTTPS
   yang lengkap. Jangan menyalin API key.
2. Buka repo GitHub ini, pilih **Settings → Secrets and variables → Actions →
   Variables → New repository variable**.
3. Isi nama `APP_URL` dan tempel URL tersebut sebagai nilainya. URL ini bukan
   rahasia; jangan masukkan API key atau PIN ke dalamnya.

Saat menjalankan workflow secara manual, URL juga dapat diisi di kolom
**URL HTTPS aplikasi**. Nilai yang dimasukkan di sana hanya berlaku untuk
build itu.

## 2. Buat dan unduh APK

1. Buka tab **Actions** di repo.
2. Pilih workflow **Build Android APK**, lalu **Run workflow**. Jika `APP_URL`
   sudah disimpan sebagai variable, biarkan kolom URL kosong.
3. Tunggu sampai workflow selesai dengan tanda hijau. Buka hasil run tersebut
   dan unduh artifact **cyber-clowne-apk**.
4. Ekstrak file ZIP artifact untuk mendapatkan `cyber-clowne-debug.apk`.

Commit ke branch `main` akan menjalankan build otomatis jika variable `APP_URL`
telah diisi.

## 3. Pasang di Android

1. Pindahkan `cyber-clowne-debug.apk` ke ponsel Android dan buka file itu.
2. Jika diminta, izinkan browser atau aplikasi Files untuk **Install unknown
   apps**, lalu pilih **Install**.
3. Buka CYBER CLOWNE. Ponsel perlu terhubung ke internet karena aplikasi dan
   layanan AI berjalan di server.

APK debug ini untuk uji coba/pribadi, bukan rilis Google Play. Jangan bagikan
file APK dari sumber yang tidak Anda percaya. Untuk rilis publik diperlukan
proses signing release dan pengelolaan keystore terpisah.
