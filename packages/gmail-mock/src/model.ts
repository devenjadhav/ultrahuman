export interface Header {
  name: string
  value: string
}
export interface Part {
  partId: string
  mimeType: string
  filename: string
  headers: Header[]
  body: { size: number; data?: string; attachmentId?: string }
  parts?: Part[]
}
export interface Message {
  id: string
  threadId: string
  historyId: string
  internalDate: string
  labelIds: string[]
  payload: Part
  raw: string
  sizeEstimate: number
  snippet: string
  searchText: string
  trashRestore?: string[]
  attachments: Record<string, string>
}
export interface Label {
  id: string
  name: string
  type: 'system' | 'user'
  color?: { backgroundColor: string; textColor: string }
  labelListVisibility?: string
  messageListVisibility?: string
}
export type Change =
  'messagesAdded' | 'messagesDeleted' | 'labelsAdded' | 'labelsRemoved'
export interface Event {
  id: number
  kind: Change
  message: Pick<Message, 'id' | 'threadId' | 'labelIds'>
  labels: string[]
}
export interface Box {
  calendar?: import('./calendar.ts').MockCalendar
  vacation?: Record<string, unknown>
  sendAs?: Record<string, unknown>
  user: string
  seq: number
  cursor: number
  floor: number
  history: Event[]
  messages: Record<string, Message>
  drafts: Record<string, string>
  labels: Record<string, Label>
  threadHistory: Record<string, string>
}
export function header(headers: Header[], name: string) {
  return (
    headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ??
    ''
  )
}
export function record(box: Box, m: Message, kind: Change, labels: string[]) {
  const id = ++box.cursor
  box.threadHistory[m.threadId] = m.historyId = String(id)
  box.history.push({
    id,
    kind,
    labels,
    message: { id: m.id, threadId: m.threadId, labelIds: [...m.labelIds] },
  })
}
export function parseMail(
  bytes: Buffer,
  id: string,
  threadId: string,
  labels: string[],
  date: number,
): Message {
  const attachments: Record<string, string> = {}
  const texts: string[] = []
  function parse(source: string, partId: string): Part {
    const normalized = source.replace(/\r?\n/g, '\r\n')
    const split = normalized.indexOf('\r\n\r\n')
    const head = split < 0 ? normalized : normalized.slice(0, split)
    const content = split < 0 ? '' : normalized.slice(split + 4)
    const headers = head
      .replace(/\r\n[ \t]+/g, ' ')
      .split('\r\n')
      .flatMap((line) => {
        const i = line.indexOf(':')
        if (i < 1) return []
        const value = Buffer.from(line.slice(i + 1).trim(), 'latin1').toString()
        return [
          {
            name: line.slice(0, i),
            value: value.replace(
              /=\?[^?]+\?([bq])\?([^?]*)\?=/gi,
              (_, enc: string, data: string) =>
                enc.toUpperCase() === 'B'
                  ? Buffer.from(data, 'base64').toString()
                  : Buffer.from(
                      data
                        .replace(/_/g, ' ')
                        .replace(/=([\da-f]{2})/gi, (_, h: string) =>
                          String.fromCharCode(parseInt(h, 16)),
                        ),
                      'latin1',
                    ).toString(),
            ),
          },
        ]
      })
    const ct = header(headers, 'Content-Type') || 'text/plain'
    const param = (s: string, key: string) =>
      new RegExp('(?:^|;)\\s*' + key + '=(?:"([^"]*)"|([^;\\s]+))', 'i')
        .exec(s)
        ?.slice(1)
        .find(Boolean) ?? ''
    const filename =
      param(header(headers, 'Content-Disposition'), 'filename') ||
      param(ct, 'name')
    const mimeType = ct.split(';')[0]!.trim().toLowerCase()
    const part: Part = {
      partId,
      headers,
      mimeType,
      filename,
      body: { size: 0 },
    }
    const boundary = param(ct, 'boundary')
    if (mimeType.startsWith('multipart/') && boundary) {
      part.parts = []
      let lines: string[] | undefined
      for (const line of content.split('\r\n')) {
        if (
          line.trimEnd() === '--' + boundary ||
          line.trimEnd() === '--' + boundary + '--'
        ) {
          if (lines)
            part.parts.push(
              parse(
                lines.join('\r\n'),
                (partId ? partId + '.' : '') + part.parts.length,
              ),
            )
          if (line.trimEnd().endsWith(boundary + '--')) break
          lines = []
        } else lines?.push(line)
      }
    } else {
      const enc = header(headers, 'Content-Transfer-Encoding').toLowerCase()
      const data =
        enc === 'base64'
          ? Buffer.from(content, 'base64')
          : Buffer.from(
              enc === 'quoted-printable'
                ? content
                    .replace(/=\r\n/g, '')
                    .replace(/=([\da-f]{2})/gi, (_, h: string) =>
                      String.fromCharCode(parseInt(h, 16)),
                    )
                : content,
              'latin1',
            )
      if (!filename && mimeType.startsWith('text/'))
        texts.push(
          data
            .toString()
            .replace(/<style[^>]*>[\s\S]*?<\/style>|<[^>]+>/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim(),
        )
      part.body.size = data.length
      if (filename || data.length > 262144) {
        const key = id + '-' + (partId || '0')
        attachments[key] = data.toString('base64url')
        part.body.attachmentId = key
      } else part.body.data = data.toString('base64url')
    }
    return part
  }
  const payload = parse(bytes.toString('latin1'), '')
  return {
    id,
    threadId,
    historyId: '1',
    internalDate: String(date),
    labelIds: [...new Set(labels)],
    payload,
    raw: bytes.toString('base64url'),
    sizeEstimate: bytes.length,
    snippet: (texts[0] ?? '').slice(0, 160),
    searchText: texts.join(' '),
    attachments,
  }
}
