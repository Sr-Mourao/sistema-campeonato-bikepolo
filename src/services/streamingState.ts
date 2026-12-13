import type { JogoPublico } from './torneioPublico'

/**
 * Streaming State Engine
 * Manages live match state, clock timing, rosters, texts-on-screen,
 * and synchronization between control mesa and OBS streaming overlays.
 */

export interface StreamingTournamentLink {
  torneioId: number
  torneioNome: string
  jogoId: number
  jogoCodigo: string
  faseRotulo: string
  faseTipo?: string
  timeAId: number
  timeBId: number
}

/** Cena da Central (Classificação, Intervalo, Confronto…) exibida dentro do overlay principal */
export interface StreamingScene {
  /** Rota da página do overlay, ex.: /torneio/overlay/classificacao */
  path: string
  nome: string
  /** Esconde placar, pausas e alertas enquanto a cena está no ar */
  hideBoard: boolean
  /** Quando entrou no ar (recarrega a página da cena se a mesma for mandada de novo) */
  at: number
}

export interface StreamingPlayer {
  id: string
  name: string
  nivel?: number
  membroId?: number
  /** Foto local da atleta (vinda do campeonato), mostrada no gol */
  photo?: string | null
}

export interface StreamingTeam {
  id: string | null
  name: string
  short: string
  color: string
  players: StreamingPlayer[]
  score: number
  fouls: number
  /** Brasão local do time (vindo do campeonato) */
  logo?: string | null
}

export interface StreamingClock {
  running: boolean
  elapsed: number
  startedAt: number
  /** Quando o relógio foi pausado (só para a mesa mostrar há quanto tempo está parado) */
  pausedAt?: number
}

export interface StreamingSettings {
  durMin: number
  mode: 'down' | 'up'
  pos: 'tl' | 'tr' | 'tc' | 'bc'
  scale: number
  useShort: boolean
  goalAnim: 'full' | 'bar' | 'off'
  showFouls: boolean
  autoPause: boolean
  autoPauseMin: number
  brand: string
  /** Cores do overlay: dos times (como cadastradas) ou padrão da IDV do site */
  colorMode: 'times' | 'idv'
  /** Pausas técnicas por time por jogo */
  techMax: number
  /** Duração da pausa técnica (min) */
  techMin: number
  /** Duração da pausa mecânica (min, sem limite de quantidade) */
  mechMin: number
  /** Cartão da jogadora após o gol (canto do overlay) */
  pcOn: boolean
  /** Segundos entre o início da animação de gol e o cartão subir */
  pcDelay: number
  pcSecs: number
  pcMatchGoals: boolean
  pcMatchFouls: boolean
  pcChampGoals: boolean
  pcChampFouls: boolean
}

/** Pausa em andamento de um time, com cronômetro próprio */
export interface TeamPause {
  kind: 'tech' | 'mech'
  durMs: number
  elapsed: number
  startedAt: number
  running: boolean
  /** Lance (na lista do jogo) que registrou o pedido desta pausa */
  eventId?: string
}

export interface TeamPauseState {
  techUsed: number
  mechUsed: number
  active: TeamPause | null
}

export interface StreamingPauses {
  a: TeamPauseState
  b: TeamPauseState
}

/** Tipos de "Texto na Tela". popup = aviso rápido que entra pulando e sai sozinho */
export type StreamingTextTpl = 'lower' | 'center' | 'ticker' | 'badge' | 'popup'

/** Quanto tempo o pop-up fica na tela */
export const POPUP_MS = 7000

export interface StreamingTextItem {
  id: string
  tpl: StreamingTextTpl
  title: string
  sub: string
  secs: number
}

export interface StreamingTexts {
  items: StreamingTextItem[]
  on: {
    lower: string | null
    center: string | null
    ticker: string | null
    badge: string | null
    popup: string | null
  }
  at: Record<string, number>
}

export interface StreamingFx {
  id: string
  /** fix = lance corrigido depois de anunciado (autoria ou time trocados) */
  type: 'goal' | 'foul' | 'cancel' | 'fix'
  side?: 'a' | 'b'
  at: number
  team?: string
  short?: string
  color?: string
  player?: string
  of?: 'goal' | 'foul'
  /** Gol contra: player é do time adversário ao que pontuou */
  own?: boolean
  /** fix: como era antes da correção (ex.: nome da jogadora ou do time) */
  antes?: string
  /** fix: como ficou */
  depois?: string
}

