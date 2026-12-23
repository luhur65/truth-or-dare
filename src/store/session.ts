import { signal } from '@preact/signals';
import type { Card, Phase } from '../engine';
import { cue } from '../feedback';
import type { RoomEvent } from '../online/protocol';

/** Id kartu yang sedang "diundi" roda Acak; kartunya baru ditampilkan setelah roda berhenti. */
export const spinning = signal<string | null>(null);

/** Suara, getar, dan roda Acak untuk satu aksi. Sama untuk mode satu HP dan mode online. */
export function playEvent(event: RoomEvent, card: Card | null, phase: Phase) {
  spinning.value = null;
  switch (event.type) {
    case 'CHOOSE':
      if (!card) return;
      if (event.choice === 'random') spinning.value = card.id;
      else cue(card.kind);
      return;
    case 'DONE':
    case 'SKIP':
    case 'PASS':
    case 'END':
      cue(phase === 'summary' ? 'finish' : event.type === 'DONE' ? 'done' : 'skip');
      return;
  }
}
