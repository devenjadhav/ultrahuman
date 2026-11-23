/// <reference types="vite/client" />
interface Window {
 NativeApi?: { getServerBaseUrl(): string | Promise<string>; showNotification?(event: Extract<import('@ultrahuman/core').ServerEvent,{type:'notification'}>): void }
}
