import { describe, expect, it } from 'vitest'
import { estadoParaCamera, jogoAoVivoNosLadosDaMesa, DEFAULT_STREAMING_STATE, inverterLados, placarOficialDaMesa, timeIdDoLance, type StreamingEvent, type StreamingState } from './streamingState'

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
  it('oficializa 1 × 3 na ordem da súmula mesmo quando a mesa mostra 3 × 1', () => {
    const s: StreamingState = JSON.parse(JSON.stringify(DEFAULT_STREAMING_STATE))
    const link = { timeAId: 4, timeBId: 6 }
    s.a = { ...s.a, id: 't_4', score: 1 }
    s.b = { ...s.b, id: 't_6', score: 3 }
    s.events = [lance('a', 't_4'), lance('b', 't_6'), lance('b', 't_6'), lance('b', 't_6')]
    expect(placarOficialDaMesa(s, link)).toEqual({ placar_a: 1, placar_b: 3 })
    inverterLados(s)
    expect([s.a.score, s.b.score]).toEqual([3, 1])
    expect(placarOficialDaMesa(s, link)).toEqual({ placar_a: 1, placar_b: 3 })
  })
  it('não oficializa um placar com times que não estão vinculados à partida', () => {
    const s: StreamingState = JSON.parse(JSON.stringify(DEFAULT_STREAMING_STATE))
    s.a = { ...s.a, id: 't_4', score: 1 }
    s.b = { ...s.b, id: 't_99', score: 3 }
    expect(() => placarOficialDaMesa(s, { timeAId: 4, timeBId: 6 })).toThrow('não correspondem')
  })
  it('súmula usa o time do lance mesmo depois de inverter', () => {
    const link = { timeAId: 4, timeBId: 5 }
    expect(timeIdDoLance({ side: 'b', teamId: 't_4' }, link)).toBe(4)
    expect(timeIdDoLance({ side: 'a', teamId: null }, link)).toBe(4)
    expect(timeIdDoLance({ side: 'b', teamId: 't_99' }, link)).toBe(5)
  })
})

describe('lados do overlay', () => {
  it('espelha a câmera sem mudar a mesa, lances ou placar oficial', () => {
    const s: StreamingState = JSON.parse(JSON.stringify(DEFAULT_STREAMING_STATE))
    s.a = { ...s.a, id: 't_4', score: 1 }
    s.b = { ...s.b, id: 't_6', score: 3 }
    s.events = [lance('a', 't_4')]
    expect(estadoParaCamera(s, false)).toBe(s)
    const camera = estadoParaCamera(s, true)
    expect([camera.a.id, camera.a.score, camera.b.id, camera.b.score]).toEqual(['t_6', 3, 't_4', 1])
    expect(camera.events[0]).toMatchObject({ side: 'b', teamId: 't_4' })
    expect([s.a.id, s.events[0].side]).toEqual(['t_4', 'a'])
  })

  it('alinha só a partida correspondente e mantém identidade, brasões e placar juntos', () => {
    const jogo = {
      codigo: 'R1', status: 'em_andamento', vencedor_time_id: 6,
      time_a_id: 4, time_a_nome: 'Time A', time_a_logo: '/a.svg', placar_a: 1,
      time_b_id: 6, time_b_nome: 'Time B', time_b_logo: '/b.svg', placar_b: 3,
    } as Parameters<typeof jogoAoVivoNosLadosDaMesa>[0]
    const mesa = { tournament: { jogoCodigo: 'R1', timeAId: 4, timeBId: 6 }, a: { id: 't_6' }, b: { id: 't_4' } }
    expect(jogoAoVivoNosLadosDaMesa(jogo, mesa)).toMatchObject({
      time_a_id: 6, time_a_nome: 'Time B', time_a_logo: '/b.svg', placar_a: 3,
      time_b_id: 4, time_b_nome: 'Time A', time_b_logo: '/a.svg', placar_b: 1, vencedor_time_id: 6,
    })
    expect(jogoAoVivoNosLadosDaMesa(jogo, null)).toBe(jogo)
    expect(jogoAoVivoNosLadosDaMesa(jogo, { ...mesa, b: { id: 't_99' } })).toBe(jogo)
    for (const outro of [{ ...jogo, codigo: 'R2' }, { ...jogo, status: 'encerrado' }]) {
      expect(jogoAoVivoNosLadosDaMesa(outro, mesa)).toBe(outro)
    }
    expect(jogo.placar_a).toBe(1)
  })
})