export interface StreamingEvent {
  id: string
  /** pause = pedido de pausa do time (registrado para poder ser anulado na revisão) */
  type: 'goal' | 'foul' | 'pause'
  /** Só em type 'pause' */
  pauseKind?: 'tech' | 'mech'
  side: 'a' | 'b'
  teamId: string | null
  team: string
  pid: string | null
  player: string
  clock: string
  gt: number
  at: number
  /** Gol contra: conta para `side`, mas quem fez (player) é do outro time */
  own?: boolean
  /** Time de quem fez o lance, quando difere de `team` (gol contra) */
  playerTeam?: string
  /** Aguardando a mesa escolher a jogadora: ainda não conta nem anima */
  fxPending?: boolean
  /** ID do atleta no banco de dados do torneio (membros_time.id) */
  membroId?: number | null
}

export interface StreamingScheduleItem {
  id: string
  a: string
  b: string
  /** Nomes no momento do agendamento: a lista de times é local de cada navegador (o OBS não a tem) */
  aName?: string
  bName?: string
  label: string
  done?: boolean
}

export interface StreamingHistoryItem {
  label: string
  a: string
  b: string
  sa: number
  sb: number
  at: number
  events?: StreamingEvent[]
}

export interface StreamingDevice {
  id: string
  name: string
  role: 'mesa' | 'overlays' | 'completo'
}

export interface StreamingState {
  a: StreamingTeam
  b: StreamingTeam
  label: string
  clock: StreamingClock
  settings: StreamingSettings
  texts: StreamingTexts
  lastBy: Record<string, { id: string; name: string; role: string; at: number }>
  hidden: boolean
  fx: StreamingFx | null
  events: StreamingEvent[]
  schedule: StreamingScheduleItem[]
  current: number
  history: StreamingHistoryItem[]
  pauses: StreamingPauses
  tournament?: StreamingTournamentLink | null
  /** Cena da Central de overlays no ar dentro do overlay principal (Operador da live) */
  scene?: StreamingScene | null
  rev: number
  by?: string
}

export const PALETTE_STREAMING = [
  '#de04ac', // Magenta PIOR
  '#ff931e', // Laranja PIOR
  '#5a0781', // Roxo
  '#2a9d55', // Verde
  '#1d7cf2', // Azul
  '#f4b400', // Amarelo
  '#00a6a6', // Ciano
  '#e73697', // Rosa
  '#7e7365', // Cinza
  '#111111', // Preto
]

export const SIMULATION_TEAMS: StreamingTeam[] = [
  {
    id: 'sim1',
    name: 'Time 1',
    short: 'T1',
    color: '#de04ac',
    score: 0,
    fouls: 0,
    players: [
      { id: 'sim1p1', name: 'Bene', nivel: 10 },
      { id: 'sim1p2', name: 'emi', nivel: 5 },
      { id: 'sim1p3', name: 'Paulo', nivel: 5 },
    ],
  },
  {
    id: 'sim2',
    name: 'Time 2',
    short: 'T2',
    color: '#ff931e',
    score: 0,
    fouls: 0,
    players: [
      { id: 'sim2p1', name: 'Deivi', nivel: 8 },
      { id: 'sim2p2', name: 'Kwy', nivel: 8 },
      { id: 'sim2p3', name: 'Carla', nivel: 4 },
    ],
  },
  {
    id: 'sim3',
    name: 'Time 3',
    short: 'T3',
    color: '#f4b400',
    score: 0,
    fouls: 0,
    players: [
      { id: 'sim3p1', name: 'Mourao', nivel: 8 },
      { id: 'sim3p2', name: 'Jpg', nivel: 7 },
      { id: 'sim3p3', name: 'Ana', nivel: 4 },
    ],
  },
  {
    id: 'sim4',
    name: 'Time 4',
    short: 'T4',
    color: '#2a9d55',
    score: 0,
    fouls: 0,
    players: [
      { id: 'sim4p1', name: 'Dox', nivel: 8 },
      { id: 'sim4p2', name: 'Vitinho', nivel: 7 },
      { id: 'sim4p3', name: 'Lusca', nivel: 5 },
    ],
  },
  {
    id: 'sim5',
    name: 'Time 5',
    short: 'T5',
    color: '#5a0781',
    score: 0,
    fouls: 0,
    players: [
      { id: 'sim5p1', name: 'gusta', nivel: 8 },
      { id: 'sim5p2', name: 'mat', nivel: 6 },
      { id: 'sim5p3', name: 'Lari', nivel: 6 },
    ],
  },
  {
    id: 'sim6',
    name: 'Time 6',
    short: 'T6',
    color: '#00a6a6',
    score: 0,
    fouls: 0,
    players: [
      { id: 'sim6p1', name: 'Marcos', nivel: 7 },
      { id: 'sim6p2', name: 'Kelvola', nivel: 7 },
      { id: 'sim6p3', name: 'Aguidota', nivel: 6 },
    ],
  },
  {
    id: 'sim7',
    name: 'Time 7',
    short: 'T7',
    color: '#e73697',
    score: 0,
    fouls: 0,
    players: [
      { id: 'sim7p1', name: 'Emily Ethel', nivel: 7 },
      { id: 'sim7p2', name: 'Jantas', nivel: 7 },
      { id: 'sim7p3', name: 'Buratto', nivel: 6 },
    ],
  },
]

