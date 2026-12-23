import { Button } from './Button';
import { onlineEnabled } from '../store/online';
import { Sheet } from './Sheet';
import styles from './InfoSheets.module.css';

const FAQ: [string, string][] = [
  ...(onlineEnabled
    ? ([
        [
          'Bagaimana cara main dari HP masing-masing?',
          'Pilih Main online, buat room, lalu bagikan kode atau tautannya. Mode ini butuh internet; mode satu HP tetap bisa dimainkan offline.',
        ],
      ] as [string, string][])
    : []),
  [
    'Apa itu Truth or Dare?',
    'Permainan giliran: setiap pemain memilih Truth (menjawab pertanyaan dengan jujur) atau Dare (melakukan tantangan).',
  ],
  [
    'Bisa dimainkan tanpa internet?',
    'Bisa. Setelah dibuka sekali, aplikasi tersimpan di HP. Pasang ke layar utama lewat menu browser "Tambahkan ke layar utama" supaya terasa seperti aplikasi biasa.',
  ],
  [
    'Bagaimana kalau tantangannya bikin tidak nyaman?',
    'Pakai tombol Lewati, atau main di level Santai. Tidak ada yang wajib, dan setiap orang boleh menolak.',
  ],
  [
    'Skornya untuk apa?',
    'Hanya untuk seru-seruan di layar ringkasan. Yang penting semua orang menikmati permainannya.',
  ],
  [
    'Paket buatan sendiri tersimpan di mana?',
    'Di HP ini. Isinya hanya dikirim ke server kalau kamu memakainya di room online. Pakai tombol Bagikan di layar Paket untuk menyimpan cadangan atau mengirimnya ke teman.',
  ],
];

export function FaqSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="Tanya jawab" onClose={onClose}>
      <div class={styles.faq}>
        {FAQ.map(([q, a]) => (
          <details key={q} class={styles.item}>
            <summary>{q}</summary>
            <p class="hint">{a}</p>
          </details>
        ))}
      </div>
      <Button variant="ghost" size="md" block onClick={onClose}>
        Tutup
      </Button>
    </Sheet>
  );
}

export function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="Tentang" onClose={onClose}>
      <dl class={styles.about}>
        <div>
          <dt>Versi</dt>
          <dd>{__APP_VERSION__}</dd>
        </div>
        <div>
          <dt>Dibuat dengan</dt>
          <dd>Preact, Vite, dan TypeScript</dd>
        </div>
        <div>
          <dt>Versi awal</dt>
          <dd>@luhur65</dd>
        </div>
        <div>
          <dt>Privasi</dt>
          <dd>
            Data tersimpan di perangkat ini.
            {onlineEnabled && ' Saat main online, nama, skor, dan paket yang dipakai lewat server room dan dihapus saat room ditutup.'}
          </dd>
        </div>
      </dl>
      <Button variant="ghost" size="md" block onClick={onClose}>
        Tutup
      </Button>
    </Sheet>
  );
}
