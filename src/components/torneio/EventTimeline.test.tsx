import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { EventoPublico } from '../../services/torneioPublico'
import EventTimeline from './EventTimeline'

const jogo = { time_a_id: 1, time_b_id: 2 }
const gol: EventoPublico = {
  categoria: 'gol', tipo: 'normal', atleta: 'Ana', time_id: 1,
  quando: '2026-12-12 14:11:00', event_id: 'gol-1', foto_path: null,
}

it('mostra os minutos de jogo de gols lançados no mesmo horário', () => {
  const html = renderToStaticMarkup(<EventTimeline jogo={jogo} eventos={[
    { ...gol, minuto: 2 },
    { ...gol, event_id: 'gol-2', minuto: 8, time_id: 2 },
  ]} />)

  expect(html).toContain('>2′<')
  expect(html).toContain('>8′<')
  expect(html).not.toContain('11:11')
})

it('não inventa minuto de gol quando a súmula não tem o dado', () => {
  for (const minuto of [undefined, null, 0]) {
    const html = renderToStaticMarkup(<EventTimeline jogo={jogo} eventos={[{ ...gol, minuto }]} />)
    expect(html).toContain('class="evt-time">—<')
    expect(html).not.toContain('11:11')
  }
})

it('mantém o horário das faltas, que não têm minuto na súmula', () => {
  const html = renderToStaticMarkup(<EventTimeline jogo={jogo} eventos={[
    { ...gol, categoria: 'falta', tipo: null, event_id: 'falta-1' },
  ]} />)
  expect(html).toContain('class="evt-time">11:11<')
})
