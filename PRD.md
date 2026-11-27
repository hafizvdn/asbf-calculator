# PRD: Kalkulator ASB Financing

Status: ready to build
Owner: Hafiz
Bahasa UI: Bahasa Malaysia (kod dan komen dalam English)

## 1. Ringkasan

Web app statik satu halaman untuk anggar kos dan pulangan ASB Financing (Term Financing-i dijamin sijil ASB). Pengguna pilih jumlah pembiayaan, tempoh, SBR dan dividen ASB. App kira bayaran bulanan, total bayar bank, interest, nilai ASB hujung tempoh, dan "untung tolak interest", dengan jadual tahun demi tahun, graf, dan perbandingan tempoh.

Tiada backend, tiada login, tiada data disimpan. Deploy ke GitHub Pages melalui GitHub Actions.

Sudah ada prototaip kerja: `reference/index.html` (satu fail, semua logik inline). Tugas ini ialah memecahkannya kepada modul yang boleh diuji, menambah ujian automatik, dan menyediakan CI/CD. Tingkah laku dan rupa mesti kekal sama kecuali yang dinyatakan di bawah.

## 2. Masalah dan pengguna

Jadual pembayaran bank (PDF) hanya beri bayaran bulanan. Ia tak tunjuk total kos, kesan dividen kompaun, atau apa jadi kalau SBR naik. Pengguna (individu Malaysia yang fikir nak ambil ASB financing) nak jawapan pantas: "Berapa aku bayar, berapa aku untung, mampu atau tak?"

## 3. Matlamat dan bukan matlamat

Matlamat:
- Jawapan dalam satu skrin pada telefon.
- Angka bayaran bulanan sepadan dengan jadual bank (toleransi ±RM1).
- Pengguna boleh cuba senario (SBR naik, dividen turun) dengan satu klik.
- Amaran jelas bila pelaburan rugi atau bayaran terlalu berat.

Bukan matlamat:
- Tiada backend, akaun, analitik, atau penyimpanan data.
- Tiada nasihat kewangan. Hanya anggaran.
- Tiada model SBR berubah di tengah tempoh (lihat Fasa 2).
- Tiada kos GTFT/takaful, cukai, atau yuran (lihat Fasa 2).
- Tiada bahasa selain BM.

## 4. Keperluan fungsian

### 4.1 Input

| Medan | Jenis | Nilai | Lalai |
|---|---|---|---|
| Jumlah pembiayaan | select | RM30,000 hingga RM200,000, langkah RM5,000, tambah RM199,000 (ikut baris jadual bank) | RM200,000 |
| Tempoh | select | 21 hingga 40 tahun | 21 |
| SBR (% setahun) | number, step 0.25, min 0, max 12 | bebas | 2.75 |
| Dividen ASB (% setahun) | number, step 0.05, min 0, max 12 | bebas | 5.75 |
| Pendapatan bulanan | number, pilihan | RM | kosong |

- Margin bank tetap **1.50%**. Kadar pinjaman = SBR + 1.50. Papar kadar pinjaman di bawah medan SBR.
- Semua input mengemas kini output secara langsung (event `input` dan `change`), tiada butang "Kira".
- Input kosong atau bukan nombor jatuh balik ke nilai lalai medan itu. Jangan crash.

Butang senario (chip), klik set SBR dan dividen:
- Sekarang: SBR 2.75, dividen 5.75
- SBR +1%: 3.75, 5.75
- SBR +2%: 4.75, 5.75
- Dividen 5%: 2.75, 5.00
- Dividen 4.25%: 2.75, 4.25
- SBR +1%, dividen 5%: 3.75, 5.00

Chip yang sepadan dengan nilai semasa dipaparkan sebagai ditekan (`aria-pressed="true"`).

### 4.2 Model pengiraan

Semua dalam `src/calc.js` sebagai fungsi tulen tanpa DOM.

Bayaran bulanan:
```
r = kadarPinjaman / 100 / 12
n = tempoh * 12
bulananTepat = r == 0 ? P / n : P * r / (1 - (1 + r)^-n)
bulanan = round(bulananTepat)      // bank bundar ke RM terdekat
```

Jadual tahunan, untuk setiap tahun y dari 1 hingga tempoh:
- `dividen = nilaiASB_awalTahun * dividenPct / 100` (dikompaun setahun sekali, dikreditkan sebagai unit pada akhir tahun)
- Untuk 12 bulan: `interest_bulan = bakiHutang * r`; `bayar = min(bulanan, bakiHutang + interest_bulan)`; bulan ke-12 tahun terakhir bayar baki penuh; `bakiHutang = bakiHutang + interest_bulan - bayar`
- `interestTahun`, `bayarTahun` (jumlah 12 bulan), `dividenTolakInterest = dividen - interestTahun`
- `nilaiASB_hujung = nilaiASB_awal + dividen`
- Jika baki < 0.5, set 0.

