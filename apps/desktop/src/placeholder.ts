import type {} from './native-api'
const status = document.querySelector('#status')!
window.NativeApi.getServerBaseUrl()
  .then((url) => {
    status.textContent = 'Sync service connected at ' + url
  })
  .catch(() => {
    status.textContent = 'Local sync service unavailable.'
  })
window.NativeApi.onDeepLink((link) => {
  document.querySelector('#route')!.textContent =
    link.type === 'add-account' ? 'Add an email account' : link.type === 'thread' ? 'Open thread ' + link.threadId : 'Compose to ' + link.to.join(', ')
})
