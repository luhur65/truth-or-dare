# TruthOrDare v2 — Arsitektur, UX, dan Sistem Desain

Dokumen ini jadi acuan refaktor. Prinsipnya: **offline-first, mobile-first, satu HP dioper-oper (pass & play)**, lalu mode online menyusul tanpa membongkar ulang inti game.

---

## 1. Arsitektur

### 1.1 Stack

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Build | **Vite** | Dev server cepat; aset otomatis diberi hash sehingga cache tidak pernah basi |
| Bahasa | **TypeScript** | Logika game (giliran, skor, paket kartu) aman dari typo |
| UI | **Preact + @preact/signals** | API mirip React (mudah dipelajari), hanya sekitar 4 KB, cocok untuk PWA |
| Styling | **CSS Modules + design tokens (CSS variables)** | Menggantikan Materialize dan jQuery; ukuran kecil, tema terang/gelap gratis |
| Offline | **vite-plugin-pwa (Workbox)** | Precache otomatis dari hasil build; menggantikan daftar `urlToCache` manual yang rapuh |
| Penyimpanan | **localStorage** (setelan, pemain) + **IndexedDB via `idb-keyval`** (kartu buatan sendiri, riwayat) | Tetap jalan tanpa internet |
| Font | **@fontsource** (self-hosted) | Font ikut ter-cache sehingga offline tetap rapi |
| Online | **Server room sendiri** (Node.js + WebSocket, `server/`) | Dipasang di VPS sendiri; memakai engine yang sama. Lihat [SERVER.md](SERVER.md) |
| Tes | **Vitest** | Untuk menguji engine game (fungsi murni) |
| Deploy | GitHub Pages / Netlify / Vercel | Hosting statis, HTTPS (wajib untuk PWA) |

### 1.2 Prinsip inti: engine terpisah dari UI

Seluruh aturan game ditulis sebagai **state machine murni** (`reducer(state, action) → state`) tanpa DOM dan tanpa jaringan. Akibatnya:

- **Offline:** UI memanggil reducer secara lokal.
- **Online:** action dikirim ke server room, reducer yang sama dijalankan **di server**, lalu state hasilnya disiarkan ke semua HP. Seed dan urutan dek tidak pernah dikirim, jadi kartu berikutnya tidak bisa diintip.
- Engine bisa dites dengan Vitest tanpa browser.

```
           ┌──────────── UI (Preact) ────────────┐
 tap ───▶  │  screens / components               │
           └──────────────┬──────────────────────┘
                          │ dispatch(action)
                ┌─────────▼─────────┐
                │   Game Store      │  signals
                └─────────┬─────────┘
          lokal ┌─────────┴─────────┐ online (fase 2)
                ▼                   ▼
        engine.reduce()      server room (engine.reduce())
                │                   │
                └──────┬────────────┘
                       ▼
              persist (localStorage / IndexedDB)
```

### 1.3 Model data (sudah diimplementasikan di `src/engine/`)

Definisi lengkap ada di [src/engine/types.ts](../src/engine/types.ts). Ringkasnya:

```ts
type Kind = 'truth' | 'dare';
type Level = 'santai' | 'seru' | 'berani';   // kumulatif: "seru" juga berisi "santai"

interface Card   { id; kind; level; text; pack }
interface Pack   { id; name; description; cards: Card[]; custom? }
interface Player { id; name; color: 1..8; truths; dares; skipped }

interface GameState {
  phase: 'setup' | 'turn' | 'revealed' | 'summary';
  players; current; round; level; packs;
  rules: { skipsAllowed: number; rounds: number | null };   // null = tanpa batas
  deck: { truth: string[]; dare: string[] };  // id kartu yang sudah dikocok
  card: string | null;                        // id kartu yang sedang terbuka
  seed: number;                               // state PRNG (mulberry32)
  nextPlayerId: number;
}
```

Aksi: `ADD_PLAYER`, `REMOVE_PLAYER`, `RENAME_PLAYER`, `MOVE_PLAYER`, `SET_LEVEL`, `TOGGLE_PACK`, `SET_RULES`, `START`, `CHOOSE` (truth/dare/random), `DONE`, `SKIP`, `END`, `PLAY_AGAIN`.

Aturan penting:

- **Reducer murni:** `reduce(state, action, catalog)`. Katalog kartu tidak disimpan di state; state hanya menyimpan id kartu.
- **Deterministik:** hasil acak berasal dari `state.seed`, bukan `Math.random`. Seed dan urutan aksi yang sama selalu menghasilkan state yang sama, dan inilah dasar sinkronisasi mode online.
- **Aksi yang tidak valid diabaikan:** reducer mengembalikan state yang sama dan tidak melempar error.
- **Anti-ulang:** tiap jenis kartu dikocok dengan Fisher–Yates lalu diambil berurutan. Saat dek habis, dek dikocok ulang, dan kartu terakhir yang keluar tidak ditaruh paling depan.
- **Lewati:** `SKIP` memakai jatah pemain lalu memindahkan giliran.
- **Fallback:** kalau jenis yang dipilih tidak punya kartu, engine otomatis memakai jenis lainnya.
- **Paket kartu:** JSON di `src/data/packs/`, divalidasi oleh `parsePack()` (dipakai juga untuk paket buatan pengguna). Id kartu diawali id paket (`klasik-t01`) supaya tetap stabil antar versi.

### 1.4 Struktur folder

```
src/
  engine/          # logika murni + tes (Vitest)
    types.ts  rng.ts  deck.ts  reducer.ts  catalog.ts  summary.ts
    *.test.ts
  data/
    catalog.ts     # memuat & memvalidasi paket bawaan
    packs/         # klasik.json  kampus.json  keluarga.json
  store/           # signals, persist, (nanti) sync online
  screens/         # Home, Setup, Turn, Card, Summary, Packs, Settings
  components/      # Button, CardFlip, PlayerChip, Sheet, Toggle, Spinner
  styles/
    tokens.css     # sistem desain
    base.css
  sw/              # konfigurasi PWA
  main.tsx
public/
  icons/  manifest (dibuat otomatis oleh vite-plugin-pwa)
```

### 1.5 Strategi offline

| Aset | Strategi |
|---|---|
| App shell (HTML, JS, CSS, font, ikon) | Precache saat install, versi otomatis dari hash build |
| Paket kartu bawaan | Dibundel ke dalam JS, jadi selalu ada |
| Paket tambahan (nanti, dari server) | Stale-while-revalidate |
| Update aplikasi | Toast "Versi baru tersedia · Muat ulang" (`registerType: 'prompt'`) |

---

## 2. User Experience

### 2.1 Alur

```
Home ──▶ Setup pemain ──▶ Pilih paket & level ──▶ ┌─ Giliran "Andi" ─┐
                                                  │  Truth | Dare |  │
                                                  │  Acak (putar)    │
                                                  └────────┬─────────┘
                                                           ▼
                                              Kartu terbuka (flip)
                                              [Selesai] [Lewati]
                                                           ▼
                                            Pemain berikutnya ... ▶ Ringkasan
```

### 2.2 Prinsip UX

1. **Satu tangan, satu HP dioper.** Tombol utama ada di sepertiga bawah layar, minimal 56 px.
2. **Layar giliran.** Nama pemain tampil besar dengan warna avatarnya, supaya jelas HP harus dioper ke siapa.
3. **Pilihan pemain dihargai.** Ada tombol Truth, Dare, dan Acak. Kartu Acak memakai animasi putar singkat (1,2 detik, bukan 5 detik).
4. **Kartu itu momen utamanya.** Animasi flip 3D, warna latar mengikuti jenis kartu, getar ringan (`navigator.vibrate`), dan efek suara yang bisa dimatikan.
5. **Lewati tanpa malu.** Jatah lewati per pemain bisa diatur. Skor bersifat opsional dan lucu-lucuan, contohnya gelar "Paling Berani".
6. **Konten aman sesuai level.** Santai (aman untuk keluarga dan kelas), Seru, dan Berani (dikunci dengan konfirmasi). Konten kasar atau yang menyinggung orang tua dihapus.
7. **Buat kartu sendiri.** Pengguna bisa menambah paket kustom yang tersimpan offline dan bisa dibagikan lewat link atau QR (fase 2).
8. **Aksesibel.** Hasil kartu dibacakan lewat `aria-live`, menghormati `prefers-reduced-motion`, kontras AA, dan bisa dipakai dengan keyboard.
9. **Status jaringan terlihat.** Ada chip kecil "Offline · semua fitur tetap jalan".

### 2.3 Daftar layar

| Layar | Isi utama |
|---|---|
| Home | Logo, tombol "Main sekarang", "Lanjutkan game", Paket, Setelan |
| Setup | Tambah pemain (nama dan warna), urutkan dengan drag, minimal 2 pemain |
| Paket & level | Grid kartu paket dengan toggle; segmented control level |
| Giliran | Nama pemain besar, tombol Truth / Dare / Acak |
| Kartu | Kartu flip, teks besar, tombol Selesai / Lewati |
| Ringkasan | Peringkat lucu-lucuan, tombol Main lagi |
| Setelan | Suara, getar, tema, jatah lewati, bahasa |

---

## 3. Sistem desain — "Nyali"

### 3.1 Arah visual

**Pesta malam yang hangat**: dasar gelap (*dark-first*, karena game ini sering dimainkan malam hari) dengan dua warna khas yang selalu konsisten:

- **Truth = biru-ungu (tenang, jujur)**
- **Dare = oranye-koral (panas, berani)**

Bentuknya bulat dan empuk, sudut kartunya besar, dan gerakannya memantul ringan.

### 3.2 Token

```css
:root {
  /* Warna dasar (dark) */
  --bg:            #14121F;
  --surface-1:     #1E1B2E;
  --surface-2:     #2A2640;
  --text:          #F5F3FF;
  --text-dim:      #A9A3C7;
  --border:        #3A3556;

  /* Warna khas */
  --truth-500:     #6C63FF;
  --truth-300:     #A7A2FF;
  --truth-900:     #231F5C;
  --dare-500:      #FF6B4A;
  --dare-300:      #FFAA94;
  --dare-900:      #5C1E10;
  --accent:        #FFD23F;   /* kuning: tombol Acak, highlight */
  --success:       #3DDC97;
  --danger:        #FF4D6D;

  /* Tipografi */
  --font-display:  'Fredoka', system-ui, sans-serif;           /* judul, teks kartu */
  --font-body:     'Plus Jakarta Sans', system-ui, sans-serif; /* UI */
  --fs-xs: .75rem; --fs-sm: .875rem; --fs-md: 1rem;
  --fs-lg: 1.25rem; --fs-xl: 1.75rem; --fs-2xl: 2.5rem; --fs-hero: 3.5rem;

  /* Spasi (kelipatan 4) */
  --s-1: 4px; --s-2: 8px; --s-3: 12px; --s-4: 16px;
  --s-6: 24px; --s-8: 32px; --s-12: 48px;

  /* Bentuk */
  --r-sm: 10px; --r-md: 16px; --r-lg: 24px; --r-card: 32px; --r-pill: 999px;
  --tap: 56px;              /* tinggi tombol utama */

  /* Bayangan / kedalaman */
  --shadow-press: 0 6px 0 rgb(0 0 0 / .35);   /* tombol "timbul" ala game */
  --shadow-card:  0 20px 40px rgb(0 0 0 / .45);

  /* Gerak */
  --dur-fast: 120ms; --dur-base: 220ms; --dur-flip: 600ms;
  --ease-bounce: cubic-bezier(.34, 1.56, .64, 1);
  --ease-out:    cubic-bezier(.22, 1, .36, 1);
}

[data-theme="light"] {
  --bg: #FFF8F0; --surface-1: #FFFFFF; --surface-2: #F3EEFF;
  --text: #1E1B2E; --text-dim: #5E5880; --border: #E4DDF5;
}

@media (prefers-reduced-motion: reduce) {
  :root { --dur-flip: 0ms; --ease-bounce: linear; }
}
```

### 3.3 Komponen

| Komponen | Varian / state | Catatan |
|---|---|---|
| `Button` | `truth`, `dare`, `accent`, `ghost`; tekan = turun 4 px | Bayangan `--shadow-press` memberi kesan tombol game |
| `CardFlip` | `back` → `truth` / `dare` | Rotasi 3D, `aria-live="polite"` pada teks |
| `PlayerChip` | Avatar bulat (inisial dan warna), state aktif | 8 warna pemain dari palet terpisah |
| `Spinner` | Roda Truth/Dare | Untuk tombol Acak |
| `Sheet` | Bottom sheet | Aturan main, konfirmasi level Berani |
| `Segmented` | Level Santai / Seru / Berani | |
| `Toggle`, `Stepper` | Setelan | |
| `Toast` | Info, update tersedia | |
| `NetChip` | Online / Offline | |

### 3.4 Gaya bahasa UI

- Santai, akrab, singkat: "Giliran kamu, Andi!", "Berani nggak?", "Lewati (sisa 2)".
- Tanpa typo, dan tanpa huruf kapital di setiap kata.
- Teks kartu ditulis sebagai kalimat perintah/tanya yang jelas, dengan panjang maksimal sekitar 90 karakter.

---

## 4. Rencana refaktor bertahap

1. **Fondasi:** setup Vite + TS + Preact + vite-plugin-pwa, `tokens.css`, hapus Materialize dan jQuery.
2. **Engine:** `reducer` + `deck` + tes Vitest; migrasi `source.js` ke `data/packs/*.json` dipisah Truth/Dare dan diberi level (konten disaring).
3. **UI:** layar Home → Setup → Giliran → Kartu → Ringkasan, plus komponen inti.
4. **Polish:** animasi flip, suara, getar, tema terang, aksesibilitas, prompt update PWA.
5. **Konten:** paket kustom (IndexedDB), FAQ dan Tentang dipindah ke sheet.
6. **Online:** room dengan kode 4 huruf di server sendiri, semua perangkat melihat kartu yang sama.
