import { Button } from './Button';
import { Sheet } from './Sheet';
import styles from './HowToSheet.module.css';

const STEPS = [
  'Masukkan nama semua pemain, lalu pilih level dan paket kartu.',
  'HP dioper ke pemain yang namanya muncul di layar.',
  'Pemain memilih Truth (jawab jujur), Dare (lakukan tantangan), atau Acak.',
  'Selesaikan kartunya, lalu tekan Selesai. Tidak sanggup? Pakai jatah Lewati.',
  'Oper HP ke pemain berikutnya. Di akhir game ada peringkat dan gelar lucu.',
];

export function HowToSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="Cara main" onClose={onClose}>
      <ol class={styles.steps}>
        {STEPS.map((step, i) => (
          <li key={i}>
            <span class={styles.num} aria-hidden="true">{i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <p class="hint">Main dengan sopan: setiap orang boleh menolak tantangan yang membuatnya tidak nyaman.</p>
      <Button variant="accent" size="md" block onClick={onClose}>
        Siap main
      </Button>
    </Sheet>
  );
}
