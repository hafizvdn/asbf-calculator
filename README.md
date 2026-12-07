# Kalkulator ASB Financing

Web app statik satu halaman untuk anggar kos dan pulangan ASB Financing (Term Financing-i dijamin sijil ASB). Pilih jumlah pembiayaan, tempoh, SBR dan dividen ASB; app kira bayaran bulanan, total bayar bank, interest, nilai ASB hujung tempoh dan untung tolak interest, dengan graf, perbandingan tempoh dan jadual tahun demi tahun.

Tab kedua, **ASB Biasa**, kira simpanan ASB tanpa pinjaman: masukkan simpanan sebulan, tempoh (1 hingga 40 tahun) dan kadar dividen; app tunjuk jumlah simpanan, dividen terkumpul, nilai ASB hujung tempoh, graf dan jadual tahun demi tahun. Pautan terus ke tab ini: `#biasa`.

Tab ketiga, **Zakat**, anggar zakat ASB setahun (2.5%) untuk ASB simpanan sendiri atau ASB Financing, dengan semakan nisab. Pautan terus: `#zakat`.

Tiada backend, tiada login, tiada data disimpan. Tiada langkah build: HTML, CSS dan ES modules dimuat terus oleh pelayar.

Laman live:

- https://asb.hafizvdn.dev/ (Cloudflare, utama)
- https://hafizvdn.github.io/asbf-calculator/ (GitHub Pages)

## Struktur

```
index.html          shell halaman
styles.css          token warna, tema terang/gelap, susun atur
src/calc.js         fungsi tulen: simulate(), monthlyPayment(), formatRM(), simulateSavings()
src/chart.js        drawChart(res, P, years), drawSavingsChart(res, years) -> string SVG
src/main.js         DOM, event, render
tests/calc.test.js  ujian node:test
reference/          prototaip asal (jangan ubah)
PRD.md              keperluan produk
```

## Jalan lokal

ES modules perlu dimuat melalui HTTP (bukan `file://`):

```sh
python3 -m http.server 8000
# atau
npx serve .
```

Buka http://localhost:8000/.

## Build

Tiada bundling. `npm run build` hanya salin fail awam (`index.html`, `styles.css`, `_headers`, `src/`, `icons/`, `og.png`) ke `dist/`. Kedua-dua Cloudflare dan GitHub Pages terbitkan `dist/`, jadi `tests/`, `reference/`, `PRD.md` dan lain-lain tidak terdedah.

## Ujian

Perlu Node 20 atau lebih baru. Tiada kebergantungan luar.

```sh
npm test
```

## Deploy (Cloudflare, asb.hafizvdn.dev)

Laman dihoskan sebagai Cloudflare Worker static assets (tiada kod pelayan). Konfigurasi dalam `wrangler.jsonc`:

- nama Worker `asb-kalkulator`, fail dari `./dist`
- custom domain `asb.hafizvdn.dev` (Wrangler cipta rekod DNS dan sijil SSL sendiri)
- `_headers` tambah header keselamatan asas

Cloudflare disambung terus ke repo GitHub (Workers Builds): setiap push ke `main` deploy ke production, branch lain dapat URL preview. Tiada token Cloudflare disimpan dalam GitHub.

### Setup sekali sahaja di Cloudflare

Syarat: domain `hafizvdn.dev` sudah aktif dalam akaun Cloudflare (nameserver domain menghala ke Cloudflare).

