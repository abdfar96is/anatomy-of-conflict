// What a panel whose code loads on demand could not see for itself before it existed: whether the reader's last
// input was the keyboard, and what held the focus when the first record was selected. The file panel starts from
// these, so the first file opened moves and returns focus exactly as every later one does.

import { useAtlas } from './store';

export const opener = { keyboard: false, active: null as Element | null };

export function trackOpener(): () => void {
  const onKey = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey) opener.keyboard = true; };
  const onPointer = () => { opener.keyboard = false; };
  addEventListener('keydown', onKey, true);
  addEventListener('pointerdown', onPointer, true);
  // runs inside the state change, before React renders it
  const off = useAtlas.subscribe((s, p) => { if (s.selection && !p.selection) opener.active = document.activeElement; });
  return () => { removeEventListener('keydown', onKey, true); removeEventListener('pointerdown', onPointer, true); off(); };
}
