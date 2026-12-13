import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STREAMING_STATE,
  SIMULATION_TEAMS,
  calculateElapsed,
  formatPauseTime,
  formatClockTime,
  getClockDisplayText,
  hydrateStreamingState,
  applyHistoryEdit,
  nextScheduledMatch,
  normPlayers,
  normTeams,
  pauseRemainingMs,
  playerStatsFor,
  estatisticasAtletaNaMesa,
  recomputeScores,
  type StreamingEvent,
  type StreamingState,
} from './streamingState'

describe('faltas individuais na mesa', () => {
  const atleta = { id: 'a1', membroId: 101 }
  const lance: StreamingEvent = { id: 'l1', type: 'foul', side: 'a', teamId: 't1', team: 'Time 1', pid: 'a1', membroId: 101, player: 'Teste', clock: '12:00', gt: 0, at: 0 }

  it('avisa na segunda e na terceira falta, e remove o aviso ao desfazer', () => {
    const faltas = [lance, { ...lance, id: 'l2' }, { ...lance, id: 'l3' }]
    expect(estatisticasAtletaNaMesa(faltas.slice(0, 2), 'a', atleta)).toEqual({ gols: 0, faltas: 2, aviso: 'Próxima falta: 30 s fora' })
    expect(estatisticasAtletaNaMesa(faltas, 'a', atleta).aviso).toBe('3ª falta: 30 s fora')
    expect(estatisticasAtletaNaMesa(faltas.slice(0, 1), 'a', atleta).aviso).toBeNull()
    expect(estatisticasAtletaNaMesa([], 'a', atleta).faltas).toBe(0)
  })

  it('ignora faltas pendentes e de outro lado, e não conta gol contra como gol individual', () => {
    const eventos: StreamingEvent[] = [lance, { ...lance, fxPending: true }, { ...lance, side: 'b' }, { ...lance, membroId: 999 },
      { ...lance, type: 'goal', own: true }, { ...lance, type: 'goal' }]
    expect(estatisticasAtletaNaMesa(eventos, 'a', atleta)).toEqual({ gols: 1, faltas: 1, aviso: null })
  })
})

