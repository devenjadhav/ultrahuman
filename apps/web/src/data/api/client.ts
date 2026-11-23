import type { Attachment, ListPage } from '@ultrahuman/core'
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
type Flight = {
  promise: Promise<unknown>
  controller: AbortController
  users: number
  listeners: Set<(page: ListPage) => void>
  latest?: ListPage
}
export class Client {
  private flights = new Map<string, Flight>()
  constructor(
    readonly base: string,
    private fetcher: typeof fetch = (...args) => fetch(...args),
    readonly timeout = 8000,
  ) {}
  private async request<T>(
    path: string,
    method: string,
    signal?: AbortSignal,
    body?: unknown,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const timed = AbortSignal.timeout(this.timeout)
      try {
        const response = await this.fetcher(new URL(path, this.base), {
          method,
          signal: signal ? AbortSignal.any([signal, timed]) : timed,
          ...(body === undefined
            ? {}
            : {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              }),
        })
        if (!response.ok)
          throw new ApiError(
            response.status,
            (await response.text()) || response.statusText,
          )
        return response.status === 204
          ? (undefined as T)
          : await response.json()
      } catch (error) {
        if (
          signal?.aborted ||
          method !== 'GET' ||
          attempt >= 2 ||
          (error instanceof ApiError && error.status < 500) ||
          error instanceof SyntaxError
        )
          throw error
      }
    }
  }
  upload(
    path: string,
    file: Blob,
    signal?: AbortSignal,
    onProgress?: (percent: number) => void,
  ) {
    return new Promise<Attachment>((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason)
        return
      }
      const request = new XMLHttpRequest()
      const abort = () => request.abort()
      request.open('POST', new URL(path, this.base))
      request.responseType = 'json'
      request.setRequestHeader('Content-Type', 'application/octet-stream')
      request.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress?.((100 * e.loaded) / e.total)
      }
      request.onloadend = () => signal?.removeEventListener('abort', abort)
      request.onabort = () =>
        reject(new DOMException('Upload cancelled', 'AbortError'))
      request.onerror = () => reject(new Error('Attachment upload failed'))
      request.onload = () => {
        if (
          request.status >= 200 &&
          request.status < 300 &&
          request.response?.id
        )
          resolve(request.response)
        else
          reject(
            new ApiError(
              request.status,
              request.response?.error ?? 'Attachment upload failed',
            ),
          )
      }
      signal?.addEventListener('abort', abort, { once: true })
      request.send(file)
    })
  }
  put<T>(path: string, body: unknown) {
    return this.request<T>(path, 'PUT', undefined, body)
  }
  patch<T>(path: string, body: unknown) {
    return this.request<T>(path, 'PATCH', undefined, body)
  }
  delete<T>(path: string) {
    return this.request<T>(path, 'DELETE')
  }
  searchPage(
    path: string,
    preview: (page: ListPage) => void,
    signal?: AbortSignal,
  ) {
    return this.shared(
      path + '#ndjson',
      (controller, publish) => this.readSearch(path, publish, controller),
      signal,
      preview,
    )
  }
  private async readSearch(
    path: string,
    preview: (page: ListPage) => void,
    signal?: AbortSignal,
  ) {
    const timeout = AbortSignal.timeout(120000)
    const response = await this.fetcher(new URL(path, this.base), {
      headers: { Accept: 'application/x-ndjson' },
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    })
    if (!response.ok) throw new ApiError(response.status, await response.text())
    if (!response.headers.get('content-type')?.includes('application/x-ndjson'))
      return (await response.json()) as ListPage
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let final: ListPage | undefined
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let end
        while ((end = buffer.indexOf('\n')) >= 0) {
          const page = JSON.parse(buffer.slice(0, end)) as ListPage
          buffer = buffer.slice(end + 1)
          if (page.partialReason === 'pending') preview(page)
          else final = page
        }
      }
    } finally {
      reader.releaseLock()
    }
    if (!final) throw new Error('Search stream interrupted')
    return final
  }
  post<T>(path: string, body: unknown) {
    return this.request<T>(path, 'POST', undefined, body)
  }
  invalidate(path: string) {
    // Existing readers finish independently. A subsequent read starts fresh.
    this.flights.delete(path)
    this.flights.delete(path + '#ndjson')
  }
  get<T>(path: string, signal?: AbortSignal): Promise<T> {
    return this.shared(
      path,
      (controller) => this.request<T>(path, 'GET', controller),
      signal,
    )
  }
  private shared<T>(
    path: string,
    start: (
      signal: AbortSignal,
      preview: (page: ListPage) => void,
    ) => Promise<T>,
    signal?: AbortSignal,
    preview?: (page: ListPage) => void,
  ): Promise<T> {
    if (signal?.aborted) return Promise.reject(signal.reason)
    let flight = this.flights.get(path)
    if (!flight) {
      const controller = new AbortController()
      flight = {
        controller,
        users: 0,
        listeners: new Set(),
        promise: start(controller.signal, (page) => {
          flight!.latest = page
          for (const listener of flight!.listeners) listener(page)
        }),
      }
      this.flights.set(path, flight)
    }
    const f = flight
    f.users++
    if (preview) {
      f.listeners.add(preview)
      if (f.latest) preview(f.latest)
    }
    return new Promise((resolve, reject) => {
      let done = false
      const release = () => {
        if (done) return
        done = true
        if (preview) f.listeners.delete(preview)
        signal?.removeEventListener('abort', abort)
        if (--f.users === 0) {
          if (this.flights.get(path) === f) this.flights.delete(path)
          f.controller.abort()
        }
      }
      const abort = () => {
        release()
        reject(signal?.reason)
      }
      signal?.addEventListener('abort', abort, { once: true })
      f.promise.then(
        (value) => {
          release()
          resolve(value as T)
        },
        (error) => {
          release()
          reject(error)
        },
      )
    })
  }
}
