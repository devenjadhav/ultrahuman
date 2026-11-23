import { preferences } from '../data/preferences'

interface CommandPreferences {
  dismissed: string[]
  hintsEnabled: boolean
  backtick: boolean
  nudgeSeen: boolean
  labelUsage: Record<string, number>
  lastTime: Record<string, { label: string; date: number; onlyIfNoReply: boolean }>
}
const initial: CommandPreferences = {
  dismissed: [], hintsEnabled: true, backtick: false, nudgeSeen: false, labelUsage: {}, lastTime: {},
}
// The preference store round-trips additional fields under its existing storage key.
export function commandPreferences(): CommandPreferences {
  const state: { commandPreferences?: Partial<CommandPreferences> } = preferences.getState() as { commandPreferences?: Partial<CommandPreferences> }
  return { ...initial, ...state.commandPreferences }
}
export function savePreferences(patch: Partial<CommandPreferences>) {
  preferences.setState(state => ({ ...state, commandPreferences: { ...commandPreferences(), ...patch } }))
}