export const DEFAULT_STREAMING_TEAMS: StreamingTeam[] = [
  {
    id: 'ver',
    name: 'Time 1',
    short: 'T1',
    color: '#de04ac',
    score: 0,
    fouls: 0,
    players: [],
  },
  {
    id: 'azu',
    name: 'Time 2',
    short: 'T2',
    color: '#ff931e',
    score: 0,
    fouls: 0,
    players: [],
  },
]

export const DEFAULT_STREAMING_STATE: StreamingState = {
  a: {
    id: 'ver',
    name: 'Time 1',
    short: 'T1',
    color: '#de04ac',
    score: 0,
    fouls: 0,
    players: [],
  },
  b: {
    id: 'azu',
    name: 'Time 2',
    short: 'T2',
    color: '#ff931e',
    score: 0,
    fouls: 0,
    players: [],
  },
  label: '',
  clock: {
    running: false,
    elapsed: 0,
    startedAt: 0,
  },
  settings: {
    durMin: 18,
    mode: 'down',
    pos: 'tl',
    scale: 1,
    useShort: false,
    goalAnim: 'full',
    showFouls: true,
    autoPause: true,
    autoPauseMin: 2,
    brand: '#ff931e',
    colorMode: 'idv',
    techMax: 2,
    techMin: 2,
    mechMin: 5,
    pcOn: true,
    pcDelay: 5,
    pcSecs: 7,
    pcMatchGoals: true,
    pcMatchFouls: true,
    pcChampGoals: true,
    pcChampFouls: false,
  },
  texts: {
    items: [
      { id: 'tx1', tpl: 'lower', title: 'Intervalo', sub: 'O próximo jogo começa em instantes', secs: 0 },
      { id: 'tx2', tpl: 'center', title: 'Grande Final', sub: '2º PCP · Curitiba', secs: 8 },
      { id: 'tx3', tpl: 'ticker', title: 'PIOR', sub: 'Transmissão ao vivo · Curitiba Bike Polo', secs: 0 },
      { id: 'tx4', tpl: 'badge', title: 'Ao vivo', sub: '', secs: 0 },
      { id: 'tx5', tpl: 'popup', title: 'Que jogada!', sub: '2º PIOR · Curitiba', secs: 7 },
    ],
    on: { lower: null, center: null, ticker: null, badge: null, popup: null },
    at: {},
  },
  lastBy: {},
  hidden: false,
  fx: null,
  events: [],
  schedule: [],
  current: -1,
  history: [],
  pauses: {
    a: { techUsed: 0, mechUsed: 0, active: null },
    b: { techUsed: 0, mechUsed: 0, active: null },
  },
  tournament: null,
  scene: null,
  rev: 0,
}

export function emptyPauses(): StreamingPauses {
  return {
    a: { techUsed: 0, mechUsed: 0, active: null },
    b: { techUsed: 0, mechUsed: 0, active: null },
  }
}

export function pauseElapsedMs(p: TeamPause, serverOffset = 0): number {
  return p.elapsed + (p.running ? Date.now() + serverOffset - p.startedAt : 0)
}

