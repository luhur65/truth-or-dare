import { useState } from 'preact/hooks';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { Sheet } from '../components/Sheet';
import { TopBar } from '../components/TopBar';
import type { Kind, Level } from '../engine';
import { cue } from '../feedback';
import { view } from '../store/game';
import {
  customPacks,
  draftProblem,
  editorTarget,
  MAX_CARDS,
  PACK_DESC_MAX,
  PACK_NAME_MAX,
  packToDraft,
  savePack,
  TEXT_MAX,
  type Draft,
} from '../store/packs';
import styles from './Editor.module.css';

const LEVEL_LABEL = { santai: 'Santai', seru: 'Seru', berani: 'Berani' } as const;

function initialDraft(): Draft {
  const pack = customPacks.value.find((p) => p.id === editorTarget.value);
  return pack ? packToDraft(pack) : { name: '', description: '', cards: [] };
}

export function Editor() {
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [dirty, setDirty] = useState(false);
  const [kind, setKind] = useState<Kind>('truth');
  const [level, setLevel] = useState<Level>('santai');
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [cardError, setCardError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const isNew = !draft.id;
  const update = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setSaveError('');
  };

  const leave = () => {
    editorTarget.value = null;
    view.value = 'packs';
  };

  const resetForm = () => {
    setText('');
    setEditing(null);
    setCardError('');
  };

  const submitCard = (e: Event) => {
    e.preventDefault();
    const t = text.replace(/\s+/g, ' ').trim();
    if (!t) return setCardError('Tulis pertanyaan atau tantangannya dulu');
    if (editing === null && draft.cards.length >= MAX_CARDS) return setCardError(`Maksimal ${MAX_CARDS} kartu`);
    const cards = draft.cards.slice();
    if (editing === null) cards.unshift({ kind, level, text: t });
    else cards[editing] = { ...cards[editing], kind, level, text: t };
    update({ cards });
    resetForm();
  };

  const editCard = (i: number) => {
    const c = draft.cards[i];
    setKind(c.kind);
    setLevel(c.level);
    setText(c.text);
    setEditing(i);
    setCardError('');
    document.getElementById('card-text')?.focus();
  };

  const removeCard = (i: number) => {
    update({ cards: draft.cards.filter((_, j) => j !== i) });
    if (editing === i) resetForm();
    else if (editing !== null && editing > i) setEditing(editing - 1);
  };

  const save = async () => {
    const problem = draftProblem(draft);
    if (problem) return setSaveError(problem);
    setSaving(true);
    try {
      await savePack(draft);
      cue('done');
      leave();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  const truths = draft.cards.filter((c) => c.kind === 'truth').length;

  return (
    <main class="screen enter">
      <TopBar
        title={isNew ? 'Paket baru' : 'Edit paket'}
        onBack={() => (dirty ? setConfirmLeave(true) : leave())}
        backLabel="Kembali ke daftar paket"
      />
      <h1 class="sr-only">{isNew ? 'Paket baru' : `Edit paket ${draft.name}`}</h1>

      <section class="stack" aria-labelledby="info-title">
        <h2 id="info-title" class="section-title">Info paket</h2>
        <label class={styles.field}>
          <span>Nama</span>
          <input
            class={styles.input}
            value={draft.name}
            maxLength={PACK_NAME_MAX}
            placeholder="Contoh: Geng Kos Melati"
            onInput={(e) => update({ name: e.currentTarget.value })}
          />
        </label>
        <label class={styles.field}>
          <span>Deskripsi <span class="hint">(opsional)</span></span>
          <input
            class={styles.input}
            value={draft.description}
            maxLength={PACK_DESC_MAX}
            placeholder="Untuk siapa paket ini?"
            onInput={(e) => update({ description: e.currentTarget.value })}
          />
        </label>
      </section>

      <section class="stack" aria-labelledby="card-form-title">
        <h2 id="card-form-title" class="section-title">{editing === null ? 'Tambah kartu' : 'Ubah kartu'}</h2>
        <form class="stack" onSubmit={submitCard}>
          <Segmented
            label="Jenis kartu"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'truth', label: 'Truth' },
              { value: 'dare', label: 'Dare' },
            ]}
          />
          <Segmented
            label="Level kartu"
            value={level}
            onChange={setLevel}
            options={[
              { value: 'santai', label: 'Santai' },
              { value: 'seru', label: 'Seru' },
              { value: 'berani', label: 'Berani' },
            ]}
          />
          <label class={styles.field}>
            <span class="sr-only">Teks kartu</span>
            <textarea
              id="card-text"
              class={`${styles.input} ${styles.textarea} ${kind === 'truth' ? styles.truthEdge : styles.dareEdge}`}
              value={text}
              maxLength={TEXT_MAX}
              rows={3}
              placeholder={kind === 'truth' ? 'Apa hal paling lucu yang pernah kamu alami?' : 'Tirukan suara hewan pilihan pemain di kirimu.'}
              aria-invalid={cardError ? true : undefined}
              onInput={(e) => {
                setText(e.currentTarget.value);
                if (cardError) setCardError('');
              }}
            />
            <span class={`hint ${styles.counter}`}>{text.length}/{TEXT_MAX}</span>
          </label>
          {cardError && <p class="error" role="alert">{cardError}</p>}
          <div class="row">
            {editing !== null && (
              <Button variant="ghost" size="md" block onClick={resetForm}>
                Batal ubah
              </Button>
            )}
            <Button type="submit" variant={kind} size="md" block icon={<Icon name={editing === null ? 'plus' : 'check'} size={18} />}>
              {editing === null ? 'Tambah kartu' : 'Simpan kartu'}
            </Button>
          </div>
        </form>
      </section>

      <section class="stack" aria-labelledby="cards-title">
        <div class={styles.head}>
          <h2 id="cards-title" class="section-title">Kartu</h2>
          <span class="hint">
            {truths} truth · {draft.cards.length - truths} dare
          </span>
        </div>
        {draft.cards.length === 0 ? (
          <p class="hint">Belum ada kartu. Tambahkan lewat formulir di atas.</p>
        ) : (
          <ul class={styles.cards}>
            {draft.cards.map((c, i) => (
              <li key={c.id ?? `${i}-${c.text}`} class={`${styles.card} ${styles[c.kind]} ${editing === i ? styles.editing : ''}`}>
                <div class={styles.cardBody}>
                  <span class={styles.badge}>
                    {c.kind === 'truth' ? 'Truth' : 'Dare'} · {LEVEL_LABEL[c.level]}
                  </span>
                  <p>{c.text}</p>
                </div>
                <button type="button" class={styles.mini} aria-label={`Ubah kartu: ${c.text}`} onClick={() => editCard(i)}>
                  <Icon name="edit" size={18} />
                </button>
                <button type="button" class={styles.mini} aria-label={`Hapus kartu: ${c.text}`} onClick={() => removeCard(i)}>
                  <Icon name="x" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div class={`stack ${styles.footer}`}>
        {saveError && <p class="error" role="alert">{saveError}</p>}
        <Button variant="accent" block icon={<Icon name="check" />} onClick={save} disabled={saving}>
          {saving ? 'Menyimpan…' : 'Simpan paket'}
        </Button>
      </div>

      <Sheet open={confirmLeave} title="Buang perubahan?" onClose={() => setConfirmLeave(false)}>
        <p class="hint">Perubahan di paket ini belum disimpan.</p>
        <div class="row">
          <Button variant="ghost" size="md" block onClick={() => setConfirmLeave(false)}>
            Lanjut edit
          </Button>
          <Button variant="dare" size="md" block onClick={leave}>
            Buang
          </Button>
        </div>
      </Sheet>
    </main>
  );
}
