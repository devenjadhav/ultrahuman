import type { Attachment } from '@ultrahuman/core'

type Request = {
  base: string
  accountId: string
  draftId: string
  file: File
  contentId?: string
  signal: AbortSignal
  progress: (percent: number) => void
  preview: boolean
}
export function uploadAttachment({
  base,
  accountId,
  draftId,
  file,
  contentId,
  signal,
  progress,
  preview,
}: Request): Promise<Attachment> {
  return new Promise((resolve, reject) => {
    const request = preview ? new FileReader() : new XMLHttpRequest()
    const abort = () => request.abort()
    function finish() {
      signal.removeEventListener('abort', abort)
    }
    request.onabort = () => {
      finish()
      reject(new DOMException('Upload cancelled', 'AbortError'))
    }
    request.onerror = () => {
      finish()
      reject(Error('Attachment failed'))
    }
    if (signal.aborted) {
      reject(new DOMException('Upload cancelled', 'AbortError'))
      return
    }
    signal.addEventListener('abort', abort, { once: true })
    const onProgress = (e: ProgressEvent) => {
      if (e.lengthComputable) progress((100 * e.loaded) / e.total)
    }
    if (request instanceof FileReader) {
      request.onprogress = onProgress
      request.onload = () => {
        finish()
        resolve({
          id: contentId ?? crypto.randomUUID(),
          messageId: draftId,
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          isInline: !!contentId,
          contentId,
          url: String(request.result),
        })
      }
      request.readAsDataURL(file)
    } else {
      const url = new URL(
        '/api/' + encodeURIComponent(accountId) + '/attachments',
        base,
      )
      url.searchParams.set('filename', file.name)
      url.searchParams.set('mimeType', file.type || 'application/octet-stream')
      if (contentId) url.searchParams.set('contentId', contentId)
      request.open('POST', url)
      request.upload.onprogress = onProgress
      request.responseType = 'json'
      request.setRequestHeader('Content-Type', 'application/octet-stream')
      request.onload = () => {
        finish()
        const a = request.response as Attachment | undefined
        if (
          request.status < 200 ||
          request.status >= 300 ||
          !a?.id ||
          !a.messageId
        ) {
          reject(Error('Attachment failed'))
          return
        }
        resolve(a)
      }
      request.send(file)
    }
  })
}
export function attachmentPreview(a: Attachment, base: string) {
  if (!a.url) return ''
  if (
    /^data:image\/(?:png|jpeg|webp|avif|gif);base64,[a-z\d+/=\s]+$/i.test(a.url)
  )
    return a.url
  try {
    if (
      /[\\\x00-\x20]/.test(a.url) ||
      /(?:^|\/)(?:\.|%2e){1,2}(?=\/|$)/i.test(a.url)
    )
      return ''
    const url = new URL(a.url, base)
    const parts = url.pathname.split('/')
    if (
      url.origin === new URL(base).origin &&
      /^https?:$/.test(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      parts.length === 6 &&
      parts[1] === 'api' &&
      !!parts[2] &&
      parts[3] === 'attachments' &&
      decodeURIComponent(parts[4]!) === a.messageId &&
      decodeURIComponent(parts[5]!) === a.id
    )
      return url.href
  } catch {
    /* Broken provider metadata leaves the attachment label visible. */
  }
  return ''
}

const blockedExtensions = new Set(
  'ade adp apk bat chm cmd com cpl dll dmg exe hta ins isp jar js jse lib lnk mde msc msi msp mst nsh pif scr sct shb sys vb vbe vbs vxd wsc wsf wsh cab'.split(
    ' ',
  ),
)
export function filterFiles(files: File[]) {
  const blocked = files.filter((f) =>
    blockedExtensions.has(
      f.name.toLowerCase().split('.').slice(1).at(-1) ?? '',
    ),
  )
  const allowed = files.filter((f) => !blocked.includes(f)),
    empty = allowed.filter((f) => !f.size)
  const list = allowed.filter((f) => f.size)
  let issue: { title: string; text: string } | undefined
  if (blocked.length && empty.length)
    issue = {
      title: '',
      text:
        blocked.length +
        empty.length +
        ' files have been blocked for security reasons or because they had no content.',
    }
  else if (blocked.length)
    issue = {
      title: '',
      text:
        blocked.length === 1
          ? '"' + blocked[0]!.name + '" has been blocked for security reasons.'
          : blocked.length + ' files have been blocked for security reasons.',
    }
  else if (empty.length)
    issue = {
      title: empty.length === 1 ? 'File is empty…' : 'Some files are empty…',
      text:
        (empty.length === 1
          ? '"' + empty[0]!.name + '" has no content.'
          : 'Some of these files have no content.') +
        '\n\nThis can happen if you attach a file while it is being saved. Please try again.',
    }
  return { list, issue }
}
