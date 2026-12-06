import { computed, effect, signal, type Signal } from '@preact/signals';

export type ThemePref = 'system' | 'dark' | 'light';
export type Theme = 'dark' | 'light';

/** Signal yang otomatis disimpan ke localStorage. */
function persisted<T>(key: string, fallback: T, valid: (v: unknown) => v is T): Signal<T> {
  let initial = fallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = raw; // format lama: teks biasa, misalnya tema "light"
      }
      if (valid(parsed)) initial = parsed;
    }
  } catch {
    /* nilai lama tidak valid: pakai default */
  }
  const s = signal<T>(initial);
  effect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(s.value));
    } catch {
      /* mode privat: abaikan */
    }
  });
  return s;
}

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isThemePref = (v: unknown): v is ThemePref => v === 'system' || v === 'dark' || v === 'light';

export const themePref = persisted<ThemePref>('tod:theme', 'dark', isThemePref);
export const soundOn = persisted('tod:sound', true, isBool);
export const hapticsOn = persisted('tod:haptics', true, isBool);

const media = window.matchMedia('(prefers-color-scheme: light)');
const systemLight = signal(media.matches);
media.addEventListener('change', (e) => (systemLight.value = e.matches));

export const theme = computed<Theme>(() =>
  themePref.value === 'system' ? (systemLight.value ? 'light' : 'dark') : themePref.value,
);

export const canVibrate = typeof navigator.vibrate === 'function';

export function toggleTheme() {
  themePref.value = theme.value === 'dark' ? 'light' : 'dark';
}

/** Sinkronkan tema ke <html data-theme> dan <meta theme-color>. */
export function applyTheme() {
  effect(() => {
    const t = theme.value;
    document.documentElement.dataset.theme = t;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', t === 'dark' ? '#14121F' : '#FFF8F0');
  });
}
