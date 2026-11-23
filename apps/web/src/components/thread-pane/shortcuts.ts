import { useEffect, useRef } from 'react'
import { ShortcutEngine } from '@ultrahuman/core/shortcuts'
import type { ThreadPaneController } from './contracts'
export function useReaderKeys(
  enabled: boolean,
  controller: ThreadPaneController,
  navigate?: (direction: 1 | -1) => void,
  popOut?: (kind: 'reply' | 'replyAll' | 'forward') => void,
) {
  const current = useRef({ controller, navigate, popOut })
  current.current = { controller, navigate, popOut }
  useEffect(() => {
    if (!enabled) return
    const engine = new ShortcutEngine()
    engine.pushScope('thread')
    const bindings = {
      n: 'nextMessage',
      p: 'prevMessage',
      'ctrl+alt+n': 'nextMessage',
      'ctrl+alt+p': 'prevMessage',
      'g g': 'firstMessage',
      home: 'firstMessage',
      'shift+p': 'firstMessage',
      'mod+up': 'firstMessage',
      'shift+g': 'lastMessage',
      end: 'lastMessage',
      'shift+n': 'lastMessage',
      'mod+down': 'lastMessage',
      o: 'toggleExpansion',
      'shift+o': 'toggleAll',
      'shift+h': 'toggleDetails',
      enter: 'enter',
      escape: 'back',
      backspace: 'back',
      r: 'reply',
      a: 'replyAll',
      f: 'forward',
      e: 'archive',
      'shift+e': 'unarchive',
      u: 'read',
      s: 'star',
      h: 'remind',
      l: 'labels',
      v: 'move',
      'shift+m': 'mute',
      '!': 'spam',
      '#': 'trash',
      delete: 'trash',
      'mod+u': 'unsubscribe',
      'mod+p': 'print',
      'mod+o': 'openLinksAndAttachments',
      i: 'summarize',
    } as const
    for (const [keys, action] of Object.entries(bindings)) {
      engine.register({
        keys,
        scope: 'thread',
        run: () => current.current.controller[action](),
      })
    }
    for (const [keys, direction] of [
      ['j', 1],
      ['k', -1],
    ] as const)
      engine.register({
        keys,
        scope: 'thread',
        run: () => current.current.navigate?.(direction),
      })
    for (const [keys, fn, step] of [
      ['up', 'scrollStep', -1],
      ['down', 'scrollStep', 1],
      ['ctrl+alt+k', 'scrollStep', -1],
      ['ctrl+alt+j', 'scrollStep', 1],
      ['space', 'scrollPage', 1],
      ['pagedown', 'scrollPage', 1],
      ['shift+space', 'scrollPage', -1],
      ['pageup', 'scrollPage', -1],
      ['left', 'scrollAcross', -1],
      ['right', 'scrollAcross', 1],
    ] as const)
      engine.register({
        keys,
        scope: 'thread',
        run: () => current.current.controller[fn](step),
      })
    for (const [keys, kind] of [
      ['shift+r', 'reply'],
      ['shift+a', 'replyAll'],
      ['shift+enter', 'replyAll'],
      ['shift+f', 'forward'],
    ] as const) {
      engine.register({
        keys,
        scope: 'thread',
        run: () => current.current.popOut?.(kind),
      })
    }
    const key = (event: KeyboardEvent) => {
      const target = event.target as Element | null
      if (
        target?.closest?.(
          'dialog,input,textarea,select,[contenteditable=true],.MessagePane-inlineCompose',
        ) ||
        (event.key === 'Enter' && target?.closest?.('a,button'))
      )
        return
      engine.dispatch(event)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [enabled])
}