/** Tempo restante da pausa; negativo quando estourou */
export function pauseRemainingMs(p: TeamPause, serverOffset = 0): number {
  return p.durMs - pauseElapsedMs(p, serverOffset)
}

/** "01:42", ou "+00:12" quando passou do tempo */
export function formatPauseTime(remainingMs: number): string {
  return remainingMs >= 0 ? formatClockTime(remainingMs) : `+${formatClockTime(-remainingMs)}`
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 8)
}

export function normPlayers(list: unknown): StreamingPlayer[] {
  if (!Array.isArray(list)) return []
  return list
    .map((p): StreamingPlayer | null => {
      if (typeof p === 'string') return { id: uid(), name: p }
      if (p && typeof p === 'object' && 'name' in p) {
        const item = p as { id?: string; name: unknown; nivel?: unknown; membroId?: unknown; photo?: unknown }
        return {
          id: item.id || uid(),
          name: String(item.name || ''),
          nivel: typeof item.nivel === 'number' ? item.nivel : undefined,
          membroId: typeof item.membroId === 'number' ? item.membroId : undefined,
          photo: typeof item.photo === 'string' && item.photo ? item.photo : undefined,
        }
      }
      return null
    })
    .filter((p): p is StreamingPlayer => p !== null && p.name.trim().length > 0)
}

export function normTeams(list: unknown): StreamingTeam[] {
  if (!Array.isArray(list)) return []
  return list.map(t => {
    const raw = t as Partial<StreamingTeam>
    return {
      id: raw.id || uid(),
      name: String(raw.name || 'Time'),
      short: String(raw.short || (raw.name ? raw.name.slice(0, 3).toUpperCase() : 'TIM')),
      color: String(raw.color || '#ff931e'),
      score: typeof raw.score === 'number' ? raw.score : 0,
      fouls: typeof raw.fouls === 'number' ? raw.fouls : 0,
      players: normPlayers(raw.players),
      logo: typeof raw.logo === 'string' && raw.logo ? raw.logo : undefined,
    }
  })
}

export function recomputeScores(state: StreamingState): void {
  for (const side of ['a', 'b'] as const) {
    const counted = state.events.filter(e => e.side === side && !e.fxPending)
    state[side].score = counted.filter(e => e.type === 'goal').length
    state[side].fouls = counted.filter(e => e.type === 'foul').length
  }
}

export function hydrateStreamingState(o: unknown): StreamingState {
  const d = JSON.parse(JSON.stringify(DEFAULT_STREAMING_STATE)) as StreamingState
  if (!o || typeof o !== 'object') return d

  const src = o as Record<string, unknown>
  for (const key of Object.keys(d) as (keyof StreamingState)[]) {
    if (src[key] === undefined) continue
    const targetVal = d[key]
    const srcVal = src[key]
    if (targetVal && typeof targetVal === 'object' && !Array.isArray(targetVal)) {
      if (srcVal && typeof srcVal === 'object' && !Array.isArray(srcVal)) {
        Object.assign(targetVal, srcVal)
      }
    } else if (Array.isArray(targetVal)) {
      if (Array.isArray(srcVal)) {
        // @ts-expect-error dynamic assign
        d[key] = srcVal
      }
    } else {
      // @ts-expect-error dynamic assign
      d[key] = srcVal
    }
  }

  d.texts.on = Object.assign({ lower: null, center: null, ticker: null, badge: null, popup: null }, d.texts?.on || {})
  // O PHP (json_decode) devolve objeto vazio {} como lista []: numa lista o campo
  // "popup" não sobrevive ao JSON e o pop-up nunca entrava no ar.
  const at = d.texts.at as unknown
  d.texts.at = at && typeof at === 'object' && !Array.isArray(at) ? (at as Record<string, number>) : {}

  const basePauses = emptyPauses()
  for (const side of ['a', 'b'] as const) {
    d.pauses[side] = { ...basePauses[side], ...(d.pauses?.[side] || {}) }
  }

  for (const side of ['a', 'b'] as const) {
    d[side].players = normPlayers(d[side].players)
  }

  if (src.tournament && typeof src.tournament === 'object') {
    d.tournament = src.tournament as StreamingTournamentLink
  } else {
    d.tournament = null
  }

  for (const e of d.events) {
    if (e.pid === undefined && e.player) {
      const p = d[e.side]?.players.find(x => x.name === e.player)
      e.pid = p ? p.id : null
      if (p && p.membroId && !e.membroId) {
        e.membroId = p.membroId
      }
    }
  }

  recomputeScores(d)
  return d
}

