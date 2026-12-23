import { useState } from 'preact/hooks';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { GameOptions, type PackOption } from '../components/GameOptions';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { TopBar } from '../components/TopBar';
import { currentPlayer, MAX_PLAYERS, NAME_MAX, poolFor } from '../engine';
import { cleanCode, CODE_LENGTH, type RoomView } from '../online/protocol';
import { goHome } from '../store/game';
import { createRoom, inviteCode, inviteLink, joinRoom, leaveRoom, myId, onlineError, room, sendAction, status } from '../store/online';
import { allPacks, catalog } from '../store/packs';
import { PlayScreen } from './Play';
import { SummaryScreen } from './Summary';
import setup from './Setup.module.css';
import styles from './Online.module.css';

const NAME_KEY = 'tod:name';
const LEVEL_LABEL = { santai: 'Santai', seru: 'Seru', berani: 'Berani' } as const;

export function Online() {
  const r = room.value;
  if (!r) return status.value === 'reconnecting' ? <Restoring /> : <Entrance />;
  switch (r.state.phase) {
    case 'setup':
      return <Lobby room={r} />;
    case 'summary':
      return <OnlineSummary room={r} />;
    default:
      return <OnlinePlay room={r} />;
  }
}

function ConnectionBanner() {
  if (status.value !== 'reconnecting') return null;
  return (
    <p class={styles.banner} role="status">
      Sambungan terputus. Menyambung ulang…
    </p>
  );
}

function ErrorText() {
  return onlineError.value ? <p class="error" role="alert">{onlineError.value}</p> : null;
}

function Restoring() {
  return (
    <main class="screen">
      <TopBar title="Main online" onBack={goHome} />
      <h1 class="sr-only">Main online</h1>
      <p class={styles.center} role="status">Masuk kembali ke room…</p>
      <Button variant="ghost" size="md" block onClick={leaveRoom}>
        Batal
      </Button>
    </main>
  );
}

function readName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function Entrance() {
  const [name, setName] = useState(readName);
  const [code, setCode] = useState(inviteCode.value);
  const [problem, setProblem] = useState('');
  const busy = status.value === 'connecting';
  const invited = inviteCode.value !== '';

  const enter = (joining: boolean) => {
    if (busy) return;
    const n = name.trim();
    if (!n) return setProblem('Nama belum diisi');
    if (joining && code.length !== CODE_LENGTH) return setProblem(`Kode room terdiri dari ${CODE_LENGTH} huruf atau angka`);
    setProblem('');
    try {
      localStorage.setItem(NAME_KEY, n);
    } catch {
      /* mode privat */
    }
    if (joining) joinRoom(code, n);
    else createRoom(n);
  };

  const edited = () => {
    setProblem('');
    onlineError.value = '';
  };

  return (
    <main class="screen enter">
      <TopBar title="Main online" onBack={goHome} backLabel="Kembali ke beranda" />
      <h1 class="sr-only">Main online</h1>
      <p class="hint">Setiap pemain memakai HP sendiri. Satu orang membuat room, yang lain masuk dengan kodenya.</p>

      <label class={styles.field}>
        Nama kamu
        <input
          class={setup.input}
          value={name}
          maxLength={NAME_MAX}
          placeholder="Nama panggilanmu"
          autocomplete="nickname"
          onInput={(e) => {
            setName(e.currentTarget.value);
            edited();
          }}
        />
      </label>

      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault();
          enter(true);
        }}
      >
        <label class={styles.field}>
          Kode room
          <input
            class={`${setup.input} ${styles.code}`}
            value={code}
            placeholder="ABCD"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck={false}
            enterKeyHint="go"
            onInput={(e) => {
              const next = cleanCode(e.currentTarget.value);
              e.currentTarget.value = next;
              setCode(next);
              edited();
            }}
          />
        </label>
        {problem ? <p class="error" role="alert">{problem}</p> : <ErrorText />}
        <Button type="submit" variant={invited ? 'accent' : 'truth'} block icon={<Icon name="users" />}>
          {busy ? 'Menghubungkan…' : 'Gabung room'}
        </Button>
      </form>

      <div class="stack push-bottom">
        <p class={`hint ${styles.or}`}>atau</p>
        <Button variant={invited ? 'ghost' : 'accent'} block icon={<Icon name="plus" />} onClick={() => enter(false)}>
          Buat room baru
        </Button>
      </div>
    </main>
  );
}

function LeaveButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="md" block onClick={() => setOpen(true)}>
        Keluar room
      </Button>
      <Sheet open={open} title="Keluar dari room?" onClose={() => setOpen(false)}>
        <p class="hint">Kamu perlu kode room untuk masuk lagi, dan hanya bisa masuk saat game belum dimulai.</p>
        <div class="row">
          <Button variant="ghost" size="md" block onClick={() => setOpen(false)}>
            Batal
          </Button>
          <Button variant="dare" size="md" block onClick={leaveRoom}>
            Keluar
          </Button>
        </div>
      </Sheet>
    </>
  );
}

