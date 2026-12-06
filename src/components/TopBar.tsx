import type { ComponentChildren } from 'preact';
import { Icon, type IconName } from './Icon';
import styles from './TopBar.module.css';

interface TopBarProps {
  title?: ComponentChildren;
  onBack?: () => void;
  backLabel?: string;
  action?: { icon: IconName; label: string; onClick: () => void };
}

export function TopBar({ title, onBack, backLabel = 'Kembali', action }: TopBarProps) {
  return (
    <header class={styles.bar}>
      {onBack ? (
        <IconButton icon="back" label={backLabel} onClick={onBack} />
      ) : (
        <span class={styles.spacer} />
      )}
      <div class={styles.title}>{title}</div>
      {action ? <IconButton {...action} /> : <span class={styles.spacer} />}
    </header>
  );
}

export function IconButton({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" class={styles.iconBtn} onClick={onClick} aria-label={label} title={label}>
      <Icon name={icon} />
    </button>
  );
}
