import { describe, expect, it } from 'vitest'
import { placarParaSinal } from './sinalCaiu'
import { DEFAULT_STREAMING_STATE } from '../../services/streamingState'

const time = (id: string | null, name: string, score: number, color: string) => ({ ...DEFAULT_STREAMING_STATE.a, id, name, score, color })

describe('tela "Sinal caiu"', () => {
  it('mostra o placar da mesa quando há partida com os dois times', () => {
    const s = { a: time('1', 'Alento', 3, '#f00'), b: time('2', 'Buena Mira', 2, '#00f'), label: 'Jogo 7' }
    expect(placarParaSinal(s, false)).toEqual({ a: 'Alento', b: 'Buena Mira', golsA: 3, golsB: 2, corA: '#f00', corB: '#00f', label: 'Jogo 7' })
  })

  it('sem partida na mesa não inventa placar (só o ?preview mostra exemplo)', () => {
    const s = { a: time(null, 'A definir', 0, '#000'), b: time(null, 'A definir', 0, '#000'), label: '' }
    expect(placarParaSinal(s, false)).toBeNull()
    expect(placarParaSinal(s, true)?.a).toBe('Alento')
  })
})
