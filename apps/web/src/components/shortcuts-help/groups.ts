export interface HelpFlags {
  gmail?: boolean
  microsoft?: boolean
  ai?: boolean
  team?: boolean
  demo?: boolean
  sendAndDone?: boolean
  askAIFromCommand?: boolean
  developer?: boolean
}
export function helpGroups(flags: HelpFlags = {}) {
  const gmail = flags.gmail ?? !flags.microsoft
  return {
    developer: [
      {
        name: 'Toggle Theme',
        key: `${'ctralt'} t`,
      },
      {
        name: 'Baseline Grid',
        key: `${'ctralt'} g`,
      },
      {
        name: 'Show Thread Source',
        key: '|',
      },
    ],
    actions: [
      {
        name: 'Superhuman Command',
        key: '⌘ K',
      },
      {
        name: 'Search',
        key: '/',
      },
      {
        name: 'Undo',
        key: 'Z',
      },
      {
        name: 'Ask AI',
        key: '?',
      },
    ],
    messages: [
      {
        name: 'Compose',
        key: 'C',
      },
      {
        name: 'Reply All',
        key: 'enter',
      },
      {
        name: 'Reply',
        key: 'R',
      },
      {
        name: 'Forward',
        key: 'F',
      },
      {
        name: 'Open Links & Attachments',
        key: '⌘ O',
      },
      {
        name: 'Cycle Through Links',
        key: 'tab',
      },
      {
        name: 'Expand Message',
        key: 'O',
      },
      {
        name: 'Expand/Collapse Header',
        key: 'shift H',
      },
      {
        name: 'Expand All Messages',
        key: 'shift O',
      },
      {
        name: 'Show New Messages',
        key: 'shift N',
      },
      {
        name: 'Use Snippet',
        key: '⌘ ;',
      },
    ],
    conversations: [
      {
        name: 'Mark Done (Archive)',
        key: 'E',
      },
      {
        name: 'Mark not Done',
        key: 'shift E',
      },
      {
        name: 'Remind Me (Snooze)',
        key: 'H',
      },
      {
        name: flags.microsoft ? 'Flag' : 'Star',
        key: 'S',
      },
      {
        name: 'Move',
        key: 'V',
        hide: !flags.microsoft,
      },
      {
        name: 'Mark Read or Unread',
        key: 'U',
      },
      {
        name: 'Summarize',
        key: 'I',
        hide: !flags.ai,
      },
      {
        name: 'Mute',
        key: 'shift M',
        hide: flags.microsoft,
      },
      {
        name: flags.microsoft ? 'Delete' : 'Trash',
        key: '#',
      },
      {
        name: flags.microsoft ? 'Mark as Junk Email' : 'Mark as Spam',
        key: '!',
      },
      {
        name: 'Move to Archive, Next',
        key: '[',
        hide: !flags.microsoft,
      },
      {
        name: 'Move to Archive, Previous',
        key: ']',
        hide: !flags.microsoft,
      },
      {
        name: 'Unsubscribe',
        key: '⌘ U',
      },
      {
        name: 'Print',
        key: '⌘ P',
      },
      {
        name: 'Select Conversation',
        key: 'X',
      },
      {
        name: 'Clear Selection',
        key: 'esc',
      },
      {
        name: 'Select All From Here',
        key: 'mod A',
      },
      {
        name: 'Select All',
        key: 'mod shift A',
      },
      {
        name: 'Share Conversation',
        key: 'mod S',
        hide: !flags.team,
      },
      {
        name: 'Comment',
        key: 'M',
        hide: !flags.team,
      },
      {
        name: 'Comment Emoji Reaction',
        key: ':',
        hide: !flags.team,
      },
      {
        name: 'Delete Comment',
        key: 'mod backspace',
        hide: !flags.team,
      },
    ],
    labels: [
      {
        name: 'Move',
        key: 'V',
      },
      {
        name: 'Add or Remove Label',
        key: 'L',
        hide: flags.microsoft,
      },
      {
        name: 'Remove Label',
        key: 'Y',
        hide: flags.microsoft,
      },
      {
        name: 'Remove Label, Next',
        key: '[',
        hide: flags.microsoft,
      },
      {
        name: 'Remove Label, Previous',
        key: ']',
        hide: flags.microsoft,
      },
      {
        name: 'Remove All Labels',
        key: 'shift Y',
        hide: flags.microsoft,
      },
    ],
    navigation: [
      {
        name: 'Next / Previous Conversation',
        key: 'J K',
      },
      {
        name: 'Next / Previous Message',
        key: 'N P',
      },
      {
        name: 'Open',
        key: 'enter',
      },
      {
        name: 'Back',
        key: 'esc',
      },
      {
        name: 'Next Split Inbox',
        key: 'tab',
      },
      {
        name: 'Previous Split Inbox',
        key: 'shift tab',
      },
      {
        name: flags.microsoft ? 'Open Folder Menu' : 'Open Label Menu',
        key: '←',
      },
      {
        name: 'Page Down',
        key: 'space',
      },
      {
        name: 'Page Up',
        key: 'shift space',
      },
      {
        name: 'Jump to Top',
        key: '⌘ ↑',
      },
      {
        name: 'Jump to Bottom',
        key: '⌘ ↓',
      },
      {
        name: 'Switch Accounts',
        key: `${'ctralt'} 1-9`,
        hide: flags.demo,
      },
      {
        name: 'Superhuman Focus',
        key: '→ ← ↓ ↑',
      },
    ],
    windows: [
      {
        name: 'New Tab',
        key: '⌘ T',
      },
      {
        name: 'Next Tab',
        key: '⌘ shift ]',
      },
      {
        name: 'Previous Tab',
        key: '⌘ shift [',
      },
      {
        name: 'Close Tab',
        key: '⌘ W',
      },
      {
        name: 'Increase Font Size',
        key: '⌘ =',
      },
      {
        name: 'Decrease Font Size',
        key: '⌘ -',
      },
      {
        name: 'Reset Font Size',
        key: '⌘ 0',
      },
      {
        name: 'Find Within Page',
        key: '⌘ F',
      },
      {
        name: 'Copy Private Link',
        key: `${'ctralt'} /`,
      },
    ],
    folders: [
      {
        name: 'Go to Inbox',
        key: 'G then I',
      },
      {
        name: 'Go to Important',
        key: 'G then I',
      },
      {
        name: 'Go to Other',
        key: 'G then O',
      },
      {
        name: 'Go to Starred',
        key: 'G then S',
        hide: !gmail,
      },
      {
        name: 'Go to Drafts',
        key: 'G then D',
      },
      {
        name: 'Go to Sent',
        key: 'G then T',
      },
      {
        name: 'Go to Done',
        key: 'G then E',
      },
      {
        name: 'Go to Reminders',
        key: 'G then H',
      },
      {
        name: 'Go to Muted',
        key: 'G then M',
        hide: flags.microsoft,
      },
      {
        name: 'Go to Snippets',
        key: 'G then ;',
      },
      {
        name: flags.microsoft ? 'Go to Junk Email' : 'Go to Spam',
        key: 'G then !',
      },
      {
        name: flags.microsoft ? 'Go to Deleted Items' : 'Go to Trash',
        key: 'G then #',
      },
      {
        name: 'Go to All Mail',
        key: 'G then A',
      },
      flags.microsoft
        ? {
            name: 'Go to Folder …',
            key: 'G then F',
          }
        : {
            name: 'Go to Label …',
            key: 'G then L',
          },
    ],
    compose: [
      {
        name: 'To',
        key: '⌘ shift O',
      },
      {
        name: 'Cc',
        key: '⌘ shift C',
      },
      {
        name: 'Bcc',
        key: '⌘ shift B',
      },
      {
        name: 'From',
        key: '⌘ shift F',
      },
      {
        name: 'Edit Subject',
        key: '⌘ shift S',
      },
      {
        name: 'Superhuman AI',
        key: '⌘ J',
      },
      {
        name: 'Attach',
        key: '⌘ shift U',
      },
      {
        name: 'Discard Draft',
        key: '⌘ shift ,',
      },
      {
        name: 'Instant Intro (to BCC)',
        key: '⌘ shift I',
      },
      {
        name: 'Remind me',
        key: '⌘ shift H',
      },
      {
        name: 'Send later',
        key: '⌘ shift L',
      },
      {
        name: 'Use Snippet Inline',
        key: ';',
      },
      {
        name: 'Insert Emoji',
        key: ':',
      },
      {
        name: 'Send',
        key: '⌘ enter',
        hide: flags.sendAndDone,
      },
      {
        name: 'Send Instantly',
        key: '⌘ shift Z',
      },
      {
        name: 'Send + Mark Done',
        key: flags.sendAndDone ? '⌘ enter' : '⌘ shift enter',
      },
    ],
    format: [
      {
        name: 'Bold',
        key: '⌘ B',
      },
      {
        name: 'Italics',
        key: '⌘ I',
      },
      {
        name: 'Underline',
        key: '⌘ U',
      },
      {
        name: 'Hyperlink',
        key: '⌘ K',
      },
      {
        name: 'Color',
        key: '⌘ O',
      },
      {
        name: 'Strikethrough',
        key: '⌘ shift X',
      },
      {
        name: 'Numbers',
        key: '⌘ shift 7',
      },
      {
        name: 'Bullets',
        key: '⌘ shift 8',
      },
      {
        name: 'Quote',
        key: '⌘ shift 9',
      },
      {
        name: 'Indent List',
        key: 'tab',
      },
      {
        name: 'Outdent List',
        key: 'shift tab',
      },
      {
        name: 'Increase Indent',
        key: '⌘ ]',
      },
      {
        name: 'Decrease Indent',
        key: '⌘ [',
      },
    ],
    filters: [
      {
        name: 'Unread',
        key: 'shift U',
      },
      {
        name: 'Starred',
        key: 'shift S',
        hide: !gmail,
      },
      {
        name: 'Important',
        key: 'shift I',
        hide: !gmail,
      },
      {
        name: 'No reply',
        key: 'shift R',
        hide: !gmail,
      },
    ],
    calendar: [
      {
        name: 'Open Day',
        key: '0',
      },
      {
        name: 'Open Week',
        key: '2',
      },
      {
        name: 'Previous Day/Week',
        key: '–',
      },
      {
        name: 'Next Day/Week',
        key: '=',
      },
      {
        name: 'Share Availability',
        key: '⌘ shift A',
      },
      {
        name: 'Create Event',
        key: 'B',
      },
      ...(flags.ai
        ? [
            {
              name: 'Create Empty Event',
              key: 'shift B',
            },
          ]
        : []),
    ],
    popOutCompose: [
      {
        name: 'Pop Out Compose',
        key: 'shift C',
      },
      {
        name: 'Reply All, Pop Out Draft',
        key: 'shift enter',
      },
      {
        name: 'Reply, Pop Out Draft',
        key: 'shift R',
      },
      {
        name: 'Forward, Pop Out Draft',
        key: 'shift F',
      },
      {
        name: 'Pop Out Draft',
        key: '⌘ shift P',
      },
      {
        name: 'Pop In Draft',
        key: '⌘ shift P',
      },
      {
        name: 'Pop Out Draft & Search',
        key: '⌘ /',
      },
      {
        name: 'Toggle Focus',
        key: '⌘ D',
      },
    ],
  }
}
