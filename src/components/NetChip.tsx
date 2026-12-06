import { isOnline } from '../store/network';
import styles from './NetChip.module.css';

export function NetChip() {
  const online = isOnline.value;
  return (
    <span class={`${styles.chip} ${online ? styles.on : styles.off}`} role="status">
      <span class={styles.dot} aria-hidden="true" />
      {online ? 'Online' : 'Offline · tetap bisa main'}
    </span>
  );
}