export function calculateElapsed(clock: StreamingClock, serverOffset = 0): number {
  return clock.elapsed + (clock.running ? Date.now() + serverOffset - clock.startedAt : 0)
}

export interface PlayerStats {
  matchGoals: number
  matchFouls: number
  matchOwnGoals: number
  champGoals: number
  champFouls: number
}

/** Time de quem fez o lance (no gol contra é o adversário de quem pontuou) */
export function eventPlayerTeam(ev: StreamingEvent): string {
  return ev.own ? ev.playerTeam || ev.team : ev.team
}

/**
 * Números da jogadora no jogo atual e no campeonato (jogo atual + histórico
 * desta mesa). Identifica pela dupla nome + time.
 */
/** Contagem individual da partida atual, sem lances pendentes nem gols contra. */
export function estatisticasAtletaNaMesa(
  eventos: readonly StreamingEvent[],
  lado: 'a' | 'b',
  atleta: Pick<StreamingPlayer, 'id' | 'membroId'>,
) {
  let gols = 0
  let faltas = 0
  for (const evento of eventos) {
    if (evento.side !== lado || evento.fxPending) continue
    const doAtleta = evento.membroId != null && atleta.membroId != null
      ? evento.membroId === atleta.membroId
      : evento.pid === atleta.id
    if (!doAtleta) continue
    if (evento.type === 'goal' && !evento.own) gols++
    if (evento.type === 'foul') faltas++
  }
  const aviso = faltas === 2 ? 'Próxima falta: 30 s fora'
    : faltas === 3 ? '3ª falta: 30 s fora' : null
  return { gols, faltas, aviso }
}

export function playerStatsFor(state: StreamingState, player: string, team: string): PlayerStats {
  const mine = (ev: StreamingEvent) => ev.player === player && eventPlayerTeam(ev) === team
  const match = state.events.filter(mine)
  const champ = [...match, ...state.history.flatMap(h => h.events || []).filter(mine)]
  return {
    matchGoals: match.filter(e => e.type === 'goal' && !e.own).length,
    matchFouls: match.filter(e => e.type === 'foul').length,
    matchOwnGoals: match.filter(e => e.type === 'goal' && e.own).length,
    champGoals: champ.filter(e => e.type === 'goal' && !e.own).length,
    champFouls: champ.filter(e => e.type === 'foul').length,
  }
}

/** Há quantos ms o efeito aconteceu, no relógio do servidor */
export function fxAgeMs(fx: { at: number } | null | undefined, serverOffset = 0): number {
  return fx ? Date.now() + serverOffset - fx.at : Infinity
}

export function formatClockTime(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(t / 60)
  const seconds = t % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function getClockDisplayText(clock: StreamingClock, settings: StreamingSettings, serverOffset = 0): string {
  const durMs = (settings.durMin || 18) * 60000
  const el = calculateElapsed(clock, serverOffset)
  if (settings.mode === 'up') {
    return formatClockTime(el)
  }
  return formatClockTime(durMs - Math.min(el, durMs))
}

const DEVICE_STORAGE_KEY = 'polo.device.v2'

export function getStreamingDevice(): StreamingDevice {
  if (typeof window === 'undefined') {
    return { id: 'srv001', name: 'Servidor', role: 'completo' }
  }
  try {
    const raw = localStorage.getItem(DEVICE_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StreamingDevice>
      if (parsed.id && parsed.name && parsed.role) {
        return parsed as StreamingDevice
      }
    }
  } catch {
    // fallback
  }

  const id = uid() + uid()
  const ua = navigator.userAgent
  const prefix = /android/i.test(ua) ? 'Android ' : /iphone|ipad/i.test(ua) ? 'iPhone ' : 'PC '
  const dev: StreamingDevice = {
    id,
    name: prefix + id.slice(0, 3).toUpperCase(),
    role: 'completo',
  }
  try {
    localStorage.setItem(DEVICE_STORAGE_KEY, JSON.stringify(dev))
  } catch {
    // ignore
  }
  return dev
}

export function setStreamingDevice(dev: StreamingDevice): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(DEVICE_STORAGE_KEY, JSON.stringify(dev))
  } catch {
    // ignore
  }
}