describe('streamingState service', () => {
  it('hydrates default state cleanly when given null or empty object', () => {
    const s1 = hydrateStreamingState(null)
    expect(s1.a.name).toBe('Time 1')
    expect(s1.b.name).toBe('Time 2')
    expect(s1.settings.durMin).toBe(18)
    expect(s1.texts.items.length).toBeGreaterThan(0)

    const s2 = hydrateStreamingState({})
    expect(s2.a.name).toBe('Time 1')
    expect(s2.clock.running).toBe(false)
  })

  it('normalizes players properly', () => {
    const players = normPlayers(['Bene', { name: 'emi', nivel: 5 }, null, { invalid: true }, ''])
    expect(players).toHaveLength(2)
    expect(players[0].name).toBe('Bene')
    expect(players[1].name).toBe('emi')
    expect(players[1].nivel).toBe(5)
  })

  it('normalizes teams properly', () => {
    const teams = normTeams([
      { id: 't1', name: 'Curitiba', color: '#ff931e', players: ['Felipe'] },
      { name: 'Floripa' },
    ])
    expect(teams).toHaveLength(2)
    expect(teams[0].short).toBe('CUR')
    expect(teams[0].players).toHaveLength(1)
    expect(teams[1].short).toBe('FLO')
  })

  it('recomputes scores and fouls correctly from events', () => {
    const state: StreamingState = JSON.parse(JSON.stringify(DEFAULT_STREAMING_STATE))
    state.events = [
      { id: '1', type: 'goal', side: 'a', teamId: 't1', team: 'T1', pid: 'p1', player: 'Bene', clock: '17:00', gt: 60000, at: 1000 },
      { id: '2', type: 'goal', side: 'a', teamId: 't1', team: 'T1', pid: 'p2', player: 'emi', clock: '15:00', gt: 180000, at: 2000 },
      { id: '3', type: 'foul', side: 'a', teamId: 't1', team: 'T1', pid: 'p1', player: 'Bene', clock: '14:00', gt: 240000, at: 3000 },
      { id: '4', type: 'goal', side: 'b', teamId: 't2', team: 'T2', pid: 'p3', player: 'Deivi', clock: '12:00', gt: 360000, at: 4000 },
      { id: '5', type: 'foul', side: 'b', teamId: 't2', team: 'T2', pid: 'p3', player: 'Deivi', clock: '10:00', gt: 480000, at: 5000 },
      { id: '6', type: 'foul', side: 'b', teamId: 't2', team: 'T2', pid: 'p4', player: 'Kwy', clock: '08:00', gt: 600000, at: 6000 },
    ]
    recomputeScores(state)
    expect(state.a.score).toBe(2)
    expect(state.a.fouls).toBe(1)
    expect(state.b.score).toBe(1)
    expect(state.b.fouls).toBe(2)
  })

  it('formats clock times correctly', () => {
    expect(formatClockTime(0)).toBe('00:00')
    expect(formatClockTime(65000)).toBe('01:05')
    expect(formatClockTime(1080000)).toBe('18:00')
  })

  it('calculates elapsed time and countdown text', () => {
    const clock = { running: false, elapsed: 120000, startedAt: 0 }
    const settings = { ...DEFAULT_STREAMING_STATE.settings, durMin: 18, mode: 'down' as const }
    expect(calculateElapsed(clock)).toBe(120000)
    expect(getClockDisplayText(clock, settings)).toBe('16:00')

    const countUpSettings = { ...settings, mode: 'up' as const }
    expect(getClockDisplayText(clock, countUpSettings)).toBe('02:00')
  })

  it('contains simulation teams with players', () => {
    expect(SIMULATION_TEAMS.length).toBe(7)
    expect(SIMULATION_TEAMS[0].name).toBe('Time 1')
    expect(SIMULATION_TEAMS[0].players.length).toBeGreaterThan(0)
  })
})

describe('pausas dos times', () => {
  it('estado antigo sem pausas recebe o padrão', () => {
    const s = hydrateStreamingState({ a: { name: 'X' }, rev: 3 })
    expect(s.pauses.a).toEqual({ techUsed: 0, mechUsed: 0, active: null })
    expect(s.settings.techMax).toBe(2)
    expect(s.settings.mechMin).toBe(5)
  })

  it('calcula restante, pausado e estouro', () => {
    const now = Date.now()
    const p = { kind: 'tech' as const, durMs: 120000, elapsed: 30000, startedAt: now - 10000, running: true }
    expect(Math.round(pauseRemainingMs(p) / 1000)).toBe(80)
    expect(pauseRemainingMs({ ...p, running: false })).toBe(90000)
    expect(formatPauseTime(90000)).toBe('01:30')
    expect(formatPauseTime(-12000)).toBe('+00:12')
  })
})

describe('cartão da jogadora', () => {
  it('soma jogo e campeonato por nome + time, separando gol contra', () => {
    const base = { teamId: null, pid: null, clock: '', gt: 0, at: 0 }
    const s = hydrateStreamingState({})
    s.events = [
      { ...base, id: '1', type: 'goal', side: 'a', team: 'T1', player: 'Ana' },
      { ...base, id: '2', type: 'foul', side: 'a', team: 'T1', player: 'Ana' },
      { ...base, id: '3', type: 'goal', side: 'b', team: 'T2', player: 'Ana', own: true, playerTeam: 'T1' },
      { ...base, id: '4', type: 'goal', side: 'b', team: 'T2', player: 'Ana' },
    ] as StreamingEvent[]
    s.history = [{ label: 'J1', a: 'T1', b: 'T3', sa: 1, sb: 0, at: 0, events: [{ ...base, id: '0', type: 'goal', side: 'a', team: 'T1', player: 'Ana' } as StreamingEvent] }]
    expect(playerStatsFor(s, 'Ana', 'T1')).toEqual({ matchGoals: 1, matchFouls: 1, matchOwnGoals: 1, champGoals: 2, champFouls: 1 })
    expect(playerStatsFor(s, 'Ana', 'T2').matchGoals).toBe(1)
  })
})

