import { crest, icon } from './art'
import { clubs, standings } from './clubs'
import { attributes } from './skills'
import {
  type Career,
  type Footballer,
  blocked,
  dealImpact,
  groups,
  overall,
  fee,
  sale,
  fit,
  positions,
  shapes,
  teamRating,
  windowNote,
  trading,
  squadLimit,
} from './career'

const pages = ['Team', 'Transfers', 'League', 'Records']
export class Office {
  tab = 0
  selected = -1
  filter = 'All'
  selling = false
  message = ''
}
const labels = ['Speed', 'Aim', 'Stamina', 'Passing', 'Fantasy']
const short = ['SPD', 'AIM', 'STA', 'PAS', 'FAN']
function tag(p: Footballer) {
  return `<span class="role role-${p.group}">${p.group}</span>`
}
function profile(p: Footballer) {
  return `<div class="profile-head">${tag(p)} <b>${p.name}</b><strong>${overall(p)} OVR</strong></div>
    <div class="profile-stats">${attributes.map((k, i) => `<div><span>${labels[i]}</span><b>${p.skills[k]}</b><i style="--value:${p.skills[k]}%"></i></div>`).join('')}</div>`
}
function tradeButton(c: Career, p: Footballer, buy: boolean) {
  const reason = blocked(c, buy, p.id),
    cost = buy ? fee(p) : sale(p)
  return `<button class="deal-btn" data-act="${buy ? 'offer' : 'sell'}-${p.id}" ${reason ? 'disabled' : ''} aria-label="${buy ? 'Sign' : 'Sell'} ${p.name} for ${cost} credits">${reason || (buy ? 'Sign' : 'Sell')} · ${cost}</button>`
}
export function dealReview(c: Career, p: Footballer, buy: boolean) {
  const cost = buy ? fee(p) : sale(p)
  return `<h2>${buy ? 'Sign' : 'Sell'} ${p.name}?</h2>
  ${profile(p)}
  <p>${dealImpact(c, p, buy)}</p>
  <div class="deal-review"><span>${buy ? 'Transfer fee' : 'Sale income'} <b>${buy ? '−' : '+'}${cost} cr</b></span><span>Balance after <b>${c.credits + (buy ? -cost : cost)} cr</b></span></div>`
}
function formation(c: Career, ui: Office) {
  const slots = positions(c.formation)
  const player = (p: Footballer, i: number) => {
    const slot = slots[i],
      selected = ui.selected === i
    const rating = slot ? fit(p, slot.group) : overall(p)
    const style = slot
      ? `left:${9 + (slot.row * 82) / c.formation.split('-').length}%;top:${(100 * (slot.lane + 0.5)) / slot.count}%`
      : ''
    return `<button class="${slot ? 'pin' : 'reserve'} ${rating < overall(p) ? 'misfit' : ''}" data-act="slot-${i}" style="${style}" aria-pressed="${selected}" aria-label="${slot ? slot.group : 'Reserve'}, ${p.name}, ${rating} overall">
      ${slot ? `<span class="shirt ${i ? '' : 'keeper'}">${p.number}</span>` : tag(p)}<span class="pin-name">${p.name} <b>${rating}</b></span></button>`
  }
  return `<section class="lineup">
   <div class="board-tools"><label>Formation <select aria-label="Formation" data-career="formation">${shapes.map((shape) => `<option ${shape === c.formation ? 'selected' : ''}>${shape}</option>`).join('')}</select></label>
   <button class="mini" data-act="auto">Auto pick</button></div>
   <div class="board" style="--kit:${clubs[c.league.user].shirt};--trim:${clubs[c.league.user].trim}">
   <div class="lines"><i></i><i></i><i></i></div>${c.squad.slice(0, 11).map(player).join('')}</div>
   <div class="bench-title">Reserves <span>${c.squad.length - 11}</span></div>
   <div class="bench">${
     c.squad
       .slice(11)
       .map((p, i) => player(p, i + 11))
       .join('') || '<small>No reserves. Sign another player to expand your squad.</small>'
   }</div>
   </section>`
}
function team(c: Career, ui: Office, choice: string, devices: string) {
  const l = c.league,
    game = l.rounds[l.round][0],
    selected = c.squad[ui.selected]
  const active = selected || c.squad[10],
    index = selected ? ui.selected : 10
  const slot = positions(c.formation)[index]
  const complete = l.finished,
    result = c.history[0]
  return `<div class="team-grid">${formation(c, ui)}
   <aside>
    <section class="office-card fixture-card">
    ${
      complete
        ? `<div class="eyebrow">Season ${c.season} complete</div><h3>${result.place === 1 ? 'Champions!' : 'Finished #' + result.place}</h3>
    <p>${result.points} points · ${result.bonus} credits earned in prize money</p>
    <p>Keep your squad and balance. The board adds 20 credits for next season.</p>
    <button class="primary" data-act="season">Start season ${c.season + 1} ${icon('arrow')}</button>`
        : `
    <div class="office-row"><span class="eyebrow">Next match</span><small>${['Casual', 'Pro', 'Elite'][c.level]} · ${c.duration / 60} min</small></div>
    <div class="opponent">${crest(game.a)} ${clubs[game.a].code} <small>VS</small> ${clubs[game.b].code} ${crest(game.b)}</div>
    ${choice}${l.coop ? `<div class="hub-devices">${devices}</div>` : ''}
    <div class="match-options"><button class="primary" data-act="play">${l.coop ? 'Play together' : 'Play match'} ${icon('arrow')}</button><button class="mini" data-act="simulate">Simulate</button></div>`
    }
    </section>
    <section class="office-card">${profile(active)}
    <div class="office-row"><small>${slot ? (slot.group === active.group ? 'Starting XI · #' + active.number : 'Out of position · −7') : 'Reserve · #' + active.number}</small>${tradeButton(c, active, false)}</div>
    <p>${selected ? 'Select a second player to swap. Select the same player to cancel.' : 'Select a player on the pitch or bench, then another to swap positions.'}</p>
    </section>
   </aside></div>`
}
function market(c: Career, ui: Office) {
  const buy = !ui.selling
  const pool = (buy ? c.market : c.squad)
    .filter((p) => ui.filter === 'All' || p.group === ui.filter)
    .sort((a, b) => overall(b) - overall(a))
  return `<div class="office-row filters"><div class="market-sides">${['Sign players', 'Sell players'].map((v, i) => `<button data-act="market-${i}" aria-pressed="${i === Number(!buy)}">${v}</button>`).join('')}</div>
    <select data-career="filter" aria-label="Position filter">${['All', ...groups].map((g) => `<option value="${g}" ${ui.filter === g ? 'selected' : ''}>${g === 'All' ? 'All positions' : g}</option>`).join('')}</select></div>
    <p class="market-note">${trading(c) ? (buy ? 'Signings compete for a starting spot immediately.' : 'Sales return 70% of market value, rounded down. Keep a goalkeeper and ten outfield players.') : 'Scouting only. Transfers reopen ' + (c.league.round < 3 && !c.league.finished ? 'after match 3.' : 'next season.')} · Squad ${c.squad.length}/${squadLimit}</p>
    <div class="scout-table"><table><thead><tr><th>Player</th><th>OVR</th>${short.map((k, i) => `<th title="${labels[i]}">${k}</th>`).join('')}<th>Credits</th></tr></thead>
    <tbody>${pool
      .map(
        (
          p,
        ) => `<tr><th><div>${tag(p)}${p.name} ${buy ? '' : `<small>${c.squad.indexOf(p) < 11 ? 'XI' : 'Bench'}</small>`}</div></th><td><strong>${overall(p)}</strong></td>
    ${attributes.map((a, i) => `<td data-stat="${short[i]}" class="${p.skills[a] >= 88 ? 'elite' : ''}">${p.skills[a]}</td>`).join('')}<td>${tradeButton(c, p, buy)}</td></tr>`,
      )
      .join('')}</tbody></table>
    ${pool.length ? '' : '<p>No players in this position.</p>'}</div>`
}
function league(c: Career) {
  const l = c.league
  return `<div class="office-split"><section><h3>Standings</h3><table><thead><tr><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>
  ${standings(l)
    .map(
      (t) =>
        `<tr class="${t.id === l.user ? 'mine' : ''}"><td>${crest(t.id)}${clubs[t.id].name}</td><td>${t.p}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf - t.ga}</td><td><b>${t.pts}</b></td></tr>`,
    )
    .join('')}</tbody></table></section>
  <section><h3>Our fixtures</h3>${l.rounds.map(([g], i) => `<div class="schedule ${i === l.round && !l.finished ? 'mine' : ''}"><small>MD ${i + 1}</small>${crest(g.b)}${clubs[g.b].name}<b>${g.x != null ? g.x + ' – ' + g.y : i === l.round ? 'Next' : '—'}</b></div>`).join('')}
  <p>Win 3 credits · Draw 2 · Loss 1</p></section></div>`
}
function records(c: Career) {
  return `<div class="office-split"><section><h3>Seasons</h3>
    ${c.history.map((r) => `<div class="schedule"><small>S${r.season}</small>#${r.place} · ${r.points} pts ${crest(r.champion)} ${clubs[r.champion].code} won<b>+${r.bonus} cr</b></div>`).join('') || '<p>Your finishes and prizes will appear here after the first season.</p>'}
    <p>Play seven league matches per season. Sign or sell before matches 1 and 4. A win earns 3 credits, a draw 2 and a loss 1. League prizes range from 2 to 16 credits.</p>
    <p>Your club, squad, credits and records carry over. The board adds 20 credits and scouts find new players each season.</p>
    <button class="mini" data-act="reset">New career</button></section>
    <section><h3>Transfer history</h3>${c.transfers.map((t) => `<div class="schedule"><small>S${t.season} · MD ${t.day}</small>${t.name}<b>${t.change > 0 ? '+' : ''}${t.change} cr</b></div>`).join('') || '<p>No deals yet.</p>'}</section></div>`
}
export function office(c: Career, ui: Office, choice: string, devices: string, saved: boolean) {
  const club = clubs[c.league.user]
  return `<main class="sheet office">
  <div class="office-head"><button aria-label="Main menu" class="back" data-act="home">${icon('back')}</button>${crest(c.league.user)}<div class="office-club"><small>Season ${c.season} · ${c.league.finished ? 'Full time' : 'Matchday ' + (c.league.round + 1) + '/7'}</small><h3>${club.name}</h3></div>
  <div class="strength"><small>Team OVR</small><b>${teamRating(c)}</b></div>
  <div class="cash"><small>Budget</small><b>${c.credits} <span>cr</span></b></div></div>
  <nav class="office-tabs">${pages.map((name, i) => `<button aria-pressed="${ui.tab === i}" data-act="office-${i}">${name}${i === 1 && trading(c) ? '<i></i>' : ''}</button>`).join('')}</nav>
  <div class="office-row status"><span class="${trading(c) ? 'open-window' : ''}">${windowNote(c)}</span><small class="${saved ? '' : 'unsaved'}">${saved ? 'Saved locally' : 'Save unavailable · Keep this tab open'}</small></div>
  ${ui.message ? `<div class="office-note" role="status">${ui.message}</div>` : ''}
  ${[() => team(c, ui, choice, devices), () => market(c, ui), () => league(c), () => records(c)][ui.tab]()}</main>`
}
