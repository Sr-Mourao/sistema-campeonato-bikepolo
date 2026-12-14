import { describe, expect, it } from 'vitest'
import { nomeArquivoJson, rotuloEvento, tempoDoEvento } from './exportacao'

describe('exportação das partidas', () => {
  it('nomeia cada tipo de evento', () => {
    expect(rotuloEvento({ tipo: 'gol', detalhe: 'normal' })).toBe('Gol')
    expect(rotuloEvento({ tipo: 'gol', detalhe: 'gol_contra' })).toBe('Gol contra')
    expect(rotuloEvento({ tipo: 'falta', detalhe: null })).toBe('Falta')
    expect(rotuloEvento({ tipo: 'pausa_tecnica', detalhe: null })).toBe('Pausa técnica')
    expect(rotuloEvento({ tipo: 'pausa_mecanica', detalhe: null })).toBe('Pausa mecânica')
  })

  it('usa o tempo da Mesa e, sem ele, o minuto da súmula', () => {
    expect(tempoDoEvento({ tempo_jogo_s: 0, minuto: 1 })).toBe('00:00')
    expect(tempoDoEvento({ tempo_jogo_s: 605, minuto: 11 })).toBe('10:05')
    expect(tempoDoEvento({ tempo_jogo_s: null, minuto: 5 })).toBe('5º min')
    expect(tempoDoEvento({ tempo_jogo_s: null, minuto: null })).toBe('—')
  })

  it('gera nome de arquivo sem acentos nem símbolos', () => {
    const torneio = { id: 1, nome: '2° Pior — Edição Misto', categoria: 'misto', formato: '', estado: '' }
    expect(nomeArquivoJson({ torneio, gerado_em: '2026-12-14T10:00:00Z' })).toBe('partidas-2-pior-edicao-misto-2026-12-14.json')
  })
})
