export type Impact = 'High' | 'Medium' | 'Low' | 'Holiday'

export interface CalendarEvent {
  id: string
  key: string
  title: string
  titleId: string
  impact: Impact
  timestamp: number
  dateKey: string
  timeWIB: string
  forecast: string
  previous: string
  actual: string
  revisedFrom?: string
}

export interface HistoryEvent {
  title: string
  timestamp: number
  actual: string
  forecast: string
  previous: string
}

export interface MacroQuote {
  last: number
  change: number
}

export interface MacroSnapshot {
  dxy: MacroQuote | null
  us10y: MacroQuote | null
}

export interface CalendarResponse {
  events: CalendarEvent[]
  history: HistoryEvent[]
  historyAvailable: boolean
  macro: MacroSnapshot
  source: 'direct' | 'jina'
  fresh: boolean
  fetchedAt: string
}