Nilai ASB awal = jumlah pembiayaan (RM1 seunit).

Ringkasan:
- `totalBayar` = jumlah semua bayaran tahunan
- `totalInterest` = jumlah interest tahunan
- `nilaiASBHujung` = nilai ASB selepas tahun terakhir
- `dividenTerkumpul` = `nilaiASBHujung - P`
- `untungTolakInterest` = `nilaiASBHujung - totalBayar`
- `tahunSilang` = tahun pertama dividen tahunan >= bayaran tahunan, atau `null`

Fungsi mesti pulangkan objek `{ pmt, rows, totalPaid, totalInt, asbEnd, net, cross, divTotal }` dengan `rows[i] = { y, div, int, paid, net, asb, bal }`.

### 4.3 Output

1. **Nota/amaran** (`aria-live="polite"`):
   - Sentiasa: bayaran bulanan, bayaran setahun, ingatan dividen masuk sebagai unit bukan tunai, dan tahun silang (atau ayat bahawa tak pernah melebihi).
   - Merah jika dividen < kadar pinjaman.
   - Kuning jika margin (dividen − kadar) < 1%.
   - Jika pendapatan diisi: peratus bayaran bulanan daripada pendapatan. Kuning jika > 30%, merah jika > 40%.
2. **Enam jubin ringkasan**: Bayaran bulanan, Total bayar bank, Total interest, ASB hujung tempoh, Untung tolak interest (jubin utama, merah jika negatif), Tahun 1 dividen − interest.
3. **Graf SVG**: dua garis (nilai ASB, baki hutang) dari tahun 0 hingga tempoh, kawasan berwarna di bawah garis ASB, label nilai akhir ASB, paksi y 0 hingga nilai bundar atas dengan 4 selang, paksi x selang 5 atau 10 tahun. Warna ikut token tema. Tiada library graf.
4. **Jadual bandingkan tempoh**: baris 21, 25, 30, 35, 40 dan tempoh terpilih, diisih menaik. Lajur: Tempoh, Bulanan, Total bayar bank, Total interest, ASB hujung, Untung tolak interest. Baris terpilih diserlahkan. Nilai negatif merah, positif hijau.
5. **Jadual tahun demi tahun**: lajur Thn, Dividen, Interest, Dividen − interest, Bayar bank, ASB hujung, Baki hutang. Lajur pertama melekat (sticky) bila skrol ke tepi. Kepala jadual melekat bila skrol menegak (max-height 520px). Kapsyen di bawah beri jumlah untung dan bayaran setahun.
6. **Penafian** di hujung halaman (teks tepat di `reference/index.html`, bahagian `.fine`).

Format wang: `RM` + nombor dibundar dengan koma ribu (`en-US`), negatif guna tanda `−`.

### 4.4 Tema dan UI

Ikut `reference/index.html`: token warna dalam `:root`, mod gelap melalui `prefers-color-scheme` dan `[data-theme]`, font IBM Plex Sans dan IBM Plex Mono dari Google Fonts, reka bentuk mobile-first, satu lajur maks 900px. Jangan tukar palet atau susun atur melainkan perlu untuk membetulkan pepijat.

## 5. Keperluan bukan fungsian

- Tiada langkah build. Fail statik sahaja, ES modules dimuat terus dari pelayar.
- Tiada kebergantungan runtime selain Google Fonts. Kalau font gagal dimuat, fallback sistem mesti elok.
- Kira semula < 50 ms untuk tempoh 40 tahun.
- Kebolehcapaian: setiap kawalan ada `label`, fokus kelihatan, kontras mencukupi dalam kedua-dua tema, graf ada `role="img"` dan `aria-label`, hormati `prefers-reduced-motion`.
- Berfungsi pada lebar 360px tanpa skrol mendatar pada halaman (hanya jadual boleh skrol sendiri).
- Halaman lengkap tanpa interaksi: keadaan awal sudah menunjukkan keputusan untuk lalai.

## 6. Struktur repo

```
.
├── .github/workflows/deploy.yml
├── reference/index.html          # prototaip asal, jangan ubah
├── src/
│   ├── calc.js                   # fungsi tulen: simulate(), monthlyPayment(), formatRM()
│   ├── chart.js                  # drawChart(res, P, years) -> string SVG
│   └── main.js                   # DOM, event, render
├── tests/
│   └── calc.test.js
├── index.html                    # shell + <link rel=stylesheet> + <script type=module src=src/main.js>
├── styles.css
├── package.json                  # "type": "module", scripts.test = "node --test"
├── .gitignore
└── README.md
```

Peraturan:
- `calc.js` dan `chart.js` tiada akses `document` atau `window`, supaya boleh diuji dengan Node.
- `chart.js` pulangkan string SVG (bukan sentuh DOM). `main.js` letak dalam elemen.
- Escape apa-apa nilai input sebelum dimasukkan ke `innerHTML`, atau guna `textContent`/DOM API. Input nombor sahaja, tetapi jangan percaya.

