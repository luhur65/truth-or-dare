import { useEffect, useState } from 'preact/hooks';
import type { Kind } from '../engine';
import { cue } from '../feedback';
import styles from './Spinner.module.css';

/** Jeda antar-ganti yang makin lama makin pelan (seperti roda yang melambat), total sekitar 1,3 detik. */
function delays(): number[] {
  const out: number[] = [];
  let d = 45;
  let total = 0;
  while (total < 1300) {
    out.push(d);
    total += d;
    d *= 1.17;
  }
  return out;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Bergantian Truth/Dare lalu berhenti tepat di `target` (hasil yang sudah diundi engine). */
export function Spinner({ target, onDone }: { target: Kind; onDone: () => void }) {
  const steps = delays();
  const other: Kind = target === 'truth' ? 'dare' : 'truth';
  // Mulai dari jenis yang membuat langkah terakhir jatuh di target.
  const startKind: Kind = steps.length % 2 === 0 ? target : other;
  const [kind, setKind] = useState<Kind>(startKind);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reducedMotion()) {
      onDone();
      return;
    }
    if (step >= steps.length) {
      const t = setTimeout(onDone, 350);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setKind((k) => (k === 'truth' ? 'dare' : 'truth'));
      setStep((s) => s + 1);
      cue('tick');
    }, steps[step]);
    return () => clearTimeout(t);
  }, [step]);

  const landed = step >= steps.length;

  return (
    <div class={styles.wrap} role="status" aria-label="Mengacak Truth atau Dare">
      <div key={step} class={`${styles.pill} ${styles[kind]} ${landed ? styles.landed : ''}`} aria-hidden="true">
        {kind === 'truth' ? 'Truth' : 'Dare'}
      </div>
    </div>
  );
}