describe('lance pendente', () => {
  it('não soma no placar até escolher a jogadora', () => {
    const s = hydrateStreamingState({})
    s.events = [
      { id: '1', type: 'goal', side: 'a', teamId: null, team: 'T1', pid: null, player: '', clock: '', gt: 0, at: 0, fxPending: true },
      { id: '2', type: 'goal', side: 'a', teamId: null, team: 'T1', pid: null, player: 'Ana', clock: '', gt: 0, at: 0 },
    ]
    recomputeScores(s)
    expect(s.a.score).toBe(1)
  })
})

describe('integração com torneio oficial', () => {
  it('preserva membroId ao normalizar jogadores', () => {
    const players = normPlayers([
      { id: 'p1', name: 'Atleta A', membroId: 101 },
      { id: 'p2', name: 'Atleta B' },
    ])
    expect(players[0].membroId).toBe(101)
    expect(players[1].membroId).toBeUndefined()
  })

  it('hidrata e preserva dados de vínculo com o torneio', () => {
    const raw = {
      tournament: {
        torneioId: 1,
        torneioNome: 'Torneio Misto 2026',
        jogoId: 42,
        jogoCodigo: 'SF1',
        faseRotulo: 'Semifinal',
        faseTipo: 'double',
        timeAId: 10,
        timeBId: 11,
      },
      a: {
        id: 't_10',
        name: 'Time A',
        players: [{ id: 'p_101', name: 'Jogador 1', membroId: 101 }],
      },
      events: [
        { id: 'ev1', type: 'goal', side: 'a', team: 'Time A', player: 'Jogador 1', membroId: 101, gt: 120000, at: 1000 },
      ],
    }
    const state = hydrateStreamingState(raw)
    expect(state.tournament).not.toBeNull()
    expect(state.tournament?.jogoCodigo).toBe('SF1')
    expect(state.tournament?.faseTipo).toBe('double')
    expect(state.a.players[0].membroId).toBe(101)
    expect(state.events[0].membroId).toBe(101)
  })
})

describe('hidratação vinda do PHP', () => {
  it('texts.at volta a ser objeto quando o servidor manda lista vazia', () => {
    const s = hydrateStreamingState({ texts: { items: [], on: {}, at: [] } })
    expect(Array.isArray(s.texts.at)).toBe(false)
    s.texts.at.popup = 123
    expect(JSON.parse(JSON.stringify(s)).texts.at.popup).toBe(123)
  })
})

describe('próxima partida da fila', () => {
  const teams = [{ id: 'a', name: 'Alento' }, { id: 'b', name: 'Buena Mira' }, { id: 'c', name: 'Velkro' }]
  it('pega a primeira depois da atual que não foi jogada', () => {
    const schedule = [
      { id: '1', a: 'a', b: 'b', label: 'J1', done: true },
      { id: '2', a: 'b', b: 'c', label: 'J2', done: true },
      { id: '3', a: 'c', b: 'a', label: 'J3' },
    ]
    expect(nextScheduledMatch({ schedule, current: 0 }, teams)).toEqual({ a: 'Velkro', b: 'Alento', label: 'J3' })
  })
  it('sem a lista de times (OBS), usa os nomes guardados na fila', () => {
    const schedule = [{ id: '1', a: 'q', b: 'r', label: 'J', aName: 'Hito', bName: 'Lama' }]
    expect(nextScheduledMatch({ schedule, current: -1 }, [])).toEqual({ a: 'Hito', b: 'Lama', label: 'J' })
  })
  it('sem próxima partida devolve null; time apagado vira "A definir"', () => {
    expect(nextScheduledMatch({ schedule: [], current: -1 }, teams)).toBeNull()
    expect(nextScheduledMatch({ schedule: [{ id: '1', a: 'x', b: 'a', label: '' }], current: -1 }, teams))
      .toEqual({ a: 'A definir', b: 'Alento', label: '' })
  })
})

