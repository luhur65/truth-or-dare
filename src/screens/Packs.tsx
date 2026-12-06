import { useRef, useState } from 'preact/hooks';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { TopBar } from '../components/TopBar';
import { builtInPacks } from '../data/catalog';
import { countCards, LEVELS, type Pack } from '../engine';
import { cue } from '../feedback';
import { game, goHome, inProgress, view } from '../store/game';
import {
  customPacks,
  deletePack,
  editorTarget,
  exportPack,
  importPack,
  MAX_CUSTOM_PACKS,
} from '../store/packs';
import styles from './Packs.module.css';

const LEVEL_LABEL = { santai: 'Santai', seru: 'Seru', berani: 'Berani' } as const;

type Notice = { kind: 'ok' | 'error'; text: string } | null;

/** Bagikan file lewat menu share HP jika didukung; selain itu unduh sebagai file. */
async function shareOrDownload(pack: Pack) {
  const { filename, json } = exportPack(pack);
  const file = new File([json], filename, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: pack.name });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CountTable({ pack }: { pack: Pack }) {
  const c = countCards(pack);
  return (
    <table class={styles.table}>
      <thead>
        <tr>
          <th scope="col"><span class="sr-only">Level</span></th>
          <th scope="col" class={styles.t}>Truth</th>
          <th scope="col" class={styles.d}>Dare</th>
        </tr>
      </thead>
      <tbody>
        {LEVELS.map((l) => (
          <tr key={l}>
            <th scope="row">{LEVEL_LABEL[l]}</th>
            <td>{c.truth[l]}</td>
            <td>{c.dare[l]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Packs() {
  const [notice, setNotice] = useState<Notice>(null);
  const [toDelete, setToDelete] = useState<Pack | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const custom = customPacks.value;
  const full = custom.length >= MAX_CUSTOM_PACKS;

  const openEditor = (id: string | null) => {
    editorTarget.value = id;
    view.value = 'editor';
  };

  const run = async (task: () => Promise<string>) => {
    try {
      setNotice({ kind: 'ok', text: await task() });
      cue('done');
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : 'Terjadi kesalahan' });
    }
  };

  const onImport = (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 512 * 1024) {
      setNotice({ kind: 'error', text: 'File terlalu besar (maksimal 512 KB)' });
      return;
    }
    void run(async () => {
      const pack = await importPack(await file.text());
      return `Paket "${pack.name}" berhasil diimpor (${pack.cards.length} kartu)`;
    });
  };

  const copyBuiltIn = (p: Pack) =>
    run(async () => {
      const copy = await importPack(exportPack(p).json);
      return `Salinan "${copy.name}" dibuat. Sekarang bisa kamu ubah.`;
    });

  return (
    <main class="screen enter">
      <TopBar title="Paket kartu" onBack={goHome} backLabel="Kembali ke beranda" />
      <h1 class="sr-only">Paket kartu</h1>

      {notice && (
        <p class={`${styles.notice} ${notice.kind === 'error' ? styles.noticeError : ''}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}

      <section class="stack" aria-labelledby="custom-title">
        <div class={styles.head}>
          <h2 id="custom-title" class="section-title">Buatan sendiri</h2>
          <span class="hint">{custom.length}/{MAX_CUSTOM_PACKS}</span>
        </div>

        {custom.length === 0 && (
          <p class="hint">Bikin paket kartu khusus untuk geng, kelas, atau keluargamu. Tersimpan di HP ini dan bisa dibagikan sebagai file.</p>
        )}

        {custom.map((pack) => (
          <article key={pack.id} class={styles.pack} aria-labelledby={`pack-${pack.id}`}>
            <h3 id={`pack-${pack.id}`} class={styles.name}>{pack.name}</h3>
            {pack.description && <p class="hint">{pack.description}</p>}
            <CountTable pack={pack} />
            <div class={styles.actions}>
              <Button variant="ghost" size="md" icon={<Icon name="edit" size={18} />} onClick={() => openEditor(pack.id)}>
                Edit
              </Button>
              <Button variant="ghost" size="md" icon={<Icon name="download" size={18} />} onClick={() => void shareOrDownload(pack)}>
                Bagikan
              </Button>
              <button type="button" class={styles.delete} aria-label={`Hapus paket ${pack.name}`} onClick={() => setToDelete(pack)}>
                <Icon name="trash" size={20} />
              </button>
            </div>
          </article>
        ))}

        <div class="row">
          <Button variant="accent" size="md" block icon={<Icon name="plus" size={18} />} onClick={() => (full ? setNotice({ kind: 'error', text: `Maksimal ${MAX_CUSTOM_PACKS} paket buatan sendiri` }) : openEditor(null))}>
            Buat paket
          </Button>
          <Button variant="ghost" size="md" block icon={<Icon name="upload" size={18} />} onClick={() => fileInput.current?.click()}>
            Impor file
          </Button>
        </div>
        <input ref={fileInput} type="file" accept="application/json,.json" class="sr-only" tabIndex={-1} aria-hidden="true" onChange={onImport} />
      </section>

      <section class="stack" aria-labelledby="builtin-title">
        <h2 id="builtin-title" class="section-title">Bawaan</h2>
        {builtInPacks.map((pack) => (
          <article key={pack.id} class={styles.pack} aria-labelledby={`pack-${pack.id}`}>
            <h3 id={`pack-${pack.id}`} class={styles.name}>{pack.name}</h3>
            <p class="hint">{pack.description}</p>
            <CountTable pack={pack} />
            <div class={styles.actions}>
              <Button variant="ghost" size="md" icon={<Icon name="cards" size={18} />} onClick={() => void copyBuiltIn(pack)}>
                Salin dan ubah
              </Button>
            </div>
          </article>
        ))}
      </section>

      <Sheet open={toDelete !== null} title="Hapus paket?" onClose={() => setToDelete(null)}>
        <p class="hint">
          Paket "{toDelete?.name}" dan {toDelete?.cards.length} kartunya akan dihapus dari HP ini. Ini tidak bisa dibatalkan.
          Simpan dulu lewat Bagikan kalau masih mau dipakai nanti.
        </p>
        {toDelete && inProgress.value && game.value.packs.includes(toDelete.id) && (
          <p class="error">Paket ini sedang dipakai di game yang berjalan. Kartunya akan hilang dari game itu.</p>
        )}
        <div class="row">
          <Button variant="ghost" size="md" block onClick={() => setToDelete(null)}>
            Batal
          </Button>
          <Button
            variant="dare"
            size="md"
            block
            onClick={() => {
              const p = toDelete;
              setToDelete(null);
              if (p) void run(async () => (await deletePack(p.id), `Paket "${p.name}" dihapus`));
            }}
          >
            Hapus
          </Button>
        </div>
      </Sheet>
    </main>
  );
}
