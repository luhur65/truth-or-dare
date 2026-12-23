# Truth or Dare

Game Truth or Dare berbasis web (PWA) yang bisa dimainkan **offline**, cukup satu HP dioper bergiliran.
Ada juga **mode online**: tiap pemain memakai HP sendiri dan bertemu di room lewat kode 4 huruf
(butuh [server room](docs/SERVER.md)).

Fitur: 3 paket bawaan (76 kartu) dengan level Santai / Seru / Berani, roda Acak, skor dan gelar lucu-lucuan,
paket kartu buatan sendiri (tersimpan di IndexedDB, bisa diekspor/impor sebagai file JSON), suara dan getar,
tema gelap/terang, dan layar tetap menyala selama main.

Rancangan arsitektur, UX, dan sistem desain: [docs/DESIGN.md](docs/DESIGN.md).

## Menjalankan

```bash
npm install
npm run dev       # mode pengembangan
npm run build     # build produksi ke dist/
npm run preview   # coba hasil build (termasuk service worker / offline)
npm test          # jalankan tes engine (Vitest)
```

## Deploy

Setiap push ke `main` otomatis menjalankan tes, build, lalu deploy ke GitHub Pages
lewat [workflow ini](.github/workflows/deploy.yml). Prasyarat sekali saja: di repo GitHub,
buka **Settings → Pages** dan pilih **Source: GitHub Actions**.

Aplikasi memakai `base: './'`, jadi bisa jalan di alamat `https://<user>.github.io/<repo>/` tanpa perubahan konfigurasi.

## Teknologi

Vite · TypeScript · Vitest · Preact + Signals · idb-keyval · CSS Modules + design tokens · vite-plugin-pwa (Workbox)

## Struktur

```
src/
  online/       kontrak pesan aplikasi ↔ server room
  engine/       logika game murni: reducer, dek, pengacak ber-seed, validasi paket
  data/packs/   paket kartu (JSON)
  components/   komponen UI (Button, NetChip, UpdateToast, …)
  screens/      layar (Home, …)
  store/        state global: game (tersimpan otomatis), paket kustom (IndexedDB), setelan, jaringan, wake lock
  feedback/     suara (Web Audio, tanpa file) dan getar
  styles/       tokens.css (sistem desain "Nyali") dan base.css
server/         server room untuk mode online (Node.js + WebSocket)
public/icons/   ikon PWA
legacy/         versi lama (Materialize + jQuery), untuk referensi
```