function Lobby({ room: r }: { room: RoomView }) {
  const [copied, setCopied] = useState('');
  const isHost = r.hostId === myId.value;
  const { state: s } = r;

  const invite = async () => {
    const url = inviteLink(r.code);
    const text = `Main Truth or Dare bareng yuk! Kode room: ${r.code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Truth or Dare', text, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied('Undangan disalin. Tempel di chat temanmu.');
    } catch {
      setCopied(`Bagikan tautan ini: ${url}`);
    }
  };

  const mine: PackOption[] = allPacks.value.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    truth: poolFor(catalog.value, [p.id], s.level, 'truth').length,
    dare: poolFor(catalog.value, [p.id], s.level, 'dare').length,
  }));
  // Paket milik host sebelumnya tidak ada di HP ini, tapi tetap bisa dimatikan.
  const others = r.packs
    .filter((p) => !mine.some((m) => m.id === p.id))
    .map((p) => ({ ...p, description: 'Paket buatan pemain lain' }));

  return (
    <main class="screen enter">
      <TopBar title="Lobi" onBack={goHome} backLabel="Ke beranda (tetap di room)" />
      <h1 class="sr-only">Lobi room {r.code}</h1>
      <ConnectionBanner />

      <section class={styles.ticket}>
        <p class="hint">Kode room</p>
        <p class={styles.bigCode} aria-label={r.code.split('').join(' ')}>{r.code}</p>
        <Button variant="truth" size="md" block icon={<Icon name="upload" size={18} />} onClick={() => void invite()}>
          Undang teman
        </Button>
        {copied && <p class={`hint ${styles.wrap}`} role="status">{copied}</p>}
      </section>

      <section class="stack" aria-labelledby="room-players">
        <div class={setup.head}>
          <h2 id="room-players" class="section-title">Pemain</h2>
          <span class="hint">{s.players.length}/{MAX_PLAYERS}</span>
        </div>
        <ol class={setup.players}>
          {s.players.map((p) => (
            <li key={p.id} class={setup.player}>
              <Avatar player={p} size={36} />
              <span class={setup.name}>
                {p.name}
                {p.id === myId.value && <span class="hint"> (kamu)</span>}
              </span>
              {!r.online.includes(p.id) && <span class="hint">terputus</span>}
              {p.id === r.hostId ? (
                <span class={styles.host}>Host</span>
              ) : (
                isHost && (
                  <button type="button" class={setup.mini} aria-label={`Keluarkan ${p.name}`} onClick={() => sendAction({ type: 'REMOVE_PLAYER', id: p.id })}>
                    <Icon name="x" size={18} />
                  </button>
                )
              )}
            </li>
          ))}
        </ol>
      </section>

      {isHost ? (
        <GameOptions state={s} packs={[...mine, ...others]} dispatch={sendAction} />
      ) : (
        <section class="stack" aria-labelledby="room-options">
          <h2 id="room-options" class="section-title">Pilihan host</h2>
          <dl class={styles.options}>
            <div><dt>Level</dt><dd>{LEVEL_LABEL[s.level]}</dd></div>
            <div><dt>Paket</dt><dd>{r.packs.map((p) => p.name).join(', ') || 'Belum dipilih'}</dd></div>
            <div><dt>Ronde</dt><dd>{s.rules.rounds ?? 'Bebas'}</dd></div>
            <div><dt>Jatah lewati</dt><dd>{s.rules.skipsAllowed}</dd></div>
          </dl>
        </section>
      )}

      <LeaveButton />

      <div class={`stack ${setup.footer}`}>
        <ErrorText />
        {isHost ? (
          <>
            {r.problem && <p class="hint">{r.problem}</p>}
            <Button variant="accent" block icon={<Icon name="play" />} onClick={() => sendAction({ type: 'START' })}>
              Mulai
            </Button>
          </>
        ) : (
          <p class={styles.center} role="status">Menunggu host memulai game…</p>
        )}
      </div>
    </main>
  );
}

function OnlinePlay({ room: r }: { room: RoomView }) {
  const player = currentPlayer(r.state);
  if (!player) return null;
  const isHost = r.hostId === myId.value;
  const myTurn = player.id === myId.value;
  const connected = r.online.includes(player.id);

  return (
    <PlayScreen
      state={r.state}
      card={r.card}
      act={sendAction}
      canEnd={isHost}
      backLabel="Ke beranda (tetap di room)"
      banner={<ConnectionBanner />}
      waiting={
        myTurn ? undefined : (
          <>
            <p class={styles.center} role="status">
              {connected ? `Menunggu ${player.name}…` : `${player.name} sedang terputus`}
            </p>
            {isHost && (
              <Button variant="ghost" size="md" block icon={<Icon name="skip" size={18} />} onClick={() => sendAction({ type: 'PASS', player: player.id })}>
                Lompati giliran {player.name}
              </Button>
            )}
          </>
        )
      }
    />
  );
}

function OnlineSummary({ room: r }: { room: RoomView }) {
  const isHost = r.hostId === myId.value;
  return (
    <SummaryScreen
      state={r.state}
      backLabel="Ke beranda (tetap di room)"
      banner={<ConnectionBanner />}
      actions={
        <>
          {isHost ? (
            <Button variant="accent" block icon={<Icon name="refresh" />} onClick={() => sendAction({ type: 'PLAY_AGAIN' })}>
              Kembali ke lobi
            </Button>
          ) : (
            <p class={styles.center} role="status">Menunggu host memulai game berikutnya…</p>
          )}
          <LeaveButton />
        </>
      }
    />
  );
}
