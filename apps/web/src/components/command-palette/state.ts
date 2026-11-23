export interface PaletteState {
  type: string | null
  origin: boolean
  query: string
  saved: Record<string, string>
  highlight: number
  expanded: boolean
}
export const initialState: PaletteState = {
  type: null,
  origin: false,
  query: '',
  saved: {},
  highlight: 0,
  expanded: false,
}
type Action =
  | { type: 'open'; id: string; query?: string; nested?: boolean }
  | { type: 'query'; query: string }
  | { type: 'highlight'; index: number }
  | { type: 'expand' | 'escape' | 'invoke' | 'close' }
export function paletteReducer(
  state: PaletteState,
  action: Action,
): PaletteState {
  switch (action.type) {
    case 'open':
      return {
        ...state,
        type: action.id,
        origin: !!action.nested,
        query: action.query ?? state.saved[action.id] ?? '',
        highlight: 0,
        expanded: false,
      }
    case 'query':
      return { ...state, query: action.query, highlight: 0, expanded: false }
    case 'highlight':
      return { ...state, highlight: action.index, expanded: true }
    case 'expand':
      return state.expanded ? state : { ...state, expanded: true }
    case 'escape':
      if (state.query)
        return paletteReducer(state, { type: 'query', query: '' })
      if (state.origin)
        return paletteReducer(state, { type: 'open', id: 'COMMAND_PALETTE' })
      return paletteReducer(state, { type: 'close' })
    case 'invoke':
      return { ...initialState, saved: {} }
    case 'close':
      return {
        ...initialState,
        saved: state.type
          ? { ...state.saved, [state.type]: state.query }
          : state.saved,
      }
  }
}
