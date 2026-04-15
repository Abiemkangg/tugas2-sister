# Simulasi Interaktif Model Komunikasi dalam Sistem Terdistribusi

## Ringkasan Proyek
Proyek ini adalah simulasi berbasis web (React + Vite) untuk membandingkan dua model komunikasi utama dalam sistem terdistribusi:

1. Request-Response
2. Publish-Subscribe

Skenario yang digunakan adalah Smart Campus IoT:
sensor mengirim data ke server pusat, lalu data tersebut didistribusikan ke banyak consumer (dashboard, analitik, notifikasi mobile).

## Tujuan Pembelajaran
1. Memahami perbedaan alur komunikasi sinkron dan asinkron.
2. Mengamati dampak parameter jaringan terhadap latency, reliability, dan throughput.
3. Menganalisis trade-off ketika sistem harus melayani komunikasi satu-lawan-satu versus fanout banyak target.

## Model Komunikasi yang Dipilih dan Alasan
1. Request-Response
	Cocok untuk operasi yang membutuhkan jawaban langsung, validasi sinkron, dan kontrol transaksi yang ketat.
2. Publish-Subscribe
	Cocok untuk distribusi event real-time ke banyak layanan sekaligus, dengan coupling yang lebih longgar antara producer dan consumer.

Alasan pemilihan:
kedua model ini sangat umum dipakai bersama di arsitektur modern, sehingga perbandingan keduanya relevan secara praktis.

## Komponen Sistem
Komponen pada simulasi:
1. Client App
	Mengirim request ke API Server (model Request-Response).
2. API Server
	Memproses request lalu mengirim response kembali.
3. Publisher
	Mempublikasikan event ke broker.
4. Message Broker
	Menerima event dari publisher dan melakukan fanout ke subscriber.
5. Subscribers (dinamis 2 sampai 8)
	Menerima event dari broker.
6. Network Layer (simulatif)
	Menambahkan latency, jitter, packet loss, dan variasi kecepatan simulasi.

## Implementasi Logika Interaksi
### 1) Request-Response
1. Client mengirim REQ-N ke API Server.
2. Jika paket tidak hilang, server menerima request dan melakukan processing time.
3. Server mengirim RESP-N kembali ke client.
4. Jika response tiba, metrik latency end-to-end dan throughput diperbarui.
5. Jika paket hilang, metrik dropped bertambah.

### 2) Publish-Subscribe
1. Publisher mengirim EVENT-N ke Broker.
2. Jika berhasil diterima broker, event difanout ke seluruh subscriber aktif.
3. Setiap jalur broker ke subscriber memiliki peluang packet loss masing-masing.
4. Metrik delivery sukses/gagal, throughput, dan delivery rate diperbarui.

## Representasi Visual
1. Topologi visual per model:
	Request-Response: Client <-> Server.
	Publish-Subscribe: Publisher -> Broker -> Banyak Subscriber.
2. Garis koneksi antarnode memperlihatkan hubungan komunikasi.
3. Paket bergerak dianimasikan dari node asal ke node tujuan.
4. Warna paket dibedakan per model agar mudah dibaca.

## Interaksi Pengguna
Kontrol utama:
1. Kirim Request-Response
2. Publish Event
3. Burst Campuran x5
4. Auto RR ON/OFF
5. Auto Pub-Sub ON/OFF
6. Reset Simulasi

Parameter yang bisa diubah real-time:
1. Base Latency
2. Jitter
3. Packet Loss
4. Kecepatan Simulasi
5. Jumlah Subscriber
6. Interval Auto RR
7. Interval Auto Pub-Sub

## Mekanisme Perbandingan
Metrik yang ditampilkan:
1. Request-Response
	Request terkirim, response diterima, paket hilang, rata-rata latency, reliabilitas, throughput.
2. Publish-Subscribe
	Event dipublish, target fanout total, delivery sukses, delivery gagal, delivery rate, throughput.
3. Insight otomatis
	Ringkasan kondisi simulasi yang membantu interpretasi perbedaan model.
4. Event log berurutan
	Menampilkan urutan kejadian sehingga aliran pesan bisa dianalisis langkah demi langkah.

## Cara Menjalankan
Prasyarat:
1. Node.js 18+ (disarankan versi LTS terbaru)
2. npm

Langkah:
1. Buka folder proyek ini.
2. Jalankan perintah berikut:

	npm install
	npm run dev

3. Buka URL lokal yang ditampilkan terminal (umumnya http://localhost:5173).

Untuk build produksi:
1. npm run build
2. npm run preview

## Cara Menggunakan Simulasi
Skenario uji yang direkomendasikan:
1. Jalankan baseline:
	latency 650 ms, jitter 220 ms, loss 8%, subscriber 4.
2. Klik Burst Campuran x5.
3. Amati metrik throughput dan log event.
4. Naikkan subscriber ke 8.
5. Aktifkan Auto Pub-Sub lalu bandingkan dampak pada throughput fanout.
6. Naikkan packet loss ke 25%.
7. Bandingkan perubahan reliability RR dan delivery rate Pub-Sub.

Interpretasi umum:
1. Request-Response unggul untuk kontrol transaksi yang membutuhkan balasan langsung.
2. Publish-Subscribe unggul untuk distribusi event paralel ke banyak penerima.
3. Saat loss tinggi, keduanya terdampak, namun fanout Pub-Sub memperbesar total peluang kegagalan per event.

## Pemetaan ke Rubrik Sangat Baik
1. Pemilihan Model Komunikasi
	Menggunakan dua model inti dengan justifikasi karakteristik dan relevansi nyata.
2. Komponen Sistem
	Node dan peran tiap komponen dijelaskan jelas serta divisualkan.
3. Implementasi Logika Interaksi
	Alur kirim-terima-proses-gagal ditangani untuk masing-masing model.
4. Representasi Visual
	Topologi, animasi paket, dan panel metrik terintegrasi.
5. Desain Interaksi Pengguna
	Kontrol komprehensif dan responsif untuk eksperimen cepat.
6. Mekanisme Perbandingan
	Metrik kuantitatif + event log + insight otomatis.
7. Dokumentasi dan Penjelasan
	Tujuan, cara pakai, logika, dan interpretasi disediakan lengkap.
8. Kreativitas dan Relevansi Dunia Nyata
	Mengangkat skenario Smart Campus IoT dengan dinamika jaringan realistis.

## Catatan Teknis
1. Simulasi ini bersifat event-driven berbasis timer dan animasi UI.
2. Bukan network simulator fisik presisi, melainkan media pembelajaran perilaku model komunikasi.
# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
