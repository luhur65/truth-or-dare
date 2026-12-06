import { Icon } from './Icon';
import styles from './Stepper.module.css';

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

export function Stepper({ label, value, min, max, onChange }: StepperProps) {
  return (
    <div class={styles.stepper} role="group" aria-label={label}>
      <button type="button" class={styles.btn} aria-label={`Kurangi ${label}`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}>
        <Icon name="minus" size={18} />
      </button>
      <output class={styles.value} aria-live="polite">{value}</output>
      <button type="button" class={styles.btn} aria-label={`Tambah ${label}`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}
