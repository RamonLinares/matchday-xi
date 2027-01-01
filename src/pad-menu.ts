import type { Pad } from './controllers'

// Use the existing buttons, selects and sliders so controller and mouse take
// exactly the same paths through setup, competitions, pause and results.
function show(el: HTMLElement | null | undefined) {
  if (!el) return
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest' })
}
function press(el: HTMLElement) {
  const cmd = el.dataset.act
  el.click()
  // The team pickers and player count rebuild the setup sheet.
  if (
    cmd &&
    /^(user-|cpu-|players-|office-|market-|slot-|auto$|prev$|next$|swap$|fixtures$|table$)/.test(cmd)
  )
    show(document.querySelector<HTMLElement>('[data-act="' + cmd + '"]'))
}
export function padMenu(pad: Pad, root: HTMLElement, screen: string, side: number) {
  const find = (s: string) => root.querySelector<HTMLElement>(s)
  const modal = root instanceof HTMLDialogElement
  const dir = pad.direction
  if (pad.pressed(1)) {
    find(modal ? '[data-act="close"]' : '.back, [data-act="home"]')?.click()
    return
  }
  if (pad.pressed(9)) {
    find(modal ? '[data-act="resume"], [data-act="close"]' : '.primary')?.click()
    return
  }
  if (!modal && root.classList.contains('manager-hub') && (pad.pressed(4) || pad.pressed(5))) {
    const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('.office-tabs button'))
    const i = tabs.findIndex((b) => b.getAttribute('aria-pressed') === 'true')
    press(tabs[(i + tabs.length + (pad.pressed(5) ? 1 : -1)) % tabs.length])
    return
  }
  if (!modal && screen === 'setup') {
    if (pad.pressed(3)) {
      find('[data-act="controls"]')?.click()
      return
    }
    if (pad.pressed(4) || pad.pressed(5)) {
      const team = side === 1 && find('[data-act="players-2"][aria-pressed=true]') ? 'cpu' : 'user'
      const button = find('[data-act="' + team + '-' + (pad.pressed(4) ? 'prev' : 'next') + '"]')
      if (button) press(button)
      return
    }
  }
  if (modal && (root.classList.contains('controls') || root.classList.contains('squad'))) {
    if (dir) root.scrollBy({ top: dir === 'down' || dir === 'right' ? 135 : -135 })
    if (pad.pressed(0)) find('[data-act="close"]')?.click()
    return
  }
  const items = Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled), select, input')).filter(
    (el) =>
      el.offsetWidth &&
      !el.matches('header *, [data-act="close"].tool,.players [aria-pressed=false],.pick button:first-child'),
  )
  const primary = find('.primary')
  const focused = items.find((el) => el === document.activeElement)
  const current = focused ?? primary ?? items[0]
  if (!current) return
  if (dir === 'up' || dir === 'down') {
    const n = items.indexOf(current) + (dir === 'down' ? 1 : -1)
    show(items[(n + items.length) % items.length])
    return
  }
  const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0
  if (dx || pad.pressed(0)) {
    if (current instanceof HTMLSelectElement || current instanceof HTMLInputElement) {
      if (current instanceof HTMLSelectElement)
        current.selectedIndex = (current.selectedIndex + (dx || 1) + current.length) % current.length
      else current.value = String(Number(current.value) + (dx || 1) * 5)
      current.dispatchEvent(new Event('input', { bubbles: true }))
      show(current)
      return
    }
    const changeMode = current.closest('.players') || (current === primary && dx && find('.players'))
    if (changeMode) {
      if (!dx) {
        show(primary)
        return
      }
      const options = Array.from(changeMode.querySelectorAll('button'))
      const i = options.findIndex((b) => b.getAttribute('aria-pressed') === 'true')
      press(options[(i + dx + options.length) % options.length])
      return
    }
    if (dx) {
      const pair = current.closest('.team, .round, .tabs')
      const options = pair?.querySelectorAll<HTMLButtonElement>('.pick button, .round button, .tabs button')
      if (options?.length) press(options[dx < 0 ? 0 : options.length - 1])
      else show(items[(items.indexOf(current) + dx + items.length) % items.length])
      return
    }
    press(current)
  }
}
