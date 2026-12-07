import { describe, expect, it } from 'vitest'
import { DEFAULT_STREAMING_STATE, inverterLados, timeIdDoLance, type StreamingEvent, type StreamingState } from './streamingState'

function lance(side: 'a' | 'b', teamId: string, type: 'goal' | 'foul' = 'goal'): StreamingEvent {
  return { id: `${teamId}-${Math.random()}`, type, side, teamId, team: teamId, pid: null, player: '', clock: '', gt: 0, at: 0 } as StreamingEvent
}

describe('inverter lados', () => {
  it('o placar acompanha o time, não o lado da quadra', () => {
    const s: StreamingState = JSON.parse(JSON.stringify(DEFAULT_STREAMING_STATE))
    s.a = { ...s.a, id: 't_4', name: 'Time 4' }
    s.b = { ...s.b, id: 't_5', name: 'Time 5' }
    s.events = [lance('a', 't_4'), lance('a', 't_4'), lance('b', 't_5'), lance('b', 't_5', 'foul')]
    s.pauses.a.techUsed = 1
    inverterLados(s)
    expect(s.a.name).toBe('Time 5')
    expect(s.a.score).toBe(1)
    expect(s.a.fouls).toBe(1)
    expect(s.b.name).toBe('Time 4')
    expect(s.b.score).toBe(2)
    expect(s.pauses.b.techUsed).toBe(1)
  })
  it('súmula usa o time do lance mesmo depois de inverter', () => {
    const link = { timeAId: 4, timeBId: 5 }
    expect(timeIdDoLance({ side: 'b', teamId: 't_4' }, link)).toBe(4)
    expect(timeIdDoLance({ side: 'a', teamId: null }, link)).toBe(4)
    expect(timeIdDoLance({ side: 'b', teamId: 't_99' }, link)).toBe(5)
  })
})
