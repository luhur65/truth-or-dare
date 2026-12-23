import { useEffect } from 'preact/hooks';
import { useRegisterSW } from 'virtual:pwa-register/preact';
import { Button } from './Button';
import styles from './UpdateToast.module.css';

/** Muncul saat versi baru aplikasi siap, atau saat aplikasi pertama kali siap dipakai offline. */
export function UpdateToast() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // Cukup kabar singkat: jangan sampai menutupi tombol di bawah layar. Info versi baru tetap menunggu jawaban.
  useEffect(() => {
    if (!offlineReady) return;
    const t = setTimeout(() => setOfflineReady(false), 3500);
    return () => clearTimeout(t);
  }, [offlineReady]);

  if (!offlineReady && !needRefresh) return null;

  const close = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  return (
    <div class={styles.toast} role="status" aria-live="polite">
      <p>{needRefresh ? 'Versi baru tersedia.' : 'Siap dimainkan offline.'}</p>
      <div class={styles.actions}>
        {needRefresh && (
          <Button variant="accent" size="md" onClick={() => updateServiceWorker(true)}>
            Muat ulang
          </Button>
        )}
        <Button variant="ghost" size="md" onClick={close}>
          Tutup
        </Button>
      </div>
    </div>
  );
}
