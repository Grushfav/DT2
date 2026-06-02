export function scrollToSection(id) {
  const el = document.getElementById(id)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (history.replaceState) {
      history.replaceState(null, '', `#${id}`)
    }
  }
}
