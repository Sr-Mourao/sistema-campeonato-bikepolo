import { describe, expect, it } from 'vitest'
import type { Jogo } from '../../admin/torneio/torneioApi'
import { agruparJogosPorEtapa, escolherTorneioAtivo, etapaInicial, lerFonteMesa, situacaoDoVinculo } from './campeonatoMesa'

const jogo = (id: number, codigo: string, patch: Partial<Jogo> = {}): Jogo => ({
  id, torneio_id: 2, fase_id: 1, codigo, bracket: null, ordem: id, time_a_id: 10 + id, time_b_id: 20 + id,
  time_a_nome: `A${id}`, time_b_nome: `B${id}`, time_a_origem: null, time_b_origem: null, is_bye: 0, bye_motivo: null,
  status: 'agendado', placar_a: null, placar_b: null, vencedor_time_id: null, wo: 0, overtime: 0,
  horario_previsto: null, horario_inicio_real: null, horario_fim_real: null, observacoes: null,
  fase_tipo: 'round_robin', fase_rodada: 1, fase_rotulo: 'Todos contra todos — Rodada 1', fase_estado: 'confirmada',
  ...patch,
} as Jogo)

describe('fonte de dados da mesa', () => {
  it('padrão é o campeonato; "teste" só quando escolhido', () => {
    expect(lerFonteMesa(null)).toBe('campeonato')
    expect(lerFonteMesa({ getItem: () => 'teste' })).toBe('teste')
    expect(lerFonteMesa({ getItem: () => 'qualquer' })).toBe('campeonato')
    expect(lerFonteMesa({ getItem: () => { throw new Error('bloqueado') } })).toBe('campeonato')
  })
})

describe('torneio ativo da mesa', () => {
  it('é o Misto mais recente em aberto, ignorando arquivados e MTNB', () => {
    expect(escolherTorneioAtivo([
      { id: 1, categoria: 'misto', estado: 'CONFIGURACAO' },
      { id: 2, categoria: 'mtnb', estado: 'PRIMEIRA_FASE' },
      { id: 3, categoria: 'demo_arquivado', estado: 'PRIMEIRA_FASE' },
      { id: 4, categoria: 'misto', estado: 'PRIMEIRA_FASE' },
    ])).toBe(4)
  })
  it('sem Misto em aberto, usa o Misto mais recente; sem Misto, nenhum', () => {
    expect(escolherTorneioAtivo([{ id: 5, categoria: 'misto', estado: 'FINALIZADO' }, { id: 3, categoria: 'misto', estado: 'FINALIZADO' }])).toBe(5)
    expect(escolherTorneioAtivo([{ id: 2, categoria: 'mtnb', estado: 'PRIMEIRA_FASE' }])).toBeNull()
  })
})

describe('jogos por etapa', () => {
  const jogos = [
    jogo(1, 'RR1.1', { status: 'encerrado', placar_a: 2, placar_b: 1 }), jogo(2, 'RR1.2', { status: 'encerrado' }),
    jogo(3, 'RR2.1', { fase_rodada: 2 }), jogo(4, 'RR2.2', { fase_rodada: 2, status: 'em_andamento' }),
    jogo(5, 'BYE', { fase_rodada: 2, is_bye: 1 }),
    jogo(6, 'QA', { fase_tipo: 'double', fase_rodada: null, fase_rotulo: 'Double Elimination' }),
  ]
  it('agrupa na ordem oficial, sem bye, contando pendentes', () => {
    const etapas = agruparJogosPorEtapa(jogos)
    expect(etapas.map(e => [e.curto, e.rotulo, e.jogos.map(j => j.codigo), e.pendentes])).toEqual([
      ['R1', 'Rodada 1', ['RR1.1', 'RR1.2'], 0],
      ['R2', 'Rodada 2', ['RR2.1', 'RR2.2'], 2],
      ['Double', 'Double Elimination', ['QA'], 1],
    ])
  })
  it('abre na etapa do jogo em foco; sem foco, na primeira com pendência', () => {
    const etapas = agruparJogosPorEtapa(jogos)
    expect(etapaInicial(etapas, 'QA')).toBe('double-')
    expect(etapaInicial(etapas, null)).toBe('round_robin-2')
    expect(etapaInicial([], null)).toBeNull()
  })
})

describe('vínculo da mesa com o campeonato', () => {
  const link = { torneioId: 2, torneioNome: 'T', jogoId: 67, jogoCodigo: 'RR1.1', faseRotulo: 'R1', timeAId: 11, timeBId: 21 }
  it('ok quando o jogo existe com os mesmos times', () => {
    expect(situacaoDoVinculo(link, 2, [jogo(67, 'RR1.1', { time_a_id: 11, time_b_id: 21 })]).tipo).toBe('ok')
  })
  it('jogo removido (1ª fase refeita) sugere o jogo de mesmo código', () => {
    const novo = jogo(90, 'RR1.1')
    expect(situacaoDoVinculo(link, 2, [novo])).toEqual({ tipo: 'jogo_removido', substituto: novo })
  })
  it('times mudaram no mesmo jogo', () => {
    expect(situacaoDoVinculo(link, 2, [jogo(67, 'RR1.1', { time_a_id: 99, time_b_id: 21 })]).tipo).toBe('times_mudaram')
  })
  it('vínculo de outro torneio', () => {
    expect(situacaoDoVinculo(link, 3, []).tipo).toBe('outro_torneio')
  })
})