## 7. Ujian

Guna `node:test` bawaan Node 20+. Tiada framework luar.

Vektor ujian bayaran bulanan (daripada jadual bank, kadar 4.25%, toleransi ±1):

| Pembiayaan | Tahun | Bulanan |
|---|---|---|
| 30,000 | 21 | 180 |
| 30,000 | 40 | 130 |
| 100,000 | 25 | 542 |
| 150,000 | 35 | 687 |
| 199,000 | 24 | 1,103 |
| 200,000 | 21 | 1,201 |
| 200,000 | 30 | 984 |
| 200,000 | 40 | 867 |

Ujian lain:
1. Baki hutang akhir = 0 untuk semua kombinasi jumlah × tempoh pada kadar 4.25%, 5.25%, 6.25%.
2. `totalBayar - totalInterest` = jumlah pembiayaan (toleransi RM1).
3. Jumlah `rows[i].int` = `totalInterest`; jumlah `rows[i].paid` = `totalBayar`.
4. Kes RM200,000, 21 tahun, 4.25%, dividen 5.75%: `asbEnd` ≈ 647,020 (±1), `totalInt` ≈ 102,700 (±100), `net` ≈ 344,300 (±100), `cross` = 6.
5. Kes RM200,000, 30 tahun, 4.25%, dividen 5.75%: `asbEnd` ≈ 1,070,142 (±1), `cross` = 2.
6. Kadar 0%: bulanan = P / n, interest = 0, tiada NaN.
7. Dividen 0%: `asbEnd` = P, `cross` = null.
8. `formatRM`: `formatRM(1201)` = `RM1,201`, `formatRM(-1234.6)` = `−RM1,235`, `formatRM(0)` = `RM0`.
9. `drawChart` pulangkan string bermula `<` dan mengandungi dua `<polyline`, tiada `NaN` dan tiada `undefined`.

## 8. CI/CD (GitHub Actions)

Fail `.github/workflows/deploy.yml`:

- Trigger: `push` ke `main`, `pull_request` ke `main`, dan `workflow_dispatch`.
- Job `test`: `actions/checkout`, `actions/setup-node` (Node 20), `npm test`. Berjalan untuk push dan PR.
- Job `deploy`: hanya pada push ke `main`, `needs: test`. Langkah: `actions/configure-pages`, `actions/upload-pages-artifact` (path `.`, tetapi tidak sertakan `tests/`, `.github/`, `node_modules/`, `reference/`; guna langkah salin ke folder `dist/` yang hanya ada `index.html`, `styles.css`, `src/`), `actions/deploy-pages`.
- Permissions: `contents: read`, `pages: write`, `id-token: write`.
- Concurrency: group `pages`, `cancel-in-progress: true`.
- Pin action kepada versi major terkini yang stabil (cth `@v4`) dan sahkan versi semasa sebelum guna.

Langkah manual sekali sahaja (Claude Code mesti tulis dalam README, bukan cuba automasi): GitHub repo, Settings, Pages, Source = **GitHub Actions**.

## 9. Kriteria penerimaan

1. `npm test` lulus semua ujian di bahagian 7.
2. Membuka `index.html` melalui pelayan statik (`npx serve` atau `python -m http.server`) menunjukkan halaman yang sama rupa dan angka dengan `reference/index.html` untuk 5 kombinasi input rawak.
3. Push ke `main` menjalankan workflow, ujian lulus, dan laman terbit di `https://<user>.github.io/<repo>/`.
4. PR hanya menjalankan ujian, tidak deploy.
5. Pada lebar 360px tiada skrol mendatar pada halaman.
6. Tiada ralat konsol pada muatan pertama dan selepas menukar semua input.
7. README ada: apa app ni, cara jalan lokal, cara jalan ujian, cara aktifkan Pages, penafian.

## 10. Fasa 2 (jangan bina sekarang)

- Medan kos GTFT (takaful) tahunan atau diselit ke dalam pinjaman.
- SBR berubah di tengah tempoh (jadual kadar mengikut tahun), dengan pilihan bank kekal bayaran dan panjangkan tempoh.
- Pautan kongsi: simpan input dalam query string `?p=200000&y=21&sbr=2.75&d=5.75`.
- Bayaran lebih awal (extra payment) setahun dan kesannya pada interest.
- Pelarasan inflasi (nilai hari ini).
- Muat turun jadual sebagai CSV.

## 11. Soalan terbuka

- Bank mana tepat (kaedah kira harian atau bulanan, penalti bayar awal)? Jika diketahui, laraskan model.
- Adakah dividen ASB dikreditkan pada 1 Januari atau mahu kira pro-rata tahun pertama? Model semasa anggap setahun penuh.
