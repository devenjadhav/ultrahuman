import {
  IconArrowDownLine,
  IconArrowForward,
  IconArrowLeft,
  IconArrowReply,
  IconArrowsReplyAll,
  IconCaretLargeLeft,
  IconCaretLargeRight,
  IconCaretSmallDown,
  IconCaretSmallUp,
  IconCheck,
  IconClockSnooze,
  IconDotsThreeHorizontal,
  IconPaperclip,
  IconStar,
  IconStarFill,
  IconX,
} from '@ultrahuman/ui/icons'

const glyphs = {
  ArrowReply: IconArrowReply,
  ArrowsReplyAll: IconArrowsReplyAll,
  ArrowForward: IconArrowForward,
  ArrowLeft: IconArrowLeft,
  ArrowDownLine: IconArrowDownLine,
  Check: IconCheck,
  ClockSnooze: IconClockSnooze,
  Star: IconStar,
  StarFill: IconStarFill,
  X: IconX,
  CaretSmallDown: IconCaretSmallDown,
  CaretSmallUp: IconCaretSmallUp,
  CaretLargeLeft: IconCaretLargeLeft,
  CaretLargeRight: IconCaretLargeRight,
  DotsThreeHorizontal: IconDotsThreeHorizontal,
  Paperclip: IconPaperclip,
} as const
export type IconName = keyof typeof glyphs
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const Glyph = glyphs[name]
  return <Glyph size={size} />
}
