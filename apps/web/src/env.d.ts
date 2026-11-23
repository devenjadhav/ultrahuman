/// <reference types="vite/client" />
interface Window {
  NativeApi?: {
    getServerBaseUrl(): string | Promise<string>
    createNotification?(event: {
      id: string
      accountId: string
      threadId: string
      title: string
      body: string
    }): Promise<void>
  }
}
