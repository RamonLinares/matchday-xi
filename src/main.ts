import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow/latin-900-italic.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/anton/latin-400.css'
import './styles.css'
import './manager.css'
import {
  autoPick,
  blocked,
  budgets,
  fee,
  finishFixture,
  isCareer,
  lineup,
  newCareer,
  nextSeason,
  sale,
  simulateFixture,
  swapPlayers,
  trade,
  trading,
  type Career,
  type Shape,
} from './career'
import { dealReview, Office, office } from './career-ui'
import { icon, brand, crest } from './art'
import { clubs, numbers, generate, advance, standings, stages, type Mode, type Competition } from './clubs'
import { attributes, ratings, roles } from './skills'
import { Match, clamp, type Input, type Action, type Player, type PlayStyle } from './match'
import { Controllers, keyboardAction, keyboardMotion, type Pad } from './controllers'
import { padMenu } from './pad-menu'
import { Broadcast } from './audio'
import { View, cameras } from './view'
import { idleSeconds } from './highlights'
import { Showcase } from './showcase'

const $ = (s: string) => document.querySelector<HTMLElement>(s)!
const app = $('#app'),
  dialog = $('#dialog') as HTMLDialogElement
const modes: Mode[] = ['Friendly', 'League', 'Cup', 'Manager']
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('mx-' + key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}
let storageFailed = false
function save(key: string, value: unknown) {
  try {
    localStorage.setItem('mx-' + key, JSON.stringify(value))
    return true
  } catch {
    storageFailed = true
    return false
  }
}
const defaults = { muted: false, crowd: 83, effects: 90, music: 45, camera: 0, duration: 120, level: 1 }
const prefs = { ...defaults, ...read('options', defaults) }
const audio = new Broadcast(prefs)
const showcase = new Showcase(audio)
let idleTime = 0
let autoShow = true
let wakeOnMove = false
let pointerWake: { x: number; y: number; time: number } | undefined
let waitForPadRelease = false
let lastMusic = prefs.music || defaults.music
let screen = 'home',
  mode: Mode = 'Friendly',
  user = 0,
  cpu = 1,
  highlight = 0
let comp: Competition | undefined, match: Match | undefined, view: View | undefined
let panel = '',
  previous = '',
  preview = false,
  paused = false,
  roundPage = 0
const campaigns: Record<string, Competition | null> = { League: read('League', null), Cup: read('Cup', null) }
let career: Career | undefined
let invalidCareer = false,
  savedCareer = true,
  budget = 60
let desk = new Office()
try {
  const raw = localStorage.getItem('mx-Manager')
  if (raw !== null) {
    const value = JSON.parse(raw)
    if (isCareer(value)) career = value
    else invalidCareer = true
  }
} catch (error) {
  invalidCareer = error instanceof SyntaxError
  savedCareer = false
}
function storeCareer() {
  savedCareer = save('Manager', career)
  if (savedCareer) invalidCareer = false
}
const inputs: Input[] = Array.from({ length: 2 }, () => ({
  x: 0,
  z: 0,
  run: false,
  actions: new Set<Action>(),
}))
const pads = new Controllers()
const styles: Record<Mode, PlayStyle> = { Friendly: 'solo', League: 'solo', Cup: 'solo', Manager: 'solo' }
let connectionNote = ''
const local = () => styles[mode] !== 'solo'
const coop = () => styles[mode] === 'coop'
// A lone pad gets its own side. With zero or two pads, keyboard halves stay separate.
function keyboardSide() {
  if (!local()) return 0
  if (pads.count !== 1) return -1
  return pads.forSide(0, true) ? 1 : 0
}
const touchSide = () => Math.max(0, keyboardSide())
function deviceName(s: number) {
  const pad = pads.forSide(s, local())
  if (pad) return pad.label
  return keyboardSide() >= 0 ? 'Keyboard' : s ? 'Arrow keys' : 'WASD'
}
function deviceHint(s: number) {
  const pad = pads.forSide(s, local())
  if (pad) return pad.glyphs[0] + ' pass · ' + pad.glyphs[1] + ' shoot · ' + pad.glyphs[3] + ' Fantasy'
  return s && keyboardSide() < 0 ? 'J pass · K shoot · I Fantasy' : 'X pass · Space shoot · V Fantasy'
}
function deviceSummary() {
  const pad = pads.first
  if (pads.unavailable) return 'Gamepads unavailable in this browser. Use the keyboard or touch controls.'
  if (!pad) return 'Press any gamepad button to connect.'
  return (
    (pads.count > 1 ? '2 controllers' : pad.label) +
    ' connected · ' +
    pad.glyphs[0] +
    ' select · ' +
    pad.glyphs[1] +
    ' back'
  )
}
function assignments() {
  if (!local()) return '<div class="device-status">' + icon('controls') + deviceSummary() + '</div>'
  return `<div class="seats">${[0, 1].map((s) => `<div><strong><b>P${s + 1}</b> ${deviceName(s)}</strong><small>${deviceHint(s)}</small></div>`).join('')}</div>`
}
const keys = new Set<string>()
let stickX = 0,
  stickZ = 0,
  sprint = false
const btn = (a: string, i: string, label: string) =>
  `<button class="tool" data-act="${a}" title="${label}" aria-label="${label}">${icon(i)}</button>`
const soundButton = () => btn('sound', prefs.muted ? 'mute' : 'sound', prefs.muted ? 'Unmute' : 'Mute')
function header() {
  return `<header>${brand}<div class="tools">${soundButton()}${btn('settings', 'settings', 'Settings')}${btn('full', 'full', 'Fullscreen')}</div></header>`
}
const primary = (a: string, title: string) =>
  `<button class="primary" data-act="${a}">${title} ${icon('arrow')}</button>`
