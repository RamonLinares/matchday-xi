import { execFileSync } from 'node:child_process'
execFileSync('node_modules/.bin/tsc', [
  '--ignoreConfig',
  '--target',
  'es2022',
  '--module',
  'nodenext',
  '--skipLibCheck',
  '--outDir',
  'artifacts/sim',
  'src/match.ts',
])
const { Match } = await import('../artifacts/sim/match.js')
for (const style of ['idle', 'forward', 'pass', 'wing']) {
  const totals = []
  for (let n = 0; n < 6; n++) {
    const m = new Match([0, 1], 120, false, 1, () => {})
    const control = { x: 0, z: 0, run: true, actions: new Set() }
    let i = 0
    while (m.phase !== 'over' && i < 30000) {
      const p = m.selected
      if (style !== 'idle') {
        if (m.owner?.side === 0) {
          control.x = 1
          control.z = style === 'wing' && Math.abs(p.z) < 10 ? 0.45 : -p.z / 35
          if (p.x > 28) control.actions.add('shoot')
          else if (style === 'pass' && m.held > 1.3) control.actions.add('pass')
        } else {
          control.x = m.ball.x - p.x
          control.z = m.ball.z - p.z
          if (Math.hypot(control.x, control.z) < 2) control.actions.add('tackle')
        }
      }
      m.tick(1 / 120, control)
      control.actions.clear()
      i++
    }
    totals.push(m.score.join('-') + ' ' + m.shots.join('-') + ' ' + m.passes.join('-'))
  }
  console.log(style, totals)
}
