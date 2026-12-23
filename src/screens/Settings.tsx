import { useState } from 'preact/hooks';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { AboutSheet, FaqSheet } from '../components/InfoSheets';
import { Segmented } from '../components/Segmented';
import { Toggle } from '../components/Toggle';
import { TopBar } from '../components/TopBar';
import { cue } from '../feedback';
import { goHome } from '../store/game';
import { onlineEnabled } from '../store/online';
import { canVibrate, hapticsOn, soundOn, themePref, type ThemePref } from '../store/settings';

export function Settings() {
  const [faq, setFaq] = useState(false);
  const [about, setAbout] = useState(false);
  return (
    <main class="screen enter">
      <TopBar title="Setelan" onBack={goHome} backLabel="Kembali ke beranda" />
      <h1 class="sr-only">Setelan</h1>

      <section class="stack" aria-labelledby="feel-title">
        <h2 id="feel-title" class="section-title">Efek</h2>
        <div>
          <Toggle
            label="Suara"
            description="Bunyi saat kartu terbuka dan giliran selesai"
            checked={soundOn.value}
            onChange={(on) => {
              soundOn.value = on;
              if (on) cue('done');
            }}
          />
          <Toggle
            label="Getar"
            description={canVibrate ? 'Getaran singkat di momen penting' : 'Tidak didukung di perangkat ini'}
            checked={hapticsOn.value && canVibrate}
            disabled={!canVibrate}
            onChange={(on) => {
              hapticsOn.value = on;
              if (on) cue('done');
            }}
          />
        </div>
      </section>

      <section class="stack" aria-labelledby="theme-title">
        <h2 id="theme-title" class="section-title">Tema</h2>
        <Segmented<ThemePref>
          label="Tema"
          value={themePref.value}
          onChange={(v) => (themePref.value = v)}
          options={[
            { value: 'dark', label: 'Gelap' },
            { value: 'light', label: 'Terang' },
            { value: 'system', label: 'Ikuti HP' },
          ]}
        />
      </section>

      <section class="stack" aria-labelledby="info-title">
        <h2 id="info-title" class="section-title">Info</h2>
        <div class="row">
          <Button variant="ghost" size="md" block icon={<Icon name="help" size={18} />} onClick={() => setFaq(true)}>
            Tanya jawab
          </Button>
          <Button variant="ghost" size="md" block onClick={() => setAbout(true)}>
            Tentang
          </Button>
        </div>
      </section>

      <p class="hint push-bottom">
        Truth or Dare {__APP_VERSION__} · {onlineEnabled ? 'data tersimpan di perangkat ini, kecuali saat main online.' : 'semua data tersimpan di perangkat ini dan tidak dikirim ke mana pun.'}
      </p>

      <FaqSheet open={faq} onClose={() => setFaq(false)} />
      <AboutSheet open={about} onClose={() => setAbout(false)} />
    </main>
  );
}