describe('correção de partida encerrada', () => {
  const ev = (id: string, type: 'goal' | 'foul' | 'pause', side: 'a' | 'b', player = 'P') =>
    ({ id, type, side, teamId: null, team: side === 'a' ? 'T1' : 'T2', pid: 'x', player, clock: '10:00', gt: 0, at: 0 })
  const h = { label: 'J1', a: 'T1', b: 'T2', sa: 2, sb: 0, at: 0, events: [ev('1', 'goal', 'a'), ev('2', 'goal', 'a'), ev('3', 'pause', 'b', ''), ev('4', 'foul', 'b')] }
  it('apagar um gol recalcula o placar', () => {
    const r = applyHistoryEdit(h, '2', null)
    expect([r.sa, r.sb, r.events?.length]).toEqual([1, 0, 3])
  })
  it('mover gol de time troca o placar e limpa a autoria', () => {
    const r = applyHistoryEdit(h, '1', { moveSide: true })
    expect([r.sa, r.sb]).toEqual([1, 1])
    expect(r.events?.[0]).toMatchObject({ side: 'b', team: 'T2', player: '' })
  })
  it('renomear a jogadora não mexe no placar', () => {
    const r = applyHistoryEdit(h, '4', { player: ' Ana ' })
    expect([r.sa, r.sb, r.events?.[3].player]).toEqual([2, 0, 'Ana'])
  })
})

describe('limpar a mesa ao finalizar um jogo do campeonato', () => {
  it('tira times, vínculo, placar, relógio, lances e pausas; mantém cena e textos', async () => {
    const { limparMesa, mesaTemTimes, DEFAULT_STREAMING_STATE } = await import('./streamingState')
    const s = structuredClone(DEFAULT_STREAMING_STATE)
    s.tournament = { torneioId: 2, torneioNome: 'T', jogoId: 9, jogoCodigo: 'RR1.1', faseRotulo: 'R1', timeAId: 1, timeBId: 8 }
    s.a = { ...s.a, id: 't_1', name: 'Time 1', score: 3, fouls: 2, players: [{ id: 'p', name: 'Deivi' }] }
    s.b = { ...s.b, id: 't_8', name: 'Time 8', score: 1 }
    s.label = 'Rodada 1 · RR1.1'
    s.clock = { running: true, elapsed: 120000, startedAt: 1 }
    s.events = [{ id: 'e', type: 'goal', side: 'a', at: 1, clock: 1 } as never]
    s.scene = { path: '/torneio/overlay/classificacao', nome: 'Classificação', hideBoard: true, at: 1 }
    expect(mesaTemTimes(s)).toBe(true)
    const limpa = limparMesa(s, 123)
    expect(limpa.tournament).toBeNull()
    expect([limpa.a.name, limpa.b.name, limpa.a.score, limpa.b.score, limpa.a.players.length]).toEqual(['A definir', 'A definir', 0, 0, 0])
    expect([limpa.label, limpa.clock.running, limpa.clock.elapsed, limpa.events.length]).toEqual(['', false, 0, 0])
    expect(limpa.scene?.nome).toBe('Classificação')
    expect(limpa.history[0]).toMatchObject({ a: 'Time 1', b: 'Time 8', sa: 3, sb: 1, at: 123 })
    expect(limpa.history[0].events).toHaveLength(1)
    expect(mesaTemTimes(limpa)).toBe(false)
    limpa.a = structuredClone(DEFAULT_STREAMING_STATE.a)
    expect(mesaTemTimes(limpa)).toBe(false)
    limpa.b = structuredClone(DEFAULT_STREAMING_STATE.b)
    expect(mesaTemTimes(limpa)).toBe(true)
  })
})
