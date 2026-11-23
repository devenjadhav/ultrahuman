import {useRef, type ReactNode} from 'react'
import type {Attachment, Message} from '@ultrahuman/core'
import type {useDispatchModifier} from '../../data/hooks'
import type { Invite, RSVP, Summary } from './Cards'

export type ThreadAction = 'archive'|'unarchive'|'trash'|'snooze'|'remind'|'star'|'read'|'label'|'move'|'spam'|'mute'|'unsubscribe'
export type Ticket = ReturnType<ReturnType<typeof useDispatchModifier>>
export type ComposeKind = 'reply'|'replyAll'|'forward'
export interface ComposeIntent {kind:ComposeKind;messageId:string;threadId:string}
export interface ThreadPaneController {
  readonly messageId:string
  nextMessage():void; prevMessage():void; firstMessage():void; lastMessage():void
  expand():void; collapse():void; toggleExpansion():void; toggleAll():void; toggleDetails():void; toggleQuoted():void
  enter():void; back():void
  reply(messageId?:string):void; replyAll(messageId?:string):void; forward(messageId?:string):void; dismissCompose():void
  openAttachment(index?:number):void; archive():void; unarchive():void; trash():void; star():void; read():void
  unsubscribe():void; print():void; summarize():void; snooze():void; remind():void; labels():void; move():void; spam():void; mute():void
}
export const useThreadPaneController = () => useRef<ThreadPaneController>(null)
export interface ThreadPaneProps {
  accountId:string; threadId:string; isVisible?:boolean; markRead?:boolean; standaloneKeys?:boolean
  renderInlineCompose?(intent:ComposeIntent):ReactNode
  onComposeIntent?(intent:ComposeIntent):void
  onThreadActionCompleted?(action:ThreadAction,ticket:Ticket):void
  onBack?():void; onNavigateThread?(direction:1|-1):void
  invites?:Record<string,Invite>; onRsvp?(messageId:string,response:RSVP):void
  summary?:Summary; onSummarize?():void
  messageStatus?(message:Message): {readStatus?:string;via?:string}|undefined
  renderNudge?:ReactNode
}
export interface PreviewState {files:Attachment[];index:number}
