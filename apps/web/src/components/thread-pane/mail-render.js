// The workspace currently publishes raw .ts entry points. Vite resolves these at runtime.
export {
  buildEmailDocument,
  observeEmailFrame,
  sanitizeEmailHtml,
  splitQuotedHtml,
  splitQuotedText,
  textToHtml,
  findUnsubscribe,
} from '@ultrahuman/mail-render'
