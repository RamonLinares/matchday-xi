// Export playable checkpoints without changing the branch, working tree or local saves.
// Run from the repository root. Only --reconstruct needs Vite and the local model archive.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const versions = [
  ['d0bd609e47aa0647a5579ccf152b285d85eefbbd', '01-versus'],
  ['d3da3a055232ff7754678c47defe7c379645b209', '02-coop'],
  ['dde6688d5ede42ebb9a3ea5abec9a8b757d2ce77', '03-sol'],
]
const out = 'artifacts/story'
const git = (...args) => execFileSync('git', args, { maxBuffer: 32 * 1024 * 1024 })
mkdirSync(out, { recursive: true })
for (const [hash, name] of versions) {
  const path = out + '/' + name + '.html'
  const source = hash + ':Matchday-XI.html'
  writeFileSync(path, git('show', source))
  if (!git('hash-object', path).equals(git('rev-parse', source))) throw Error('Copy mismatch for ' + path)
  console.log('Verified', path, hash.slice(0, 7))
}
copyFileSync('Matchday-XI.html', out + '/04-current.html')

if (process.argv.includes('--reconstruct')) {
  const files = {
    'src/model.ts': 'src/model.ts',
    'src/footballer.glb': 'src/footballer.glb',
    'src/view.ts': 'artifacts/previous/view.ts',
    'src/kit.ts': 'artifacts/previous/kit.ts',
    'src/celebration.ts': 'artifacts/previous/celebration.ts',
    'public/cover.png': '.assets/title/previous-cover.png',
    'public/Player-credits.txt': 'docs/previous-player-credits.txt',
  }
  const missing = Object.values(files).filter((file) => !existsSync(file))
  if (missing.length)
    throw Error('This reconstruction requires the original local archive. Missing ' + missing.join(', '))
  const { build } = await import('vite')
  const root = resolve('.assets/story-reconstruction')
  const base = versions[0][0]
  const paths = git(
    'ls-tree',
    '-r',
    '--name-only',
    base,
    'index.html',
    'src',
    'public',
    'scripts/offline.mjs',
  )
    .toString()
    .trim()
    .split('\n')
  for (const path of paths) {
    mkdirSync(dirname(root + '/' + path), { recursive: true })
    writeFileSync(root + '/' + path, git('show', base + ':' + path))
  }
  for (const [dest, source] of Object.entries(files)) copyFileSync(source, root + '/' + dest)
  function edit(name, transform) {
    const path = root + '/' + name
    const before = readFileSync(path, 'utf8')
    const after = transform(before)
    if (before === after) throw Error('Expected to adapt ' + name)
    writeFileSync(path, after)
  }
  // The retired renderer predates multi-angle replay. Go straight from celebration to kickoff.
  edit('src/match.ts', (s) =>
    s.replaceAll(/this\.replay = this\.recorder\.goal\(this, [s0]\)/g, 'this.replay = undefined'),
  )
  edit('index.html', (s) => s.replace('Matchday XI • Football', 'Matchday XI • Player reconstruction'))
  edit('src/main.ts', (s) =>
    s
      .replaceAll("'mx-'", "'mx-story-'")
      .replace(
        'Replays follow the goal celebration. Change angles with C or use Skip to return to play.',
        'Player reconstruction. Press Space to skip a celebration.',
      ),
  )
  edit('scripts/offline.mjs', (s) => s.replace("file('node_modules/", "file('../../node_modules/"))
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    build: { assetsInlineLimit: (file) => (file.endsWith('.glb') ? true : undefined) },
  })
  execFileSync(process.execPath, ['scripts/offline.mjs'], { cwd: root })
  copyFileSync(root + '/Matchday-XI.html', out + '/00-player-reconstruction.html')
  copyFileSync(files['public/Player-credits.txt'], out + '/Player-credits.txt')
  console.log('Reconstructed the retired player in', out + '/00-player-reconstruction.html')
}
