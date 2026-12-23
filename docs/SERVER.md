# Server room (mode online)

Server kecil Node.js + WebSocket yang mempertemukan HP para pemain. Aturan mainnya memakai engine yang sama
dengan aplikasi (`src/engine`), dan semua keputusan diambil di server.

- Room hanya ada di memori: tanpa database, dan hilang kalau server dimulai ulang.
- Room kosong dihapus setelah 10 menit, room yang menganggur setelah 3 jam.
- Host yang terputus lebih dari 30 detik otomatis digantikan pemain lain.

## Mencoba di komputer sendiri

```bash
npm run dev:server   # server room di ws://localhost:8787
npm run dev          # di terminal lain; otomatis memakai server di atas
```

## Memasang di VPS

Server yang dipakai situs publik: `wss://games.karaya.site/tod/ws` → PM2 `truthordare-server` (port lokal 3093).
Kebutuhan: Node.js 20 atau lebih baru, PM2, dan nginx dengan HTTPS. HTTPS wajib, karena halaman HTTPS seperti
GitHub Pages hanya boleh membuka sambungan `wss://`.

1. Bundel di komputer sendiri. Hasilnya satu berkas `dist-server/server.mjs`, tanpa `node_modules`:
   ```bash
   npm run build:server
   ```
2. Salin `dist-server/server.mjs` dan [ecosystem.config.cjs](../server/deploy/ecosystem.config.cjs) ke satu folder di VPS,
   lalu di folder itu jalankan `pm2 start ecosystem.config.cjs && pm2 save`.
   Cek di VPS: `curl http://127.0.0.1:3093/healthz` harus menjawab `ok`.
3. Sisipkan [blok location ini](../server/deploy/nginx-location.conf) ke konfigurasi situs nginx,
   lalu `sudo nginx -t && sudo systemctl reload nginx`.
4. Isi alamatnya di `VITE_ROOM_SERVER` pada [workflow deploy](../.github/workflows/deploy.yml), atau timpa lewat variabel
   repo bernama sama di **Settings → Secrets and variables → Actions → Variables**.

**Memperbarui server:** salin `server.mjs` yang baru, lalu `pm2 restart truthordare-server`. Room yang sedang berjalan akan tertutup.

Kalau aplikasi dibangun tanpa `VITE_ROOM_SERVER`, tombol **Main online** tidak ditampilkan.

## Pengaturan (environment)

| Variabel | Bawaan | Arti |
|---|---|---|
| `HOST` | `127.0.0.1` | Alamat yang didengarkan. Biarkan lokal kalau memakai nginx. |
| `PORT` | `8787` | Port server |
| `ALLOWED_ORIGINS` | localhost | Situs yang boleh tersambung, dipisah koma |
| `TRUST_PROXY` | kosong | Isi `1` **hanya** kalau di belakang nginx, supaya batas per IP memakai IP asli pemain (`X-Real-IP`) |
