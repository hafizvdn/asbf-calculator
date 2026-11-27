# Kalkulator ASB Financing

Web app statik satu halaman untuk anggar kos dan pulangan ASB Financing (Term Financing-i dijamin sijil ASB). Pilih jumlah pembiayaan, tempoh, SBR dan dividen ASB; app kira bayaran bulanan, total bayar bank, interest, nilai ASB hujung tempoh dan untung tolak interest, dengan graf, perbandingan tempoh dan jadual tahun demi tahun.

Tiada backend, tiada login, tiada data disimpan. Tiada langkah build: HTML, CSS dan ES modules dimuat terus oleh pelayar.

Laman live: https://hafizvdn.github.io/asbf-calculator/

## Struktur

```
index.html          shell halaman
styles.css          token warna, tema terang/gelap, susun atur
src/calc.js         fungsi tulen: simulate(), monthlyPayment(), formatRM()
src/chart.js        drawChart(res, P, years) -> string SVG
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

## Ujian

Perlu Node 20 atau lebih baru. Tiada kebergantungan luar.

```sh
npm test
```

## Deploy (GitHub Pages)

Workflow `.github/workflows/deploy.yml`:

- Setiap push dan pull request ke `main` menjalankan `npm test`.
- Push ke `main` (atau "Run workflow" secara manual pada `main`) kemudian salin `index.html`, `styles.css` dan `src/` ke `dist/` dan terbitkan ke GitHub Pages. PR tidak deploy.

### Langkah manual sekali sahaja

Pada GitHub: repo > **Settings** > **Pages** > **Build and deployment** > **Source** = **GitHub Actions**.

Selepas itu, jalankan semula workflow (tab **Actions** > **Test and deploy** > **Run workflow** pada `main`) atau push apa-apa commit ke `main`.

## Andaian

- Input SBR dan dividen dihadkan kepada 0 hingga 12 (ikut `min`/`max` medan); nilai di luar julat dipotong ke had. Input kosong atau bukan nombor guna nilai lalai (SBR 2.75, dividen 5.75, pendapatan kosong). Jumlah dan tempoh hanya terima nilai daripada senarai.
- `formatRM` tidak papar `−RM0` untuk nilai negatif yang dibundar ke sifar; nilai bukan nombor dipapar `RM0`.
- `drawChart` pulangkan kandungan dalaman SVG (elemen `<line>`, `<polyline>` dan lain-lain); elemen `<svg>` dengan `role="img"` dan `aria-label` kekal dalam `index.html`.
- Ditambah `<link rel="icon" href="data:,">` supaya tiada ralat 404 favicon dalam konsol.
- Workflow juga boleh deploy melalui `workflow_dispatch` pada `main`, supaya deploy boleh diulang selepas Pages diaktifkan.
- CI guna Node 20 seperti PRD. Node 20 sudah tamat sokongan (April 2026); tukar `node-version` kepada 22 atau 24 jika perlu.

## Penafian

Anggaran sahaja:

- Dividen tidak dijamin dan diandaikan kekal sama sepanjang tempoh. Dividen dikreditkan sebagai unit pada awal tahun berikutnya dan dikompaun.
- Kadar pinjaman diandaikan tetap dari awal. Kalau SBR berubah ketika pinjaman berjalan, bayaran sebenar berbeza.
- Tidak termasuk kos GTFT (takaful pembiayaan), cukai atau yuran lain. Bayaran bulanan dibundarkan ke RM seperti jadual bank, jadi angka boleh beza sedikit.
- Nilai nominal, tidak ditolak inflasi. Sahkan butiran sebenar dengan bank dan Lembaran Pendedahan Produk (PDS).

Bukan nasihat kewangan.
