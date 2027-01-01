import { advance, clubs, generate, numbers, standings, type Competition } from './clubs.js'
import { attributes, ratings, type Skills } from './skills.js'

export const shapes = ['4-3-3', '4-4-2', '3-4-2-1', '4-2-3-1', '3-5-2', '5-3-2'] as const
export type Shape = (typeof shapes)[number]
export const groups = ['GK', 'DEF', 'MID', 'FWD'] as const
export type Group = (typeof groups)[number]
export type Footballer = {
  id: number
  name: string
  group: Group
  number: number
  skills: Readonly<Skills>
}
export type Position = { group: Group; x: number; z: number; row: number; lane: number; count: number }
export type Lineup = { positions: Position[]; starters: Footballer[] }
type Season = { season: number; place: number; points: number; champion: number; bonus: number }
export type Career = {
  version: 1
  league: Competition
  season: number
  credits: number
  level: number
  duration: number
  squad: Footballer[]
  market: Footballer[]
  formation: Shape
  history: Season[]
  transfers: { season: number; day: number; name: string; change: number }[]
}
export const budgets = [35, 60, 100]
export const squadLimit = 22
export const windows = (c: Career) =>
  c.league.finished
    ? 'Season complete'
    : c.league.round === 0
      ? 'Preseason'
      : c.league.round === 3
        ? 'Midseason'
        : 'Closed'
export const trading = (c: Career) => !c.league.finished && [0, 3].includes(c.league.round)
export const windowNote = (c: Career) =>
  trading(c)
    ? windows(c) + ' · Open until kickoff'
    : !c.league.finished && c.league.round < 3
      ? 'Opens after match 3'
      : 'Opens next season'

// A shirt keeps its role and skills when its owner changes position.
// A row's depth and spacing drive both the pitch diagram and off-ball runs.
export function positions(shape: Shape): Position[] {
  const rows = shape.split('-').map(Number)
  const result: Position[] = [{ group: 'GK', x: -45, z: 0, row: 0, lane: 0, count: 1 }]
  rows.forEach((count, row) => {
    const group = row === 0 ? 'DEF' : row === rows.length - 1 ? 'FWD' : 'MID'
    const depth = rows.length === 4 ? [-31, -21, -12, -5] : [-31, -16, -6]
    const span =
      count <= 2 ? 8 : count === 3 && group === 'DEF' ? 14 : count === 3 && group === 'MID' ? 15 : 21
    for (let i = 0; i < count; i++) {
      const lateral = count === 1 ? 0 : (2 * i) / (count - 1) - 1
      result.push({
        group,
        x: depth[row] + (group === 'DEF' ? Math.abs(lateral) * 2 : 0),
        z: lateral * span,
        row: row + 1,
        lane: i,
        count,
      })
    }
  })
  // Keep the central striker in the kickoff slot for a front three.
  if (rows.at(-1) === 3) [result[9], result[10]] = [result[10], result[9]]
  return result
}
const weights: Record<Group, number[]> = {
  GK: [30, 5, 30, 30, 5],
  DEF: [28, 6, 33, 25, 8],
  MID: [17, 12, 21, 32, 18],
  FWD: [23, 34, 10, 9, 24],
}
export function overall(p: Footballer) {
  return Math.round(attributes.reduce((total, k, i) => total + p.skills[k] * weights[p.group][i], 0) / 100)
}
export const fee = (p: Footballer) => Math.round(4 + 0.031 * Math.max(0, overall(p) - 50) ** 2)
export const sale = (p: Footballer) => Math.floor(fee(p) * 0.7)
export const penalty = (p: Footballer, role: Group) => (p.group === role ? 0 : 7)
export const fit = (p: Footballer, role: Group) => overall(p) - penalty(p, role)
export function lineup(c: Career): Lineup {
  const slots = positions(c.formation)
  const starters = c.squad.slice(0, 11).map((p, i) => {
    const loss = penalty(p, slots[i].group)
    if (!loss) return p
    const skills = { ...p.skills }
    for (const k of attributes) skills[k] -= loss
    return { ...p, skills }
  })
  return { positions: slots, starters }
}
export function teamRating(c: Career) {
  const slots = positions(c.formation)
  return Math.round(slots.reduce((sum, s, i) => sum + fit(c.squad[i], s.group), 0) / 11)
}
const firstNames =
  'Lobo Renzi Bolton Musa Novak Paz Chen Beckett Danteo Mora Banji Kei Aoki Finn Nash Deen Sabri Nuno Otis Denis Vidal Aziz Osman Rico Niko Hart Evans Duke Anton Dario Sol Javi Emre Ives Ayo Omaro Santos Rivero Kinga Valez Noelio Sato Gallo Kerr Miro Adamu Dube Abe Vito Isa Rocha Banksy Marinic Andre Wes Sakae Nil Rios Simon Castro Vieira Zeno Edo Leevi Alen Mota Caio Darcy Cole Lin Lucca Rosa Romeu Lesse Azar Teo Rao'.split(
    ' ',
  )
