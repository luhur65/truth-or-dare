import styles from './Toggle.module.css';

interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

/** Saklar on/off; memakai checkbox asli dengan role="switch" agar dibaca benar oleh pembaca layar. */
export function Toggle({ label, description, checked, disabled, onChange }: ToggleProps) {
  return (
    <label class={`${styles.row} ${disabled ? styles.disabled : ''}`}>
      <span class={styles.text}>
        <span>{label}</span>
        {description && <span class="hint">{description}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        class={styles.input}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
      <span class={styles.track} aria-hidden="true">
        <span class={styles.thumb} />
      </span>
    </label>
  );
}
