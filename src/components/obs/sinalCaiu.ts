import { mesaTemTimes, type StreamingState } from '../../services/streamingState'

export interface PlacarSinal { a: string; b: string; golsA: number; golsB: number; corA: string; corB: string; label: string }

/** Placar da mesa de streaming para a tela "Sinal caiu" (o jogo segue mesmo sem imagem). ?preview mostra um exemplo. */
export function placarParaSinal(state: Pick<StreamingState, 'a' | 'b' | 'label'>, preview: boolean): PlacarSinal | null {
  if (mesaTemTimes(state)) {
    return { a: state.a.name, b: state.b.name, golsA: state.a.score, golsB: state.b.score, corA: state.a.color, corB: state.b.color, label: state.label }
  }
  return preview ? { a: 'Alento', b: 'Buena Mira', golsA: 2, golsB: 1, corA: '#ff931e', corB: '#de04ac', label: 'Rodada 3 · Jogo 4' } : null
}