const levels = [67, 74, 79, 84, 89, 95]
function recruit(id: number, index: number, group: Group, target: number, number = 0): Footballer {
  const seed = id * 47 + index * 73
  const values = attributes.map((_, k) => {
    const variation = ((seed * (k + 3) + k * 17 + Math.floor(seed / (k + 2))) % 17) - 8
    return Math.max(40, Math.min(99, target + variation))
  })
  const [speed, aim, stamina, passing, fantasy] = values
  const base = firstNames[index % firstNames.length]
  return {
    id,
    name:
      index < firstNames.length
        ? base
        : base + ' ' + String.fromCharCode(65 + (Math.floor(index / firstNames.length) % 26)),
    group,
    number,
    skills: { speed, aim, stamina, passing, fantasy },
  }
}
function recruits(season: number) {
  const players: Footballer[] = []
  for (const [g, group] of groups.entries()) {
    for (const tier of g === 0 ? [0, 2, 4] : [0, 1, 2, 3, 4, 5]) {
      const index = (season - 1) * 25 + players.length
      players.push(recruit(100 + index, index, group, levels[tier]))
    }
  }
  return players
}
export function newCareer(user: number, credits = 60, coop = false, level = 1, duration = 120): Career {
  const slots = positions('4-3-3')
  const squad: Footballer[] = clubs[user].players.map((name, i) => ({
    name,
    id: i,
    group: slots[i].group,
    number: numbers[i],
    skills: ratings(user, i),
  }))
  groups.forEach((g, i) =>
    squad.push({ ...recruit(11 + i, i, g, 65 + i, 12 + i), name: ['Brant', 'Lira', 'Faye', 'Torres'][i] }),
  )
  const league = generate('League', user)
  league.coop = coop
  return {
    version: 1,
    league,
    season: 1,
    credits,
    level,
    duration,
    squad,
    market: recruits(1),
    formation: '4-3-3',
    history: [],
    transfers: [],
  }
}
export function autoPick(c: Career, shape = c.formation) {
  if (!shapes.includes(shape)) return
  const available = [...c.squad]
  const slots = positions(shape)
  const starters: (Footballer | undefined)[] = slots.map(({ group }) => {
    const candidates = available.filter((p) => p.group === group).sort((a, b) => overall(b) - overall(a))
    if (!candidates.length) return
    return available.splice(available.indexOf(candidates[0]), 1)[0]
  })
  c.formation = shape
  c.squad = [
    ...starters.map((p) => {
      if (p) return p
      const pick = available.filter((a) => a.group !== 'GK').sort((a, b) => overall(b) - overall(a))[0]
      return available.splice(available.indexOf(pick), 1)[0]
    }),
    ...available,
  ]
}
export function swapPlayers(c: Career, a: number, b: number) {
  const first = c.squad[a],
    second = c.squad[b]
  if (!first || !second || a === b) return false
  if ((first.group === 'GK') !== (second.group === 'GK')) return false
  ;[c.squad[a], c.squad[b]] = [second, first]
  return true
}
function replacement(c: Career, i: number) {
  const slot = positions(c.formation)[i]
  if (!slot) return -1
  const eligible = c.squad.slice(11).filter((p) => (p.group === 'GK') === (slot.group === 'GK'))
  const best = eligible.sort((a, b) => fit(b, slot.group) - fit(a, slot.group))[0]
  return best ? c.squad.indexOf(best) : -1
}
export function blocked(c: Career, buy: boolean, id: number) {
  if (!trading(c)) return 'Window closed'
  const pool = buy ? c.market : c.squad
  const index = pool.findIndex((p) => p.id === id)
  if (index < 0) return 'Unavailable'
  if (buy) {
    if (c.squad.length >= squadLimit) return 'Squad full'
    if (fee(pool[index]) > c.credits) return 'Over budget'
  } else if (index < 11 && replacement(c, index) < 0) return index === 0 ? 'Need a keeper' : 'Need a reserve'
  return ''
}
// Preview and execute the same lineup change. The incoming player and the
// starter they displace may have different natural positions.
export function signingSlot(c: Career, p: Footballer) {
  const weakest = positions(c.formation)
    .map((s, i) => (s.group === p.group ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => fit(c.squad[a], p.group) - fit(c.squad[b], p.group))[0]
  return overall(p) > fit(c.squad[weakest], p.group) ? weakest : -1
}
export function dealImpact(c: Career, p: Footballer, buy: boolean) {
  const index = buy ? signingSlot(c, p) : c.squad.indexOf(p)
  if (index < 0) return p.name + ' will join the reserves.'
  if (index >= 11) return 'Selling this reserve leaves your starting XI unchanged.'
  const incoming = buy ? p : c.squad[replacement(c, index)]
  const role = positions(c.formation)[index].group
  const diff = fit(incoming, role) - fit(c.squad[index], role)
  return (
    incoming.name +
    ' will replace ' +
    c.squad[index].name +
    ' in the starting XI (' +
    (diff > 0 ? '+' : '') +
    diff +
    ' OVR at ' +
    role +
    ').'
  )
}
export function trade(c: Career, buy: boolean, id: number) {
  if (blocked(c, buy, id)) return false
  const pool = buy ? c.market : c.squad
  const index = pool.findIndex((p) => p.id === id)
  const p = pool[index]
  const change = buy ? -fee(p) : sale(p)
  if (buy) {
    pool.splice(index, 1)
    p.number = 1
    while (c.squad.some((q) => q.number === p.number)) p.number++
    const weakest = signingSlot(c, p)
    c.squad.push(p)
    if (weakest >= 0) swapPlayers(c, weakest, c.squad.length - 1)
  } else {
    if (index < 11) swapPlayers(c, index, replacement(c, index))
    c.squad.splice(c.squad.indexOf(p), 1)
  }
  c.credits += change
  c.transfers.unshift({ day: c.league.round + 1, season: c.season, name: p.name, change })
  return true
}
export function finishFixture(c: Career, home: number, away: number) {
  if (c.league.finished) return
  advance(c.league, home, away)
  c.credits += home > away ? 3 : home === away ? 2 : 1
  if (c.league.finished) {
    const table = standings(c.league)
    const index = table.findIndex((t) => t.id === c.league.user)
    const bonus = 2 * (8 - index)
    c.credits += bonus
    c.history.unshift({
      season: c.season,
      place: index + 1,
      points: table[index].pts,
      champion: table[0].id,
      bonus,
    })
  } else if (c.league.round === 3) {
    for (const [i, g] of groups.entries()) {
      const index = c.season * 25 - 4 + i
      c.market.push(recruit(100 + index, index, g, 81 + i * 2))
    }
  }
}
export function nextSeason(c: Career) {
  if (!c.league.finished) return
  c.season++
  c.credits += 20
  c.market = recruits(c.season)
  c.league = { ...generate('League', c.league.user), coop: c.league.coop }
}
export function simulateFixture(c: Career) {
  if (c.league.finished) return
  const opponent = c.league.rounds[c.league.round][0].b
  const strength =
    positions('4-3-3').reduce(
      (total, slot, i) =>
        total + overall({ id: i, name: '', number: 0, group: slot.group, skills: ratings(opponent, i) }),
      0,
    ) / 11
  const edge = (teamRating(c) - strength) * 0.012 + (1 - c.level) * 0.035
  const goals = (chance: number) =>
    Array.from({ length: 6 }, () => Number(Math.random() < Math.min(0.6, Math.max(0.05, chance)))).reduce(
      (x, y) => x + y,
      0,
    )
  finishFixture(c, goals(0.245 + edge), goals(0.245 - edge))
}

// A corrupt save must never turn into a silent new season.
export function isCareer(value: unknown): value is Career {
  if (!value || typeof value !== 'object') return false
  const c = value as Career
  const integer = (n: number) => Number.isSafeInteger(n) && n >= 0
  const club = (n: number) => integer(n) && !!clubs[n]
  const name = (s: string) => typeof s === 'string' && /^[A-Za-z ]{1,20}$/.test(s)
  const l = c.league
  if (
    c.version !== 1 ||
    !l ||
    l.mode !== 'League' ||
    !club(l.user) ||
    !integer(c.season) ||
    c.season < 1 ||
    !integer(c.credits) ||
    !shapes.includes(c.formation) ||
    ![0, 1, 2].includes(c.level) ||
    ![60, 120, 240].includes(c.duration)
  )
    return false
  if (
    !integer(l.round) ||
    l.round > 6 ||
    !Array.isArray(l.rounds) ||
    l.rounds.length !== 7 ||
    typeof l.finished !== 'boolean' ||
    (l.finished && !club(l.champion!))
  )
    return false
  if (
    !l.rounds.every(
      (round, i) =>
        Array.isArray(round) &&
        round.length === 4 &&
        round[0]?.a === l.user &&
        round.every(
          (g) =>
            g &&
            club(g.a) &&
            club(g.b) &&
            (i < l.round || l.finished ? integer(g.x!) && integer(g.y!) : g.x == null && g.y == null),
        ),
    )
  )
    return false
  if (
    !Array.isArray(c.squad) ||
    !Array.isArray(c.market) ||
    c.squad.length < 11 ||
    c.squad.length > squadLimit
  )
    return false
  const players = [...c.squad, ...c.market]
  if (
    !players.every(
      (p) =>
        p &&
        integer(p.id) &&
        integer(p.number) &&
        name(p.name) &&
        groups.includes(p.group) &&
        p.skills &&
        attributes.every((k) => integer(p.skills[k]) && p.skills[k] <= 99),
    )
  )
    return false
  if (
    new Set(players.map((p) => p.id)).size !== players.length ||
    new Set(c.squad.map((p) => p.number)).size !== c.squad.length ||
    !c.squad.slice(0, 11).every((p, i) => (p.group === 'GK') === (i === 0))
  )
    return false
  return (
    Array.isArray(c.history) &&
    c.history.length === c.season - 1 + Number(l.finished) &&
    c.history.every(
      (r) =>
        r &&
        integer(r.season) &&
        integer(r.place) &&
        integer(r.points) &&
        integer(r.bonus) &&
        club(r.champion),
    ) &&
    Array.isArray(c.transfers) &&
    c.transfers.every(
      (t) => t && integer(t.day) && integer(t.season) && name(t.name) && Number.isSafeInteger(t.change),
    )
  )
}
