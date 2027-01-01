export type Mode = 'Friendly' | 'League' | 'Cup' | 'Manager'
export const clubs = [
  [
    'Azure Falcons',
    'AZF',
    '#1350ec',
    '#ffffff',
    'hawk',
    'Duran Palmer Vale Reyes Roth Sanz Cruz Boyd Silva Vega Costa',
  ],
  [
    'Redwood FC',
    'RWD',
    '#d91938',
    '#ffffff',
    'tree',
    'Mason Hinds Watts Singh Hill Osei Parks Kirby Frost Reed Quinn',
  ],
  ['Kingsport', 'KPT', '#ffba13', '#151b34', 'crown', 'Neri Yeh Park Son Yun Kole Milan Kirk Lane Lee King'],
  [
    'Alpine 04',
    'ALP',
    '#f6f7ff',
    '#162446',
    'peak',
    'Haas Wolf Roth Benz Meyer Koch Berg Hahn Graf Beck Vogt',
  ],
  [
    'Emerald City',
    'EMC',
    '#008757',
    '#fafde0',
    'gem',
    'Blake Ochoa Barr Lynch Grant Hayes Bruno Fox Ellis Hunt Kent',
  ],
  [
    'Violet Union',
    'VUN',
    '#7b25c1',
    '#ffffff',
    'bolt',
    'Petit Romer Kaya Ali Lucas Bastien Nils Maxime Noel Luca Omar',
  ],
  [
    'Harbor Town',
    'HBT',
    '#34cfea',
    '#091c3b',
    'anchor',
    'Egan Cao Gray Banks Pike Felix Boone Troy Brown Ramos Hale',
  ],
  [
    'Easton Rovers',
    'ESR',
    '#222639',
    '#ff7342',
    'star',
    'Marin Rossi Leon Perez Hall Soto Ford Ramos James Dante Ruiz',
  ],
].map(([name, code, shirt, trim, mark, players]) => ({
  name,
  code,
  shirt,
  trim,
  mark,
  players: players.split(' '),
}))
export const numbers = [1, 2, 4, 5, 3, 6, 8, 7, 11, 10, 9]
export const stages = ['Quarter-finals', 'Semi-finals', 'Final']
export type Fixture = { a: number; b: number; x?: number; y?: number; pens?: number[] }
export type TableRow = {
  id: number
  p: number
  w: number
  d: number
  l: number
  gf: number
  ga: number
  pts: number
}
export type Competition = {
  mode: 'League' | 'Cup'
  coop?: boolean
  user: number
  rounds: Fixture[][]
  round: number
  finished: boolean
  champion?: number
}
export function generate(mode: Competition['mode'], user: number): Competition {
  const ids = clubs.map((_, i) => i).filter((i) => i !== user)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor((i + 1) * Math.random())
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  ids.unshift(user)
  const rounds: Fixture[][] = []
  for (let r = 0; r < (mode === 'Cup' ? 1 : 7); r++) {
    rounds.push(ids.slice(0, 4).map((a, i) => ({ a, b: ids[7 - i] })))
    ids.splice(1, 0, ids.pop()!)
  }
  return { mode, user, rounds, round: 0, finished: false }
}
export function standings(c: Competition) {
  const rows: TableRow[] = clubs.map((_, id) => ({ id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }))
  for (const f of c.rounds.flat()) {
    if (f.x == null || f.y == null) continue
    for (const [id, x, y] of [
      [f.a, f.x, f.y],
      [f.b, f.y, f.x],
    ]) {
      const team = rows[id]
      team.p++
      team.gf += x
      team.ga += y
      if (x > y) {
        team.w++
        team.pts += 3
      } else if (x === y) {
        team.d++
        team.pts++
      } else team.l++
    }
  }
  return rows.sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.id - b.id)
}
export const winner = (f: Fixture) => (f.x! > f.y! || (f.pens && f.pens[0] > f.pens[1]) ? f.a : f.b)
function simulate(f: Fixture, cup: boolean) {
  const goals = () => Math.floor(3 * Math.random() + 2 * Math.random() ** 4)
  f.x = goals()
  f.y = goals()
  if (cup && f.x === f.y) f.pens = Math.random() < 0.5 ? [4, 3] : [3, 4]
}
export function advance(c: Competition, x: number, y: number, pens?: number[]) {
  Object.assign(c.rounds[c.round][0], { x, y, pens })
  for (;;) {
    const games = c.rounds[c.round]
    for (const g of games) if (g.x == null) simulate(g, c.mode === 'Cup')
    if (c.mode === 'League') {
      if (c.round === 6) {
        c.finished = true
        c.champion = standings(c)[0].id
      } else c.round++
      return
    }
    const ids = games.map(winner)
    if (ids.length === 1) {
      c.finished = true
      c.champion = ids[0]
      return
    }
    const next: Fixture[] = []
    for (let i = 0; i < ids.length; i += 2) next.push({ a: ids[i], b: ids[i + 1] })
    c.rounds.push(next)
    c.round++
    if (ids[0] === c.user) return
  }
}
