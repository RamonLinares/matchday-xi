import { readFileSync as file, writeFileSync, readdirSync } from 'node:fs'
const root = 'dist',
  read = (path) => file(root + path, 'utf8')
const uri = (path, type) => 'data:' + type + ';base64,' + file(root + path).toString('base64')
const audio = {}
for (const n of readdirSync(root + '/audio')) audio[n.split('.')[0]] = uri('/audio/' + n, 'audio/mpeg')
const html = read('/index.html')
  .replace(/<link rel="stylesheet".*?href="([^"]+)">/, (_, path) => {
    const css = read(path).replace(
      /url\(["']?(\/[^"')]+)["']?\)/g,
      (_, p) => 'url(' + uri(p, p.endsWith('.woff2') ? 'font/woff2' : 'image/png') + ')',
    )
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module".*?src="([^"]+)"><\/script>/, (_, path) => {
    const js = read(path)
      .replace(/\/\/# sourceMappingURL=.*/, '')
      .replace(/<\/script/gi, '<\\/script')
    return '<script type="module">window.matchAudio=' + JSON.stringify(audio) + ';\n' + js + '\n</script>'
  })
const notices =
  read('/Player-credits.txt') +
  '\n' +
  ['three', '@fontsource/anton', '@fontsource/barlow', '@fontsource/barlow-condensed']
    .map((n) => n + '\n' + file('node_modules/' + n + '/LICENSE', 'utf8'))
    .join('\n')
writeFileSync('dist/Third-party-notices.txt', notices)
writeFileSync('Matchday-XI.html', html + '\n<!--\n' + notices.replaceAll('--', '—') + '\n-->')