1. Dashboard Cloudflare > **Workers & Pages** > **Create** > **Import a repository**.
2. Sambung GitHub dan pilih repo `hafizvdn/asbf-calculator`.
3. Isi tetapan:
   - Project name: `asb-kalkulator` (mesti sama dengan `name` dalam `wrangler.jsonc`)
   - Production branch: `main`
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy` (lalai)
   - Root directory: kosong / `/`
4. **Create and deploy**. Tunggu beberapa minit untuk sijil SSL, kemudian buka https://asb.hafizvdn.dev/.

Kalau domain tak tersambung (contohnya rekod DNS `asb` sudah wujud): padam rekod lama itu di DNS, atau tambah sendiri di Worker > **Settings** > **Domains & Routes** > **Add** > **Custom domain** > `asb.hafizvdn.dev`.

Deploy manual dari komputer sendiri (pilihan): `npx wrangler login`, kemudian `npm run deploy`.

## Deploy (GitHub Pages)

Workflow `.github/workflows/deploy.yml`:

- Setiap push dan pull request ke `main` menjalankan `npm test`.
- Push ke `main` (atau "Run workflow" secara manual pada `main`) kemudian jalankan `npm run build` dan terbitkan `dist/` ke GitHub Pages. PR tidak deploy.

### Langkah manual sekali sahaja

Pada GitHub: repo > **Settings** > **Pages** > **Build and deployment** > **Source** = **GitHub Actions**.

Selepas itu, jalankan semula workflow (tab **Actions** > **Test and deploy** > **Run workflow** pada `main`) atau push apa-apa commit ke `main`.

## Andaian

- Input SBR dan dividen dihadkan kepada 0 hingga 12 (ikut `min`/`max` medan); nilai di luar julat dipotong ke had. Input kosong atau bukan nombor guna nilai lalai (SBR 2.75, dividen 5.75, pendapatan kosong). Jumlah dan tempoh hanya terima nilai daripada senarai.
- `formatRM` tidak papar `−RM0` untuk nilai negatif yang dibundar ke sifar; nilai bukan nombor dipapar `RM0`.
- `drawChart` pulangkan kandungan dalaman SVG (elemen `<line>`, `<polyline>` dan lain-lain); elemen `<svg>` dengan `role="img"` dan `aria-label` kekal dalam `index.html`.
- Pratonton pautan (Threads, WhatsApp, X, Facebook): tag Open Graph dan Twitter dalam `index.html`, gambar `og.png` 1200×630. URL `og:image` dan `canonical` sentiasa menghala ke `asb.hafizvdn.dev`.
- Favicon dalam `icons/`: SVG hijau (bertukar pink bila tema Pink atau Pink Gelap dipilih), PNG 32px sebagai sandaran, dan `apple-touch-icon.png` 180px untuk skrin utama iPhone.
- Workflow juga boleh deploy melalui `workflow_dispatch` pada `main`, supaya deploy boleh diulang selepas Pages diaktifkan.
- CI guna Node 20 seperti PRD. Node 20 sudah tamat sokongan (April 2026); tukar `node-version` kepada 22 atau 24 jika perlu.

- Pemilih tema (Auto, Terang, Gelap, Pink, Pink Gelap) di bawah tajuk. Auto ikut tetapan sistem. Pilihan disimpan dalam `localStorage` pelayar itu sahaja (keutamaan paparan, bukan data pengguna); kalau storan disekat, tema tetap berubah untuk lawatan itu.

### Tab ASB Biasa

- Simpanan dibuat setiap bulan dengan jumlah tetap, bermula dari RM0.
- Dividen dikira atas baki minimum bulanan: simpanan bulan ini mula dapat dividen bulan depan. Dividen tahunan = kadar/12 × jumlah baki setiap bulan, dikreditkan sebagai unit hujung tahun dan dikompaun.
- Had pelaburan ASB RM200,000 seorang hanya dipapar sebagai amaran; simpanan tidak dihadkan dalam pengiraan.
- Simpanan sebulan dihadkan 0 hingga RM100,000; dividen 0 hingga 12%.
- Graf tab ini guna label paksi yang dibundar kemas (contoh 60k, 120k) dan label "tahun" di kiri; graf financing kekal sama seperti prototaip.

### Tab Zakat

- Simpanan sendiri: (baki terendah dalam haul + dividen dan bonus + simpanan lain) × 2.5%, jika jumlah ≥ nisab.
- ASB Financing: modal terikat dengan bank (cagaran), jadi hanya dividen, bonus dan simpanan lain dikira. Ini pandangan yang paling banyak dirujuk; kaedah berbeza ikut negeri dan fatwa.
- Nisab boleh diubah. Pilihan siap: Selangor RM38,748 (Julai–Disember 2026, laman Lembaga Zakat Selangor) dan Wilayah Persekutuan RM33,996 (2026, laman PPZ-MAIWP), disemak 7 Disember 2026. Nisab berubah ikut harga emas; kemas kini nilai dalam `index.html` (butang `data-nisab`) bila lembaga zakat umum nisab baru.
- Kadar 2.5% (tahun hijrah). Tidak termasuk kadar 2.577% tahun masihi.

### UI

- Pada telefon: input dua lajur, jubin ringkasan dua lajur dengan keputusan utama di atas, butang senario financing boleh disorong ke tepi, teks graf dibesarkan.
- Tab melekat di atas semasa skrol. Pemilih tema di bawah halaman.
- Graf guna skala paksi bundar (contoh 0k, 200k, 400k); label "tahun" di kiri supaya tidak bertindih dengan tahun akhir.

## Penafian

Anggaran sahaja:

- Dividen tidak dijamin dan diandaikan kekal sama sepanjang tempoh. Dividen dikreditkan sebagai unit pada awal tahun berikutnya dan dikompaun.
- Kadar pinjaman diandaikan tetap dari awal. Kalau SBR berubah ketika pinjaman berjalan, bayaran sebenar berbeza.
- Tidak termasuk kos GTFT (takaful pembiayaan), cukai atau yuran lain. Bayaran bulanan dibundarkan ke RM seperti jadual bank, jadi angka boleh beza sedikit.
- Nilai nominal, tidak ditolak inflasi. Sahkan butiran sebenar dengan bank dan Lembaran Pendedahan Produk (PDS).

Bukan nasihat kewangan.