/** Há quanto tempo o relógio do jogo está parado ("" se rodando ou sem registro) */
export function pausedForText(clock: StreamingClock, offset = 0, now = Date.now()): string {
  if (clock.running || !clock.pausedAt) return ''
  const sec = Math.max(0, Math.floor((now + offset - clock.pausedAt) / 1000))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

/** Há quanto tempo um texto entrou no ar (ms); Infinity se não há registro */
export function textAgeMs(at: number | undefined, offset = 0, now = Date.now()): number {
  return at ? now + offset - at : Infinity
}

/** Próxima partida da fila da mesa (aba Jogos): a primeira depois da atual que ainda não foi jogada */
export function nextScheduledMatch(
  state: Pick<StreamingState, 'schedule' | 'current'>,
  teams: Pick<StreamingTeam, 'id' | 'name'>[],
): { a: string; b: string; label: string } | null {
  const item = state.schedule.slice(Math.max(0, state.current + 1)).find(m => !m.done)
  if (!item) return null
  const nome = (id: string, salvo?: string) => teams.find(t => t.id === id)?.name ?? salvo ?? 'A definir'
  return { a: nome(item.a, item.aName), b: nome(item.b, item.bName), label: item.label }
}

/** Correção de um lance de partida já encerrada: null apaga o lance. */
export type HistoryEventPatch = { player?: string; moveSide?: boolean } | null

/**
 * Aplica a correção num jogo do histórico e recalcula o placar pelos lances
 * (gols que contam: sem pendência; pausas e faltas não somam no placar).
 */
export function applyHistoryEdit(h: StreamingHistoryItem, eventId: string, patch: HistoryEventPatch): StreamingHistoryItem {
  const events = (h.events || []).flatMap(ev => {
    if (ev.id !== eventId) return [ev]
    if (patch === null) return []
    const next = { ...ev }
    if (patch.moveSide) {
      next.side = ev.side === 'a' ? 'b' : 'a'
      next.team = next.side === 'a' ? h.a : h.b
      next.teamId = null
      next.pid = null
      next.player = ''
      delete next.own
      delete next.playerTeam
    }
    if (patch.player !== undefined) {
      next.player = patch.player.trim()
      next.pid = null
    }
    return [next]
  })
  const gols = (side: 'a' | 'b') => events.filter(e => e.type === 'goal' && e.side === side && !e.fxPending).length
  return { ...h, events, sa: gols('a'), sb: gols('b') }
}

/** Time "vazio" da mesa depois de finalizar um jogo: nada é placar de ninguém. */
export function timeADefinir(lado: 'a' | 'b'): StreamingTeam {
  return { id: '', name: 'A definir', short: '—', color: lado === 'a' ? '#5b5266' : '#3f3a48', score: 0, fouls: 0, players: [] }
}

/**
 * Limpa a mesa depois de finalizar (ou desvincular) um jogo do campeonato: tira os
 * times, zera placar/relógio/lances/pausas e o vínculo. A mesa passa a exigir que o
 * próximo jogo seja escolhido — assim nenhum jogo de fora do campeonato fica sendo
 * marcado por engano. Cena da Central e textos na tela continuam como estavam.
 */
export function limparMesa(s: StreamingState, encerradoEm?: number): StreamingState {
  if (encerradoEm !== undefined) {
    s.history.unshift({
      label: s.label || 'Jogo',
      a: s.a.name,
      b: s.b.name,
      sa: s.a.score,
      sb: s.b.score,
      at: encerradoEm,
      events: s.events.filter(ev => !ev.fxPending),
    })
  }
  s.tournament = null
  s.a = timeADefinir('a')
  s.b = timeADefinir('b')
  s.label = ''
  s.clock = { running: false, elapsed: 0, startedAt: 0 }
  s.events = []
  s.fx = null
  s.pauses = emptyPauses()
  return s
}

/** A mesa tem os dois times selecionados? */
export function mesaTemTimes(s: Pick<StreamingState, 'a' | 'b'>): boolean {
  return Boolean(s.a.id && s.b.id)
}

/**
 * Inverte os lados da quadra. Lances e pausas ficam com o time que os fez (não com o lado),
 * então o placar acompanha cada time. O vínculo com o torneio usa o id do time do lance.
 */
export function inverterLados(s: StreamingState): StreamingState {
  const outro = (lado: 'a' | 'b'): 'a' | 'b' => (lado === 'a' ? 'b' : 'a')
  const timeA = s.a
  s.a = s.b
  s.b = timeA
  for (const ev of s.events) ev.side = outro(ev.side)
  s.pauses = { a: s.pauses.b, b: s.pauses.a }
  if (s.fx?.side) s.fx = { ...s.fx, side: outro(s.fx.side) }
  recomputeScores(s)
  return s
}

/** Espelha só a imagem do overlay para câmera do lado oposto à mesa. */
export function estadoParaCamera(mesa: StreamingState, espelhar: boolean): StreamingState {
  if (!espelhar) return mesa
  const outro = (lado: 'a' | 'b'): 'a' | 'b' => lado === 'a' ? 'b' : 'a'
  return {
    ...mesa,
    a: mesa.b,
    b: mesa.a,
    pauses: { a: mesa.pauses.b, b: mesa.pauses.a },
    events: mesa.events.map(ev => ({ ...ev, side: outro(ev.side) })),
    fx: mesa.fx?.side ? { ...mesa.fx, side: outro(mesa.fx.side) } : mesa.fx,
  }
}

type MesaParaOverlay = {
  a?: { id?: string | null }
  b?: { id?: string | null }
  tournament?: Pick<StreamingTournamentLink, 'jogoCodigo' | 'timeAId' | 'timeBId'> | null
}

/** Reordena só a apresentação do jogo atual, sem alterar dados oficiais. */
export function jogoAoVivoNosLadosDaMesa(jogo: JogoPublico, mesa: MesaParaOverlay | null): JogoPublico {
  const link = mesa?.tournament
  if (!['em_andamento', 'chamado'].includes(jogo.status) || !link || link.jogoCodigo !== jogo.codigo
    || link.timeAId !== jogo.time_a_id || link.timeBId !== jogo.time_b_id
    || link.timeAId === link.timeBId
    || mesa?.a?.id !== `t_${link.timeBId}` || mesa?.b?.id !== `t_${link.timeAId}`) return jogo
  return {
    ...jogo,
    time_a_id: jogo.time_b_id, time_b_id: jogo.time_a_id,
    time_a_nome: jogo.time_b_nome, time_b_nome: jogo.time_a_nome,
    time_a_logo: jogo.time_b_logo, time_b_logo: jogo.time_a_logo,
    time_a_origem: jogo.time_b_origem, time_b_origem: jogo.time_a_origem,
    placar_a: jogo.placar_b, placar_b: jogo.placar_a,
  }
}

/** Converte o placar visual para a ordem fixa dos times na súmula oficial. */
export function placarOficialDaMesa(
  mesa: Pick<StreamingState, 'a' | 'b'>,
  link: Pick<StreamingTournamentLink, 'timeAId' | 'timeBId'>,
): { placar_a: number; placar_b: number } {
  const idA = `t_${link.timeAId}`
  const idB = `t_${link.timeBId}`
  if (idA !== idB && mesa.a.id === idA && mesa.b.id === idB) {
    return { placar_a: mesa.a.score, placar_b: mesa.b.score }
  }
  if (idA !== idB && mesa.a.id === idB && mesa.b.id === idA) {
    return { placar_a: mesa.b.score, placar_b: mesa.a.score }
  }
  throw new Error('Os times da mesa não correspondem aos times da partida oficial.')
}

/** Id do time (no torneio) de um lance: pelo time que fez o lance, não pelo lado da quadra */
export function timeIdDoLance(ev: Pick<StreamingEvent, 'teamId' | 'side'>, link: Pick<StreamingTournamentLink, 'timeAId' | 'timeBId'>): number {
  const m = /^t_(\d+)$/.exec(ev.teamId ?? '')
  if (m && (Number(m[1]) === link.timeAId || Number(m[1]) === link.timeBId)) return Number(m[1])
  return ev.side === 'a' ? link.timeAId : link.timeBId
}
