import { clubs } from './clubs'
const shapes: Record<string, string> = {
  Manager: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 4V2h8v2M6 17l4-5 3 2 5-6m-4 0h4v4"/><circle cx="7" cy="8" r="1"/>',
  sound: '<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14"/>',
  mute: '<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  controls:
    '<path d="M8 5h8q4 0 5 5l1 6q0 5-4 2l-3-3H9l-3 3q-4 3-4-2l1-6q1-5 5-5Z"/><path d="M6 10h4M8 8v4m7-1h.1M18 9h.1"/>',
  settings:
    '<path d="m10 2-.6 2.4-2.6 1.4-2.3-.6-2 3.5L4 10.5v3L2.5 15.3l2 3.5 2.3-.6 2.6 1.4L10 22h4l.6-2.4 2.6-1.4 2.3.6 2-3.5-1.5-1.8v-3l1.5-1.8-2-3.5-2.3.6-2.6-1.4L14 2Z"/><circle cx="12" cy="12" r="3.5"/>',
  full: '<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  pause: '<path fill="currentColor" d="M6 4h3v16H6zm9 0h3v16h-3z"/>',
  camera: '<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 7-4v12l-7-4"/>',
  arrow: '<path stroke-width="2.6" d="m9 5 7 7-7 7"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  close: '<path d="M5 5l14 14m0-14L5 19"/>',
  Friendly:
    '<circle cx="12" cy="12" r="10"/><path d="m12 7.5 4.25 3.1-1.6 5.1h-5.3l-1.6-5.1zM12 7.5V4m4.2 6.6 3.6-1.2m-5.2 6.3 2 3m-7.2-3-2 3m.4-8.1L4.2 9.4"/><path fill="currentColor" stroke="none" d="m12 7 4.7 3.4-1.8 5.6H9.1l-1.8-5.6ZM4 5l4-2.3 4 1.9 4-1.9L20 5l-4-3H8ZM2 9l3-.2-1 5-2 1zm20 0-3-.2 1 5 2 1zM5 19l2-1 4 3-2 1zm14 0-2-1-4 3 2 1z"/>',
  League:
    '<path d="M12 2c2 1.4 6 2.5 9 2.7v6C21 16 17 20 12 22 7 20 3 16 3 10.7v-6C6 4.5 10 3.4 12 2Z"/><path fill="currentColor" stroke="none" d="m12 6 1.8 3.6 4 .6-2.9 2.7.7 4-3.6-1.8-3.6 1.8.7-4-2.9-2.7 4-.6Z"/>',
  Cup: '<path d="M6 3h12v4q0 8-6 8T6 7Zm0 2H2q0 7 5.2 7M18 5h4q0 7-5.2 7M12 15v4m-5 2h10m-8 0 1-2h4l1 2"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 3l15 9-15 9z"/>',
  stop: '<rect fill="currentColor" x="5" y="5" width="14" height="14" rx="2"/>',
  swap: '<path d="M3 8h17l-5-5m6 13H4l5 5"/>',
}
export const icon = (name: string) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`
export const brand = `<div class="brand"><svg viewBox="0 0 60 40" fill="currentColor"><path d="M0 10h21l-5 6H5zm2 10h12l-2 6H7zm11 10h2l3 5zM36 1a19 19 0 1 0 .1 38A19 19 0 0 0 36 1Z"/><path fill="var(--lagoon)" d="m29 15 11-2 5 9-8 8-10-5zm-9-3 6-7 4 1-6 9zm14-8 8-1 8 7-7 1-4-4zm18 12 1 10-7 7 2-10zM20 24l6 4 7 8-10-4Z"/></svg>MATCHDAY<span>XI</span></div>`
export const emblem: Record<string, string> = {
  hawk: 'M15 39 36 33 60 34 71 30 88 39 73 39 56 54 48 73 47 57 29 69 44 49 23 54 39 42Z',
  tree: 'M50 20 31 44H39L23 61H45V72H55V61H77L61 44H69Z',
  crown: 'M22 33 38 44 50 25 62 44 78 33 70 60H30ZM30 65H70V71H30Z',
  peak: 'M13 64 42 21 55 42 63 31 86 64H73L63 47 55 58 42 39 26 64Z',
  gem: 'M17 38 33 24H67L83 38 50 76ZM33 41 50 65 67 41 50 30Z',
  bolt: 'M49 22 26 53H47L38 78 74 39H54L68 22Z',
  anchor:
    'M45 32h10v32Q68 60 72 46l9 5Q75 71 50 77 25 71 19 51l9-5Q32 60 45 64ZM34 37h32v8H34ZM50 16a10 10 0 1 0 .1 20A10 10 0 1 0 50 16M50 22a4 4 0 1 0 .1 8A4 4 0 1 0 50 22',
  star: 'm50 17 9 21 23 2-18 15 5 21-19-12-19 12 5-21-18-15 23-2Z',
}
export function crest(id: number) {
  const c = clubs[id],
    d = [
      'M6 9 50 2 94 9V50Q92 82 50 98 8 82 6 50Z',
      'M50 2A47 47 0 1 1 49 2Z',
      'M50 2 94 22 88 70 50 98 12 70 6 22Z',
    ][id % 3]
  return `<svg class="crest" viewBox="0 0 100 100" aria-hidden="true"><path d="${d}" fill="${c.shirt}" stroke="#fff" stroke-width="3"/><path d="${d}" transform="translate(6 6) scale(.88)" stroke="${c.trim}" stroke-width="2.8" fill="none"/><path d="${emblem[c.mark]}" fill-rule="evenodd" fill="${c.trim}"/></svg>`
}
