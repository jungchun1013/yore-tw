const en = document.documentElement.lang === 'en'
const language = document.querySelector('.language')
language.href = new URL(document.querySelector(en ? 'link[hreflang^="zh"]' : 'link[hreflang="en"]').href).pathname
language.textContent = en ? '繁中' : 'EN'
language.onclick = () => { language.hash = location.hash }

const theme = document.querySelector('#theme')
function setTheme(dark) {
  theme.setAttribute('aria-pressed', String(dark))
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}
theme.ariaLabel = en ? 'Dark mode' : '深色模式'
setTheme(document.documentElement.dataset.theme === 'dark')
theme.onclick = () => {
  setTheme(theme.getAttribute('aria-pressed') !== 'true')
  try { localStorage.setItem('miniatures-theme', document.documentElement.dataset.theme) } catch {}
}

for (const group of document.querySelectorAll('.compare')) {
  const buttons = group.querySelectorAll('.switch button')
  const figures = group.querySelectorAll('figure')
  function select(i) {
    figures.forEach((item,j) => {
      item.hidden = i !== j
      buttons[j].setAttribute('aria-pressed', String(i === j))
    })
  }
  buttons.forEach((button,i) => { button.onclick = () => select(i) })
  select(0)
}
const dialog = document.querySelector('dialog')
const zoomed = dialog.querySelector('.zoomed')
for (const photo of document.querySelectorAll('.photo')) {
  const caption = photo.nextElementSibling.textContent
  photo.ariaLabel = (en ? 'Enlarge · ' : '放大　') + caption
  photo.onclick = () => {
    zoomed.replaceChildren(...Array.from(photo.children, el => el.cloneNode(true)))
    zoomed.querySelector('img').alt = caption
    dialog.ariaLabel = caption
    dialog.showModal()
    dialog.scrollTop = 0
    dialog.scrollLeft = (dialog.scrollWidth - dialog.clientWidth)/2
  }
}
dialog.onclick = () => dialog.close()
dialog.onclose = () => zoomed.replaceChildren()
