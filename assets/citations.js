/* Each citation also works offline without JavaScript. */
;(() => {
  'use strict'
  for (const button of document.querySelectorAll('button.copy')) {
    const details = button.closest('details')
    const label = button.querySelector('span')
    const text = details.querySelector('pre')
    const original = label.textContent
    let timer = 0
    let epoch = 0
    function clearStatus() {
      clearTimeout(timer)
      epoch++
      label.textContent = original
    }
    details.addEventListener('toggle', () => {
      if (!details.open) clearStatus()
    })
    button.hidden = false
    button.addEventListener('click', async () => {
      clearStatus()
      const attempt = epoch
      let copied = false
      try {
        await navigator.clipboard.writeText(text.textContent)
        copied = true
      } catch {
        if (!details.open || attempt !== epoch) return
        // Local files and permission settings can disable the Clipboard API.
        const selection = window.getSelection()
        const range = document.createRange()
        range.selectNodeContents(text)
        selection.removeAllRanges()
        selection.addRange(range)
        try { copied = document.execCommand('copy') } catch {}
        if (copied) selection.removeAllRanges()
      }
      if (!details.open || attempt !== epoch) return
      const shortcut = /Mac/.test(navigator.platform) ? '⌘C' : 'Ctrl+C'
      label.textContent = copied ? 'Copied' : 'Text selected. Press ' + shortcut + ' to copy.'
      timer = setTimeout(clearStatus, copied ? 1900 : 6000)
    })
  }
})()
