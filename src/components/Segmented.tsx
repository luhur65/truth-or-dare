import styles from './Segmented.module.css';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}

/** Pilihan tunggal berbentuk pil, memakai radio button asli agar bisa dipakai dengan keyboard. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <fieldset class={styles.group}>
      <legend class="sr-only">{label}</legend>
      {options.map((o) => (
        <label key={o.value} class={`${styles.option} ${o.value === value ? styles.active : ''}`}>
          <input
            type="radio"
            class="sr-only"
            name={label}
            value={o.value}
            checked={o.value === value}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