const back = (a = 'home') => `<button class="back" data-act="${a}">${icon('back')} Back</button>`
const tips = `<button class="hint" data-act="controls">${icon('controls')} Controls</button>`
function page(id: string, html: string) {
  screen = id
  if (id === 'home' || id === 'setup' || id === 'hub') {
    preview = false
    audio.start('menu')
  }
  app.classList.remove(
    'celebrating',
    'pens',
    'replaying',
    'pen-replay',
    'local',
    'friendly',
    'coop',
    'manager-setup',
    'manager-hub',
  )
  document.body.dataset.screen = id
  app.innerHTML = html
  app.scrollTop = 0
}
function home() {
  idleTime = 0
  paused = false
  match = undefined
  comp = undefined
  page(
    'home',
    header() +
      `
  <main class="menu">
    <h1>KICK <em>OFF</em></h1>
    <div class="modes">${modes
      .map(
        (m, i) => `<button data-act="mode-${i}" class="mode ${highlight === i ? 'on' : ''}">
      <span class="pict">${icon(m)}</span><span class="copy"><strong>${m}</strong><small>${m === 'Manager' && career ? 'S' + career.season + ' · ' + clubs[career.league.user].name : i && campaigns[m] && !campaigns[m]?.finished ? 'Resume · ' + clubs[campaigns[m]!.user].name : ['1 or 2 players', 'Round-robin season', 'Knockout tournament', 'Build your club'][i]}</small></span>${icon('arrow')}</button>`,
      )
      .join('')}</div>
  </main>
  <footer><div class="hints"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Select</span><b class="pad-hint"></b>${tips}</div>
    <div class="soundtrack">
      <button class="preview highlights" data-act="highlights" title="Watch highlights (H)">${icon('play')} Highlights</button>
      <button class="preview" data-act="music"></button>
      <button class="preview" data-act="preview"></button>
    </div></footer>`,
  )
  updatePreview()
  homePadHint()
  document.querySelectorAll('.mode').forEach((el, i) => {
    el.addEventListener('pointerenter', () => select(i))
    el.addEventListener('focus', () => select(i))
  })
}
function homePadHint() {
  const hint = $('.pad-hint')
  if (!hint) return
  const pad = pads.first
  hint.parentElement!.classList.toggle('has-pad', !!pad)
  hint.innerHTML = pad
    ? `<i></i>${pads.count === 2 ? '2 controllers' : pad.label} <kbd>${pad.glyphs[0]}</kbd> Select`
    : ''
}
function updatePreview() {
  const music = $('[data-act="music"]'),
    stadium = $('[data-act="preview"]')
  if (!music || !stadium) return
  const live = audio.musicPlaying
  const label = live ? 'Stop music' : 'Play music'
  music.setAttribute('aria-label', label)
  music.innerHTML = `<span class="wave ${live ? 'live' : ''}">${[10, 18, 8, 24, 16, 6, 13].map((v, i) => `<i style="height:${v}px;animation-delay:-${i * 0.13}s"></i>`).join('')}</span><span>${label}</span> ${icon(live ? 'stop' : 'play')}`
  stadium.innerHTML = `${preview ? 'Stop preview' : 'Stadium sound'} ${icon(preview ? 'stop' : 'play')}`
}
function select(i: number) {
  highlight = (i + modes.length) % modes.length
  document.querySelectorAll('.mode').forEach((el, j) => el.classList.toggle('on', j === highlight))
}
function chooseMode(i: number) {
  highlight = i
  mode = modes[i]
  desk = new Office()
  comp = mode === 'Manager' ? career?.league : campaigns[mode] || undefined
  if (comp) {
    styles[mode] = comp.coop ? 'coop' : 'solo'
    roundPage = mode === 'League' ? -1 : comp.round
    hub()
  } else setup()
}
function team(id: number, role: string, action: string) {
  return `<section class="team"><span class="eyebrow">${role}</span><div class="pick">
    ${btn(action + '-prev', 'arrow', 'Previous ' + role)}${crest(id)}${btn(action + '-next', 'arrow', 'Next ' + role)}</div>
    <h3>${clubs[id].name}</h3><button class="squad-link" data-act="squad-${id}" aria-label="View ${clubs[id].name} squad">Squad ${icon('arrow')}</button></section>`
}
function squad(id: number) {
  const c = clubs[id]
  const names = ['Speed', 'Aim', 'Stamina', 'Passing', 'Fantasy']
  const team = match?.sides[match.teams.indexOf(id)]
  const custom = mode === 'Manager' && match?.lineup && id === match.teams[0] ? match.lineup : undefined
  return `<div class="roster-head">${crest(id)}<div><span class="eyebrow">Squad · Ratings / 99</span><h2>${c.name}</h2></div></div>
  <table class="roster"><thead><tr><th>Player</th>${names.map((n, i) => `<th><span>${n}</span><abbr title="${n}">${['SPD', 'AIM', 'STA', 'PAS', 'FAN'][i]}</abbr></th>`).join('')}</tr></thead>
  <tbody>${c.players
    .map((name, i) => {
      const stats = custom?.starters[i].skills ?? ratings(id, i)
      const player = team?.[i]
      return `<tr class="${player && match?.controlled.includes(player) ? 'controlled' : ''}">
      <th scope="row"><div><b>${custom?.starters[i].number ?? numbers[i]}</b>${custom?.starters[i].name ?? name}<small>${custom?.positions[i].group ?? roles[i]}</small></div>
      ${player ? `<meter min="0" max="1" value="${player.energy}" aria-label="${name} energy"></meter>` : ''}</th>
      ${attributes.map((k) => `<td><span class="${stats[k] >= 88 ? 'star' : stats[k] < 60 ? 'developing' : ''}">${stats[k]}</span></td>`).join('')}</tr>`
    })
    .join('')}</tbody></table>
  <p>Speed sets your pace. Aim and Passing improve accuracy. Stamina keeps your energy up. Fantasy encourages daring finishes.</p>
  <p>Press <b>Shoot</b> while a pass is coming to strike it first time. Try a lob for an aerial finish.</p>`
}
function setupHint() {
  if (!pads.count) return ''
  return mode === 'Friendly' ? '← → Players · Menu to kick off' : '← → Players · LB / RB Club'
}
function playerChoice() {
  const button = (style: PlayStyle, id: string, title: string) =>
    `<button data-act="players-${id}" aria-pressed="${styles[mode] === style}">${title}</button>`
  return `<div class="players" role="group" aria-label="Players">
    ${button('solo', '1', '1 player')}
    ${mode === 'Friendly' ? button('versus', '2', '2P Versus') : ''}
    ${button('coop', 'coop', icon('controls') + ' 2P Co-op')}
  </div>`
}
function hubDevices() {
  return `<span><b>P1</b> ${deviceName(0)}</span><span><b>P2</b> ${deviceName(1)}</span>${pads.count ? swapButton() : ''}`
}
function setup() {
  comp = undefined
  if (user === cpu) cpu = (user + 1) % 8
  const friendly = mode === 'Friendly'
  page(
    'setup',
    header() +
      `<main class="sheet"><div class="bar">${back()}<span class="pad-setup">${setupHint()}</span>${tips}</div>
    <h2>${mode}</h2>
    ${
      mode === 'Manager'
        ? `<p class="manager-intro">Build a squad and play league seasons. Trade before matches 1 and 4.</p>
    ${invalidCareer ? '<p class="unsaved">Your previous career could not be loaded.</p>' : ''}`
        : !friendly && !coop()
          ? `<p>${mode === 'League' ? 'Eight clubs. Seven fixtures. Finish top on points.' : 'Win three matches to lift the cup. Ties go to penalties.'}</p>`
          : ''
    }
    ${playerChoice()}
    <div class="teams">${team(user, coop() ? 'P1 + P2 →' : local() ? 'Player 1 →' : 'Your club', 'user')}${friendly ? `<b>VS</b>${team(cpu, coop() ? 'Computer' : local() ? '← Player 2' : 'Opponent', 'cpu')}` : ''}</div>
    ${coop() ? '<p class="coop-guide">Both attack right. Release the stick or movement keys to pass to your partner.</p>' : ''}
    ${friendly || coop() ? `<div class="devices" aria-live="polite">${assignments()}</div>` : ''}
    ${mode === 'Manager' ? `<label class="option budget-option">Starting budget<select aria-label="Starting budget" data-career="budget">${budgets.map((n) => `<option value="${n}" ${n === budget ? 'selected' : ''}>${n} credits</option>`).join('')}</select></label>` : ''}
    <div class="options">
      ${local() ? swapButton() : ''}
      ${styles[mode] !== 'versus' ? option('level', 'Difficulty', ['Casual', 'Pro', 'Elite']) : ''}
      ${option('duration', 'Match length', ['1 min', '2 min', '4 min'], [60, 120, 240])}
    </div>
    ${primary('start', mode === 'Manager' ? 'Start career' : friendly ? 'Kick off' : mode === 'League' ? 'Start league' : 'Draw cup')}
  </main>`,
  )
  app.classList.toggle('local', local())
  app.classList.toggle('friendly', friendly || coop() || mode === 'Manager')
  app.classList.toggle('manager-setup', mode === 'Manager')
  app.classList.toggle('coop', coop())
}
function swapButton() {
  return pads.count
    ? '<button data-act="swap" class="swap">⇄ &nbsp; Swap controls</button>'
    : '<small class="connect">Press a gamepad button to connect</small>'
}
function option(
  key: 'duration' | 'camera' | 'level',
  label: string,
  names: string[],
  values = names.map((_, i) => i),
) {
  return `<label class="option">${label}<select aria-label="${label}" data-pref="${key}">${names.map((n, i) => `<option value="${values[i]}" ${prefs[key] === values[i] ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`
}
function fixtureList(c: Competition) {
  return c.rounds[roundPage]
    .map(
      (f) =>
        `<div class="fixture ${f.a === c.user ? 'mine' : ''}"><span>${clubs[f.a].name}${crest(f.a)}</span><b>${f.x == null ? 'vs' : f.x + ' – ' + f.y}${f.pens ? `<small>Pen. ${f.pens.join('–')}</small>` : ''}</b><span>${crest(f.b)}${clubs[f.b].name}</span></div>`,
    )
    .join('')
}
function hub() {
  match = undefined
  if (mode === 'Manager' && career) {
    comp = career.league
    user = comp.user
    page('hub', header() + office(career, desk, playerChoice(), hubDevices(), savedCareer))
    app.classList.add('manager-hub')
    return
  }
  const c = comp!,
    league = c.mode === 'League',
    g = c.rounds[c.round][0]
  const title = c.finished
    ? c.champion === c.user
      ? 'Champions!'
      : league
        ? 'Season over'
        : 'Cup over'
    : league
      ? 'League'
      : stages[c.round]
  const info = c.finished
    ? clubs[c.champion!].name + ' won the ' + c.mode.toLowerCase() + '.'
    : (league ? 'Matchday ' + (c.round + 1) + ' of 7' : 'Knockout cup') +
      ' · ' +
      clubs[c.user].name +
      ' vs ' +
      clubs[g.b].name
  page(
    'hub',
    header() +
      `<main class="sheet hub"><div class="bar">${back()}<button class="text" data-act="squad-${c.user}">Squad</button>${c.finished ? '' : '<button class="text" data-act="reset">New ' + c.mode.toLowerCase() + '</button>'}</div>
    <h2>${title}</h2><p>${info}</p>
    ${league ? `<div class="tabs"><button class="${roundPage === -1 ? 'active' : ''}" data-act="table">Standings</button><button class="${roundPage !== -1 ? 'active' : ''}" data-act="fixtures">Fixtures</button></div>` : ''}
    ${
      roundPage === -1
        ? `<table><thead><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>${standings(
            c,
          )
            .map(
              (t, i) =>
                `<tr class="${t.id === c.user ? 'mine' : ''}"><td>${i + 1}</td><td>${crest(t.id)}${clubs[t.id].name}</td><td>${t.p}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf - t.ga}</td><td><b>${t.pts}</b></td></tr>`,
            )
            .join('')}</tbody></table>`
        : `<div class="round">${btn('prev', 'arrow', 'Previous round')}${league ? 'Matchday ' + (roundPage + 1) : stages[roundPage]}${btn('next', 'arrow', 'Next round')}</div>${fixtureList(c)}`
    }
    ${c.finished ? '' : playerChoice()}
    ${!c.finished && coop() ? `<div class="hub-devices" aria-live="polite">${hubDevices()}</div>` : ''}
    ${storageFailed ? '<p>Progress is available in this tab only.</p>' : ''}
    ${primary(c.finished ? 'new' : 'play', c.finished ? 'New ' + c.mode : coop() ? 'Play together' : 'Play match')}
  </main>`,
  )
}
function updateMute() {
  const el = $('[data-act="sound"]')
  if (el) el.outerHTML = soundButton()
  audio.sync()
  save('options', prefs)
}
function controlsGuide() {
  const second = local() && keyboardSide() < 0
  return `<h2>Controls</h2><div class="device-status">${icon('controls')}${deviceSummary()}</div>
  <p>${coop() ? 'P1 in lime and P2 in cyan both attack right. Release movement to pass or cross to your partner. Use Switch to pick a free teammate.' : local() ? 'P1 in lime attacks right. P2 in cyan attacks left.' : 'You attack to the right. Control the player marked in lime.'} Aim passes with movement and shots with up or down.</p>
  ${mode === 'Manager' ? '<p>Use LB and RB to browse club screens. Select two players to swap. An outfield player outside their natural position loses 7 points on each skill. Changing formation picks a new starting XI.</p>' : ''}
  <table class="bindings"><thead><tr><th>Action</th><th>Gamepad</th><th>${second ? 'P1 keys' : 'Keyboard'}</th>${second ? '<th>P2 keys</th>' : ''}</tr></thead>
  <tbody>${[
    ['Move', 'Stick / D-pad', second ? 'WASD' : 'WASD / ↑↓←→', '↑↓←→'],
    ['Pass / Switch', 'A / ×', 'X', 'J'],
    ['Shoot / Tackle', 'B / ○', 'Space', 'K'],
    ['Lob / Cross', 'X / □', 'Z', 'U'],
    ['Fantasy', 'Y / △', 'V', 'I'],
    ['Sprint', 'RT / RB', 'Shift', 'L'],
    ['Switch player', 'LB', 'Q', 'O'],
    ['Pause', 'Menu', 'Esc / P', 'P'],
    ['Camera / Angle', 'View', 'C', 'C'],
    ['Replay', 'X / □', 'R', 'R'],
    ['Skip', 'A / ×', 'Space', 'Enter'],
  ]
    .map(
      (row) =>
        '<tr>' +
        row
          .slice(0, second ? 4 : 3)
          .map((v) => '<td>' + v + '</td>')
          .join('') +
        '</tr>',
    )
    .join('')}</tbody></table>
  <p>Gamepad buttons follow Stadia / Xbox and PlayStation positions. Use the D-pad to navigate, left or right to adjust, the bottom button to select and the right button to go back. Menu starts a match.</p>
  <p>Choose 2P Co-op to team up against the computer in any mode, or 2P Versus to face a friend in Friendly. Use two controllers, one controller and a keyboard, or share a keyboard. In a shootout, hold left, centre or right and press the bottom button. Co-op partners take turns shooting and diving. On a shared keyboard, P1 uses A, Space or D and P2 uses ←, K or →.</p>
  <div class="guide">${[['Mute / Fullscreen', 'M / F']]
    .map(([a, b]) => `<div>${a}<kbd>${b}</kbd></div>`)
    .join('')}</div>
  <p>Use Fantasy in possession or while receiving. Try a spin under pressure, a no-look pass in space or a rabona cross out wide. Near goal, press Fantasy as the ball arrives for an acrobatic shot.</p>
  <p>For a bicycle kick, tap Fantasy as a high cross comes in with your back to goal. Hold towards your own goal to turn away. Aim up or down for a corner.</p>
  <p>Press Shoot as a pass travels for a first-time shot. Replays follow the goal celebration. Change angles with C or use Skip to return to play.</p>
  <p>The bar under your name shows energy. Ease off the sprint to recover. On touchscreens use the stick and action buttons. Keepers clear automatically. In shootouts choose left, center or right with the buttons or use ←, Space or →.</p>`
}
function pauseDevices() {
  return `<div class="pause-devices">${connectionNote ? `<p role="status">${connectionNote}</p>` : ''}${local() ? assignments() + swapButton() : `<small>${pads.first?.label ?? 'Keyboard'} · ${pads.first ? 'Controller ready' : 'Press a gamepad button to connect'}</small>`}</div>`
}
function openPanel(id: string, club = user) {
  previous = panel
  panel = id
  const range = (key: 'crowd' | 'effects' | 'music', label: string) =>
    `<label class="volume">${label}<input data-pref="${key}" aria-label="${label}" type="range" min="0" max="100" value="${prefs[key]}"><b>${prefs[key]}%</b></label>`
  const html: Record<string, string> = {
    controls: controlsGuide(),
    settings: `<h2>Settings</h2>${option('camera', 'Camera', cameras)}${range('music', 'Music')}${range('crowd', 'Crowd')}${range('effects', 'Effects')}
      <button class="secondary" data-act="toggle">${icon(prefs.muted ? 'mute' : 'sound')}${prefs.muted ? 'Unmute' : 'Mute sound'}</button>${primary('close', 'Done')}`,
    reset: `<h2>Start over?</h2><p>Starting a new ${mode.toLowerCase()} will replace this competition and all its results.</p>${primary('new', 'Choose club')}<button class="secondary" data-act="close">Cancel</button>`,
    pause: `<h2>Paused</h2><p>${match?.clock} · ${mode}${coop() ? ' · Co-op' : ''}</p>${pauseDevices()}${primary('resume', 'Resume')}<button class="secondary" data-act="squad-${user}">${coop() ? 'Our squad' : local() ? 'P1 · Squad' : 'Squad'}</button>${styles[mode] === 'versus' ? `<button class="secondary" data-act="squad-${cpu}">P2 · Squad</button>` : ''}<button class="secondary" data-act="controls">Controls</button><button class="secondary" data-act="settings">Settings</button>${mode === 'Friendly' ? '<button class="secondary" data-act="retry">Restart match</button>' : ''}${match?.phase === 'victory' ? '<button class="text" data-act="finish">View results</button>' : '<button class="text" data-act="quit">Leave match</button>'}`,
    quit: `<h2>Leave match?</h2><p>This match will be discarded.${comp ? ' Previous rounds are saved.' : ''}</p>${primary('leave', 'Leave match')}<button class="secondary" data-act="close">Cancel</button>`,
  }
  dialog.classList.toggle('squad', id === 'squad')
  dialog.classList.toggle('controls', id === 'controls')
  dialog.innerHTML = btn('close', 'close', 'Close') + (id === 'squad' ? squad(club) : html[id])
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function closePanel() {
  if (previous === 'pause' && panel !== 'pause') {
    openPanel('pause')
    return
  }
  dialog.close()
  panel = previous = ''
  if (paused) {
    connectionNote = ''
    paused = false
    clear()
    audio.unlock()
  }
}
dialog.oncancel = (e) => {
  e.preventDefault()
  closePanel()
}
function clear() {
  keys.clear()
  sprint = false
  stickX = stickZ = 0
  for (const input of inputs) input.actions.clear()
  if ($('.stick i')) $('.stick i').style.transform = ''
}
function pause() {
  if (screen !== 'match' || paused) return
  paused = true
  clear()
  audio.pause()
  openPanel('pause')
}
function play() {
  clear()
  connectionNote = ''
  paused = false
  dialog.close()
  panel = previous = ''
  preview = false
  audio.unlock()
  audio.start()
  accum = 0
  if (comp) {
    user = comp.user
    cpu = comp.rounds[comp.round][0].b
  }
  const managed = mode === 'Manager' ? career : undefined
  match = new Match(
    [user, cpu],
    managed?.duration ?? prefs.duration,
    mode === 'Cup',
    managed?.level ?? prefs.level,
    (s, x) => audio.play(s, x),
    styles[mode],
    managed ? lineup(managed) : undefined,
  )
  page(
    'match',
    `<div class="scoreboard"><span id="clock">00:00</span><b style="--team:${clubs[user].shirt}">${clubs[user].code}</b><strong id="score">0 – 0</strong><b style="--team:${clubs[cpu].shirt}">${clubs[cpu].code}</b></div>
  <div class="tools matchtools">${btn('camera', 'camera', 'Change camera')}${soundButton()}${btn('pause', 'pause', 'Pause')}</div>
  <div class="cutaway"><div class="lower" role="status"></div>
    <div class="reel"><div class="reel-label"><b>Replay</b><span></span></div><strong></strong><div class="reel-track"><i></i></div></div>
    <div class="reel-actions">
      <button data-act="angle" aria-label="Next replay angle" title="Next angle (C)" hidden>${icon('camera')}<span></span></button>
      <button data-act="replay" aria-label="Replay" title="Replay (R)" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 3v7h7"/></svg><span>Replay</span></button>
      <button data-act="skip" class="skip" aria-label="Skip celebration">Skip ${icon('arrow')}</button>
    </div>
  </div>
  <div class="broadcast" hidden></div><div class="tag"></div>${local() ? '<div class="tag away"></div>' : ''}<div class="radar"><div></div>${match.all.map((p) => `<i style="background:${clubs[match!.teams[p.side]].shirt}"></i>`).join('')}<i></i></div>
  <div class="touch"><div class="stick"><i></i></div><section><button data-key="run">Sprint</button><button data-key="pass">Pass</button><button data-key="lob">Lob</button><button data-key="shoot">Shoot</button></section></div>
  <button class="fantasy" data-key="fantasy" aria-label="Fantasy" title="Fantasy (V)"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M10 1.8 12.9 10 21 13l-8.1 2.8L10 24l-2.7-8.2L0 13l7.3-3Z M19 0l1.5 3.5L24 5l-3.5 1.5L19 10l-1.4-3.5L14 5l3.6-1.5Z"/></svg><span>Fantasy<small></small></span><kbd>V</kbd></button>
  <div class="playcall" role="status" hidden></div>
  <div class="penalty" hidden>${['Left', 'Center', 'Right'].map((a, i) => `<button class="secondary" data-act="pen-${i}">${a}</button>`).join('')}</div><div class="toast"></div>`,
  )
  if (!view) {
    try {
      view = new View($('#pitch') as HTMLCanvasElement)
    } catch (e) {
      console.error(e)
      audio.stop()
      page(
        'result',
        '<main class="sheet"><h2>3D unavailable</h2><p>Open the game in a WebGL 2 browser with graphics acceleration enabled.</p>' +
          primary('home', 'Main menu') +
          '</main>',
      )
      return
    }
  }
  view.resize()
  app.classList.toggle('local', match.local)
  lastPhase = ''
  lastControl = ''
  lastFantasy = ''
  draw(0)
  touchInput()
}
let lastPhase = '',
  lastFantasy = '',
  lastControl = ''
let replayTime = -Infinity
function playerTag(m: Match, p: Player, side: number) {
  const el = $(side ? '.tag.away' : '.tag')
  if (el.dataset.player !== p.name) {
    el.dataset.player = p.name
    el.innerHTML =
      (m.local ? `<span class="player-id">P${side + 1}</span>` : '') +
      crest(m.teams[p.side]) +
      `<b>${p.number}</b>${p.name}` +
      (m.local
        ? `<button class="duo-trick" data-act="trick-${side}" aria-label="Player ${side + 1} Fantasy"></button>`
        : '') +
      `<i class="energy" role="meter" aria-label="${m.local ? 'P' + (side + 1) + ' ' : ''}Energy" aria-valuemin="0" aria-valuemax="100"></i>`
  }
  const meter = el.querySelector<HTMLElement>('.energy')!
  const energy = Math.round(100 * p.energy)
  if (meter.getAttribute('aria-valuenow') !== String(energy)) {
    meter.style.width = energy + '%'
    meter.style.background = energy < 25 ? '#ff7850' : energy < 50 ? '#ffce44' : 'var(--player, var(--sun))'
    meter.setAttribute('aria-valuenow', String(energy))
  }
  if (m.local) {
    const trick = el.querySelector<HTMLButtonElement>('.duo-trick')!
    const action = m.fantasyFor(p)
    const queued = m.receiver === p && m.fantasyQueued
    const key = pads.forSide(side, true)?.glyphs[3] ?? (side && keyboardSide() < 0 ? 'I' : 'V')
    const hint = queued ? 'Queued' : action ? key + ' · ' + action : p.side ? '←' : '→'
    if (trick.textContent !== hint) trick.textContent = hint
    trick.disabled = !action || queued
  }
}
function shootoutHint(slot: number) {
  const pad = pads.forSide(slot, true)
  if (pad) return 'Aim with the stick · ' + pad.glyphs[0] + ' to confirm'
  return slot === 1 && keyboardSide() < 0 ? '←  ·  K  ·  →' : 'A  ·  Space  ·  D'
}
function draw(dt: number) {
  const m = match!
  view!.render(m, prefs.camera, dt)
  if (m.phase === 'over') {
    result()
    return
  }
  const pen = m.phase.startsWith('penalty') || (m.phase === 'victory' && m.taken[0] > 0)
  $('#clock').textContent = pen ? 'PEN' : m.clock
  $('#score').textContent = (pen ? m.pens : m.score).join(' – ')
  const scene = m.celebration
  const replay = m.replay
  const hint = m.phase === 'penalty' && m.coop ? shootoutHint(m.penSlot) : m.sub
  const state = m.phase + m.label + (replay?.index ?? -1) + hint
  if (state !== lastPhase) {
    lastPhase = state
    if (m.phase === 'goal' && replay && !replay.active) showcase.remember(m)
    $('.broadcast').hidden = !m.label || m.phase === 'playing'
    $('.broadcast').classList.toggle('p2-turn', m.phase === 'penalty' && m.penSlot === 1)
    $('.broadcast').innerHTML = `<strong>${m.label}</strong><small>${hint}</small>`
    $('.penalty').hidden = m.phase !== 'penalty'
    app.classList.toggle('pens', pen)
    app.classList.toggle('celebrating', !!scene || !!replay?.active)
    app.classList.toggle('pen-replay', pen && !!replay && !replay.active)
    app.classList.toggle('replaying', !!replay?.active)
    $('[data-act="replay"]').hidden = !replay
    $('[data-act="angle"]').hidden = !replay?.active
    $('[data-act="skip"]').setAttribute('aria-label', replay?.active ? 'Skip replay' : 'Skip celebration')
    replayTime = -Infinity
    if (replay?.active) {
      $('.reel-label span').textContent = replay.cut.rate + '×'
      $('.reel strong').textContent =
        replay.cut.name === 'Build-up' && replay.pass
          ? m.all[replay.pass.index].name + ' → ' + m.scorer
          : [m.scorer, replay.move].filter(Boolean).join(' · ')
      $('[data-act="angle"] span').textContent =
        replay.cut.name + '  ' + (replay.index + 1) + '/' + replay.cuts.length
    }
    if (scene || replay?.active) {
      clear()
      $('.toast').textContent = ''
    }
    if (scene) {
      const [hero] = scene.players
      const bib = scene.kind !== 'trophy' && scene.kind !== 'shootout' && hero === m.last
      $('.lower').innerHTML =
        `<span>${m.label}</span><div>${crest(scene.club)}<div><strong>${bib ? '<b>' + hero.number + '</b> ' : ''}${scene.headline}</strong><small>${scene.detail}</small></div></div>`
    }
  }
  if (replay?.active) {
    $('.reel-track i').style.transform = 'scaleX(' + replay.progress + ')'
    const pass = replay.cut.name === 'Build-up' && replay.pass
    const impact = pass ? pass.time : replay.contact
    if (
      replayTime < impact &&
      replay.sourceTime >= impact &&
      replay.cut.from <= impact &&
      replay.sourceTime - impact < 0.08
    ) {
      if (pass) {
        audio.source('strike', 0.4, 0.94, 0)
        audio.source('touch', 0.25, 0.67, 0)
      } else audio.source('strike', 0.48, 0.65, 0)
    }
    replayTime = replay.sourceTime
  }
  if (scene || replay?.active) return
  m.controlled.forEach((player, slot) => playerTag(m, player, slot))
  const side = touchSide(),
    p = m.controlled[side]
  const own = m.owner === p,
    incoming = m.receiver === p
  const choice = m.fantasyFor(p)
  const fantasy = $('.fantasy') as HTMLButtonElement
  const binding = pads.forSide(side, m.local)?.glyphs[3] ?? 'V'
  if ($('.fantasy kbd').textContent !== binding) $('.fantasy kbd').textContent = binding
  fantasy.disabled = !choice || (incoming && m.fantasyQueued)
  const action =
    incoming && m.fantasyQueued
      ? 'Queued'
      : choice || (m.phase !== 'playing' ? 'Stand by' : own ? 'Recovering' : 'Off ball')
  if (action !== lastFantasy) {
    $('.fantasy small').textContent = action
    lastFantasy = action
  }
  const control = own ? 'ball' : incoming ? 'receive' : 'defend'
  if (control !== lastControl) {
    $('[data-key="pass"]').textContent = own ? 'Pass' : 'Switch'
    $('[data-key="shoot"]').textContent = own || incoming ? 'Shoot' : 'Tackle'
    $('[data-key="lob"]').hidden = !own
    lastControl = control
  }
  const call = $('.playcall')
  const skill = m.highlight
  const caption =
    m.phase !== 'playing'
      ? ''
      : m.receiver && m.controlled.includes(m.receiver) && m.firstTime !== null
        ? m.fantasyQueued
          ? 'Fantasy · ' + m.fantasyFor(m.receiver)
          : 'First time'
        : skill && m.time < skill.until
          ? skill.player.name + ' · ' + skill.name
          : ''
  if (call.textContent !== caption) {
    call.textContent = caption
    call.hidden = !caption
  }
  const dots = document.querySelectorAll<HTMLElement>('.radar i')
  dots.forEach((dot, i) => {
    const a = m.all[i] || m.ball
    dot.style.left = 50 + (a.x / 94) * 100 + '%'
    dot.style.top = 50 + (a.z / 60) * 100 + '%'
    dot.classList.toggle('focus', m.selected === a)
    dot.classList.toggle('away-focus', m.controlled[1] === a)
  })
  audio.intensity(m.ball.x)
}
function settle(m: Match) {
  const pens = m.taken[0] > 0
  if (comp) {
    const final = comp.mode === 'Cup' && comp.round === 2
    if (mode === 'Manager' && career) {
      finishFixture(career, m.score[0], m.score[1])
      desk = new Office()
      desk.message = lastResult(career)
      storeCareer()
    } else {
      advance(comp, m.score[0], m.score[1], pens ? m.pens : undefined)
      save(mode, comp)
    }
    roundPage = mode === 'League' ? -1 : comp.round
    if (comp.finished && (final || comp.champion === comp.user)) {
      m.victory(m.teams.indexOf(comp.champion!), comp.mode)
      return
    }
  }
  if (pens) m.victory(m.pens[0] > m.pens[1] ? 0 : 1)
}
function result() {
  const m = match!,
    pens = m.taken[0] > 0
  const score = pens ? m.pens : m.score
  const outcome =
    score[0] === score[1]
      ? 'Draw'
      : m.style === 'versus'
        ? score[0] > score[1]
          ? 'Player 1 wins'
          : 'Player 2 wins'
        : score[0] > score[1]
          ? 'Victory'
          : 'Defeat'
  const poss = Math.round((100 * m.possession[0]) / (m.possession[0] + m.possession[1] || 1))
  page(
    'result',
    `<main class="sheet stats"><span class="eyebrow">Full time · ${mode}${m.coop ? ' · Co-op' : ''}</span><h2>${outcome}</h2>
  <div class="final">${crest(user)}${clubs[user].code}<b>${m.score.join(' – ')}</b>${clubs[cpu].code}${crest(cpu)}</div>
  ${pens ? `<p>Penalties · ${m.pens.join(' – ')}</p>` : ''}<p>${m.goals.join(' · ')}</p>
  ${[
    ['Possession', poss + '%', 100 - poss + '%'],
    ['Shots', ...m.shots],
    ['Passes', ...m.passes],
    ['Saves', ...m.saved],
  ]
    .map(([label, a, b]) => `<div class="stat"><b>${a}</b>${label}<b>${b}</b></div>`)
    .join('')}
  ${primary(comp ? 'hub' : 'retry', mode === 'Manager' ? 'Back to club' : comp ? 'View ' + mode : 'Rematch')}${m.local && !comp ? '<button class="secondary" data-act="teams">Change teams</button>' : ''}<button class="text" data-act="home">Main menu</button></main>`,
  )
  setTimeout(() => {
    if (screen === 'result' && match === m) audio.stop()
  }, 4500)
}
let toastTimer: number
function camera() {
  prefs.camera = (prefs.camera + 1) % cameras.length
  save('options', prefs)
  $('.toast').textContent = cameras[prefs.camera]
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    if ($('.toast')) $('.toast').textContent = ''
  }, 1250)
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('[data-act="full"]')?.setAttribute('title', 'Fullscreen unavailable in this browser')
  }
}
let officeConfirmation: (() => void) | undefined
function confirmOffice(title: string, detail: string, label: string, confirm: () => void, preview = '') {
  previous = ''
  panel = 'office'
  officeConfirmation = confirm
  dialog.classList.remove('controls', 'squad')
  dialog.innerHTML =
    btn('close', 'close', 'Close') +
    (preview || `<h2>${title}</h2><p>${detail}</p>`) +
    primary('confirm', label) +
    '<button class="secondary" data-act="close">Cancel</button>'
  dialog.showModal()
  dialog.scrollTop = 0
}
function startCareer() {
  career = newCareer(user, budget, coop(), prefs.level, prefs.duration)
  desk = new Office()
  storeCareer()
  hub()
}
function lastResult(c: Career) {
  const l = c.league,
    game = l.rounds[l.finished ? 6 : l.round - 1][0]
  const reward = game.x! > game.y! ? 3 : game.x === game.y ? 2 : 1
  return `${clubs[l.user].code} ${game.x} – ${game.y} ${clubs[game.b].code} · +${reward} credits${!l.finished && l.round === 3 ? ' · Transfers are open again' : ''}`
}
function managerAction(cmd: string, arg: string) {
  if (cmd === 'confirm' && panel === 'office') {
    const confirm = officeConfirmation
    officeConfirmation = undefined
    closePanel()
    confirm?.()
    return true
  }
  const c = career
  if (!c || screen !== 'hub') return false
  const i = Number(arg)
  const scroll = app.scrollTop,
    listScroll = $('.scout-table')?.scrollTop
  const reRender = (message = '', persist = true) => {
    desk.message = message
    if (persist) storeCareer()
    hub()
    if (cmd !== 'office' && cmd !== 'season' && cmd !== 'simulate') {
      app.scrollTop = scroll
      if (listScroll && $('.scout-table')) $('.scout-table').scrollTop = listScroll
    }
  }
  switch (cmd) {
    case 'office':
      desk.tab = i
      desk.selected = -1
      reRender('', false)
      break
    case 'market':
      desk.selling = !!i
      reRender('', false)
      break
    case 'auto':
      autoPick(c)
      desk.selected = -1
      reRender('Starting XI picked by position and rating.')
      break
    case 'slot':
      if (desk.selected < 0 || desk.selected === i) {
        desk.selected = desk.selected === i ? -1 : i
        reRender('', false)
      } else if (swapPlayers(c, desk.selected, i)) {
        desk.selected = -1
        reRender()
      } else reRender('Goalkeepers can only swap with another goalkeeper.', false)
      break
    case 'offer':
    case 'sell': {
      const buy = cmd === 'offer'
      const p = (buy ? c.market : c.squad).find((a) => a.id === i)
      if (!p || blocked(c, buy, i)) break
      confirmOffice(
        '',
        '',
        buy ? 'Confirm signing' : 'Confirm sale',
        () => {
          if (!trade(c, buy, i)) return
          desk.selected = -1
          reRender(
            (buy ? 'Signed ' : 'Sold ') + p.name + ' · ' + (buy ? '−' + fee(p) : '+' + sale(p)) + ' credits',
          )
        },
        dealReview(c, p, buy),
      )
      break
    }
    case 'simulate':
      if (!c.league.finished)
        confirmOffice(
          'Simulate match?',
          'The team ratings and difficulty will decide the odds. The result is final.' +
            (trading(c) ? ' This closes the transfer window.' : ''),
          'Simulate',
          () => {
            simulateFixture(c)
            desk.selected = -1
            reRender(lastResult(c))
          },
        )
      break
    case 'season':
      if (c.league.finished) {
        nextSeason(c)
        desk = new Office()
        reRender('Season ' + c.season + ' · The board added 20 credits.')
      }
      break
    case 'reset':
      setup()
      break
    default:
      return false
  }
  return true
}
function act(a: string) {
  const [cmd, arg] = a.split('-')
  if (mode === 'Manager' && managerAction(cmd, arg)) return
  switch (cmd) {
    case 'highlights':
      startShow()
      break
    case 'home':
      home()
      break
    case 'mode':
      chooseMode(+arg)
      break
    case 'players':
      styles[mode] = arg === 'coop' ? 'coop' : arg === '2' && mode === 'Friendly' ? 'versus' : 'solo'
      if (screen === 'hub' && comp) {
        comp.coop = coop()
        if (mode === 'Manager') storeCareer()
        else save(mode, comp)
        hub()
      } else setup()
      break
    case 'teams':
      match = undefined
      setup()
      break
    case 'swap':
      if (local() && pads.count) {
        pads.swap()
        clear()
        refreshDevices()
      }
      break
    case 'trick':
      if (!paused && match?.local) inputs[+arg].actions.add('fantasy')
      break
    case 'hub':
      hub()
      break
    case 'new':
      dialog.close()
      panel = previous = ''
      setup()
      break
    case 'prev':
    case 'next':
      roundPage = (roundPage + comp!.rounds.length + (cmd === 'prev' ? -1 : 1)) % comp!.rounds.length
      hub()
      break
    case 'table':
    case 'fixtures':
      roundPage = cmd === 'table' ? -1 : comp!.round
      hub()
      break
    case 'user':
    case 'cpu': {
      const k = arg === 'next' ? 1 : 7
      if (cmd === 'user') {
        do user = (user + k) % 8
        while (user === cpu && mode === 'Friendly')
      } else {
        do cpu = (cpu + k) % 8
        while (user === cpu)
      }
      setup()
      break
    }
    case 'start':
      if (mode === 'Manager') {
        if (career || invalidCareer)
          confirmOffice(
            'Replace career?',
            'Starting over replaces your saved Manager club, squad, credits and all seasons.',
            'Replace career',
            startCareer,
          )
        else startCareer()
      } else if (mode === 'Friendly') play()
      else {
        comp = generate(mode, user)
        comp.coop = coop()
        campaigns[mode] = comp
        save(mode, comp)
        roundPage = mode === 'League' ? -1 : 0
        hub()
      }
      break
    case 'play':
    case 'retry':
      play()
      break
    case 'pause':
      pause()
      break
    case 'squad':
      openPanel('squad', +arg)
      break
    case 'controls':
    case 'settings':
    case 'quit':
    case 'reset':
      openPanel(cmd)
      break
    case 'close':
    case 'resume':
      closePanel()
      break
    case 'leave':
      dialog.close()
      paused = false
      previous = panel = ''
      audio.unlock()
      if (comp) hub()
      else home()
      break
    case 'sound':
    case 'toggle':
      prefs.muted = !prefs.muted
      updateMute()
      if (cmd === 'toggle')
        $('[data-act="toggle"]').innerHTML =
          icon(prefs.muted ? 'mute' : 'sound') + (prefs.muted ? 'Unmute' : 'Mute sound')
      break
    case 'full':
      void fullscreen()
      break
    case 'music':
      if (audio.musicPlaying) {
        lastMusic = prefs.music
        prefs.music = 0
      } else {
        preview = false
        prefs.music ||= lastMusic
        prefs.muted = false
        audio.start('menu')
      }
      updateMute()
      break
    case 'preview':
      preview = !preview
      if (preview) {
        prefs.muted = false
        updateMute()
        audio.start('preview')
      } else audio.start('menu')
      updatePreview()
      break
    case 'angle':
    case 'replay':
      if (match?.replay) {
        match.replay.select(cmd === 'replay' ? 0 : match.replay.index + 1)
        clear()
        replayTime = -Infinity
        draw(0)
      }
      break
    case 'finish':
    case 'skip':
      if (paused) closePanel()
      if (match?.celebration || match?.replay) {
        match.replay = undefined
        match.countdown = 0
      }
      break
    case 'camera':
      camera()
      break
    case 'pen':
      match?.choose(+arg - 1)
      break
  }
}
function startShow(automatic = false) {
  if (screen !== 'home' || dialog.open || showcase.active) return
  idleTime = 0
  wakeOnMove = automatic
  if (preview) {
    preview = false
    audio.start('menu')
    updatePreview()
  }
  try {
    view ??= new View($('#pitch') as HTMLCanvasElement)
    showcase.start(view)
  } catch (error) {
    // The title and settings remain usable even when WebGL is unavailable.
    console.warn('Highlights unavailable', error)
    showcase.stop()
    autoShow = false
    $('.highlights').hidden = true
  }
}
function activity() {
  idleTime = 0
  if (!showcase.active) return false
  showcase.stop()
  return true
}
window.addEventListener('pointermove', (e) => {
  // Allow the pointer to move out of the picture during intentional playback.
  if (screen !== 'home' || (!e.movementX && !e.movementY)) return
  if (!showcase.active) idleTime = 0
  else if (wakeOnMove && activity()) pointerWake = { x: e.clientX, y: e.clientY, time: e.timeStamp }
})
window.addEventListener('pointerdown', () => {
  // Keep the overlay as the tap target through the synthesized mobile click.
  idleTime = 0
})
window.addEventListener('wheel', activity, { passive: true })
document.addEventListener('click', (e) => {
  // A mouse click can arrive just after its movement dismissed the idle reel.
  const wake = pointerWake
  pointerWake = undefined
  if (
    wake &&
    e.detail &&
    e.timeStamp - wake.time < 250 &&
    Math.hypot(wake.x - e.clientX, wake.y - e.clientY) < 6
  )
    return
  if (activity()) return
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
  if (b) act(b.dataset.act!)
  if (!paused) audio.unlock()
})
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  if (el.dataset.career === 'budget') {
    budget = Number(el.value)
    return
  }
  if (mode === 'Manager' && career && screen === 'hub' && el.dataset.career) {
    if (el.dataset.career === 'formation') {
      autoPick(career, el.value as Shape)
      desk.selected = -1
      storeCareer()
    } else if (el.dataset.career === 'filter') desk.filter = el.value
    desk.message = ''
    hub()
    document
      .querySelector<HTMLElement>('[data-career="' + el.dataset.career + '"]')
      ?.focus({ preventScroll: true })
    return
  }
  const key = el.dataset.pref as 'camera' | 'duration' | 'level' | 'effects' | 'crowd' | 'music'
  if (!key) return
  prefs[key] = +el.value
  if (el.type === 'range') {
    el.nextElementSibling!.textContent = el.value + '%'
    audio.sync()
  }
  save('options', prefs)
})
window.addEventListener('keydown', (e) => {
  const k = e.code
  if (activity() || (screen === 'home' && e.repeat && (k === 'Enter' || k === 'Space'))) {
    if (!e.ctrlKey && !e.altKey && !e.metaKey) e.preventDefault()
    return
  }
  if (dialog.open) return
  if (e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLSelectElement) return
  if (
    !e.repeat &&
    screen !== 'match' &&
    !(e.target instanceof Element && e.target.closest('[data-act="music"]'))
  )
    audio.unlock()
  if (k === 'KeyF' || k === 'KeyM') {
    if (!e.repeat) act(k === 'KeyF' ? 'full' : 'sound')
    return
  }
  if (screen === 'match') {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault()
    if (e.repeat) return
    if (k === 'Escape' || k === 'KeyP') {
      e.preventDefault()
      pause()
      return
    }
    if (match?.celebration || match?.replay) {
      if (k === 'KeyR') act('replay')
      if (k === 'KeyC' && match.replay?.active) act('angle')
      if (k === 'Space' || k === 'Enter') {
        e.preventDefault()
        act('skip')
      }
      return
    }
    if (k === 'KeyC' && !match?.phase.startsWith('penalty')) {
      camera()
      return
    }
    if (match?.phase === 'penalty') {
      const d: Record<string, number> = {
        ArrowLeft: -1,
        KeyA: -1,
        ArrowRight: 1,
        KeyD: 1,
        Space: 0,
        ArrowUp: 0,
      }
      if (match.coop) {
        const seat = keyboardSide()
        if (seat >= 0 && seat !== match.penSlot) return
        if (seat < 0 && match.penSlot === 0 && k.startsWith('Arrow')) return
        if (seat < 0 && match.penSlot === 1 && !k.startsWith('Arrow') && k !== 'KeyK') return
        if (k === 'KeyK') d[k] = 0
      }
      if (k in d) match.choose(d[k])
      return
    }
    keys.add(k)
    const binding = keyboardAction(k, local(), keyboardSide())
    if (binding) inputs[binding.side].actions.add(binding.action)
    return
  }
  if (screen === 'home' && k === 'KeyH' && !e.repeat) {
    startShow()
    return
  }
  if (screen === 'home' && ['ArrowUp', 'ArrowDown'].includes(k)) {
    e.preventDefault()
    select(highlight + (k === 'ArrowUp' ? -1 : 1))
    $('.mode.on').focus()
    return
  }
  if (k === 'Escape' && screen !== 'home') {
    home()
    return
  }
  if (k === 'Enter' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    ;(screen === 'home' ? $('.mode.on') : $('.primary'))?.click()
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('resize', () => view?.resize())
window.addEventListener('blur', () => {
  activity()
  clear()
  pause()
})
document.addEventListener('visibilitychange', () => {
  activity()
  if (document.hidden) {
    clear()
    pause()
    audio.pause()
  } else if (!paused && audio.ctx) audio.unlock()
})
function touchInput() {
  const pad = $('.stick')
  let pointer = -1
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return
    const r = pad.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dz = e.clientY - r.top - r.height / 2
    const n = Math.max(Math.hypot(dx, dz), r.width * 0.34)
    stickX = dx / n
    stickZ = dz / n
    $('.stick i').style.transform = 'translate(' + stickX * 34 + 'px,' + stickZ * 34 + 'px)'
  }
  pad.onpointerdown = (e) => {
    pointer = e.pointerId
    pad.setPointerCapture(pointer)
    move(e)
  }
  pad.onpointermove = move
  pad.onlostpointercapture = () => {
    stickX = stickZ = 0
    pointer = -1
    pad.firstElementChild!.removeAttribute('style')
  }
  document.querySelectorAll<HTMLElement>('[data-key]').forEach((b) => {
    b.onclick = (e) => {
      if (!e.detail && b.dataset.key === 'fantasy') inputs[touchSide()].actions.add('fantasy')
    }
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId)
      const key = b.dataset.key!
      if (key === 'run') sprint = true
      else inputs[touchSide()].actions.add(key as Action)
    }
    b.onlostpointercapture = () => {
      if (b.dataset.key === 'run') sprint = false
    }
  })
}
function refreshDevices() {
  homePadHint()
  if (screen === 'setup') $('.pad-setup').textContent = setupHint()
  if (screen === 'hub' && $('.hub-devices')) $('.hub-devices').innerHTML = hubDevices()
  if (screen === 'setup' && $('.devices')) {
    $('.devices').innerHTML = assignments()
    if (local()) $('.options').firstElementChild!.outerHTML = swapButton()
  }
  if (panel === 'pause') $('.pause-devices').outerHTML = pauseDevices()
  if (panel === 'controls') $('.device-status').textContent = deviceSummary()
}
function padCommand(pad: Pad, side: number) {
  if (!dialog.open && screen === 'home' && pad.pressed(8)) {
    waitForPadRelease = true
    audio.unlock()
    startShow()
    return true
  }
  if (dialog.open || screen !== 'match') {
    if (!pad.direction && ![0, 1, 2, 3, 4, 5, 9].some((i) => pad.pressed(i))) return false
    document.body.classList.add('pad-nav')
    if (!dialog.open && screen === 'home') {
      if (pad.pressed(3)) act('controls')
      else if (pad.pressed(2)) act('settings')
      else if (pad.pressed(0) || pad.pressed(9)) $('.mode.on').click()
      else if (pad.direction) {
        select(highlight + (['left', 'up'].includes(pad.direction) ? -1 : 1))
        $('.mode.on').focus()
      }
    } else padMenu(pad, dialog.open ? dialog : app, screen, side)
    if (!paused) audio.unlock()
    return true
  }
  const m = match!
  if (pad.pressed(9)) {
    pause()
    return true
  }
  if (m.celebration || m.replay) {
    if (pad.pressed(0) || pad.pressed(1)) act('skip')
    else if (pad.pressed(2)) act('replay')
    else if (pad.pressed(8) && m.replay?.active) act('angle')
    else return false
    return true
  }
  if (m.phase.startsWith('penalty')) {
    if (side === m.penSlot && (pad.pressed(0) || pad.pressed(1)))
      m.choose(Math.abs(pad.x) > 0.35 ? Math.sign(pad.x) : 0)
    return false
  }
  if (pad.pressed(8)) camera()
  pad.queue(inputs[side])
  return false
}
function pollControllers() {
  if (document.hidden) return
  const { added, lost } = pads.poll()
  if (added || lost) {
    if (screen === 'match' && (lost || local())) {
      connectionNote = lost
        ? 'Controller disconnected. Check your controls before resuming.'
        : 'Controller connected. Check your sides.'
      clear()
      pause()
      refreshDevices()
      return
    }
    refreshDevices()
  }
  if (!document.hasFocus()) return
  if (screen === 'home') {
    if (!pads.active) waitForPadRelease = false
    else if (!waitForPadRelease && activity()) waitForPadRelease = true
    if (waitForPadRelease) return
  }
  for (let side = 0; side < (local() ? 2 : 1); side++) {
    const pad = pads.forSide(side, local())
    if (pad && padCommand(pad, side)) break
  }
}
for (const name of ['keydown', 'pointerdown'])
  document.addEventListener(name, () => document.body.classList.remove('pad-nav'))
let accum = 0,
  then = performance.now()
function step(seconds: number) {
  pollControllers()
  if (screen === 'home') {
    if (showcase.active) showcase.draw(view!, seconds)
    else if (
      !dialog.open &&
      !pads.active &&
      !preview &&
      !document.hidden &&
      document.hasFocus() &&
      !showcase.reduced.matches &&
      autoShow
    ) {
      idleTime += seconds
      if (idleTime >= idleSeconds) startShow(true)
    } else idleTime = 0
    return
  }
  if (screen !== 'match' || !match || paused) return
  for (let side = 0; side < match.controlled.length; side++) {
    const input = inputs[side],
      pad = pads.forSide(side, match.local)
    const kb = keyboardMotion(keys, side, keyboardSide(), match.local)
    const touch = touchSide() === side
    input.x = clamp(kb.x + (touch ? stickX : 0) + (pad?.x ?? 0), -1, 1)
    input.z = clamp(kb.z + (touch ? stickZ : 0) + (pad?.z ?? 0), -1, 1)
    input.run = !!pad?.run || kb.run || (touch && sprint)
  }
  accum += seconds
  while (accum >= 1 / 120) {
    const presenting = match.phase === 'victory'
    match.tick(1 / 120, inputs[0], inputs[1])
    if (match.phase === 'over' && !presenting) settle(match)
    accum -= 1 / 120
    for (const input of inputs) input.actions.clear()
    if (match.phase === 'over') {
      accum = 0
      break
    }
  }
  draw(seconds)
}
function loop(t: number) {
  step(clamp((t - then) / 1000, 0, 0.1))
  then = t
  requestAnimationFrame(loop)
}
function state() {
  const m = match
  return {
    screen,
    showcase: showcase.state,
    mode,
    paused,
    local: local(),
    style: styles[mode],
    career: mode === 'Manager' ? career : undefined,
    penaltyPlayer: m?.phase === 'penalty' ? m.penSlot + 1 : undefined,
    devices: [deviceName(0), ...(local() ? [deviceName(1)] : [])],
    controlled: m?.controlled.map((p) => ({
      side: p.side,
      name: p.name,
      x: p.x,
      z: p.z,
      energy: p.energy,
      fantasy: m.fantasyFor(p),
    })),
    camera: m?.replay?.active
      ? m.replay.cut.name
      : m?.celebration && m.time >= m.celebration.start
        ? 'Cinematic'
        : cameras[prefs.camera],
    fantasy: m?.fantasyAction,
    fantasyQueued: m?.fantasyQueued,
    replay: m?.replay?.active
      ? {
          angle: m.replay.cut.name,
          index: m.replay.index,
          count: m.replay.cuts.length,
          rate: m.replay.cut.rate,
          sourceTime: m.replay.sourceTime,
          contact: m.replay.contact,
          pass: m.replay.pass?.time,
          progress: m.replay.progress,
          move: m.replay.move,
          ball: view?.ball.position.toArray(),
          camera: view?.cam.position.toArray(),
        }
      : undefined,
    celebration: m?.celebration && {
      kind: m.celebration.kind,
      time: m.time - m.celebration.start,
      hero: m.celebration.players[0].name,
      club: m.celebration.club,
      cameraPosition: view?.cinema?.camera.position.toArray(),
    },
    renderer: view?.metrics(),
    audio: audio.diagnostics(),
    phase: m?.phase,
    clock: m?.clock,
    score: m?.score,
    penalties: m?.pens,
    side: m?.owner?.side,
    selected: m?.selected,
    meeting: m?.meeting,
    receiver: m?.receiver?.name,
    firstTime: m?.firstTime,
    finish: m?.highlight && m.time < m.highlight.until ? m.highlight.name : null,
    ball: m?.ball,
    axes: 'Origin at centre. +x right towards opponent goal, +z down towards near touchline.',
    players: m?.all.map((p) => [p.side, p.number, +p.x.toFixed(2), +p.z.toFixed(2)]),
    round: comp?.round,
  }
}
if (new URLSearchParams(location.search).has('qa')) {
  Object.defineProperty(window, '__THREE_GAME_DIAGNOSTICS__', { get: state })
  // Test fixtures can stage a particular play without waiting for a random draw or scoreline.
  Object.defineProperty(window, 'qaMatch', { get: () => match })
  Object.assign(window, {
    render_game_to_text: () => JSON.stringify(state()),
    advanceTime: (ms: number) => step(ms / 1000),
  })
}
audio.onMusicChange = updatePreview
audio.prepare()
home()
requestAnimationFrame(loop)
