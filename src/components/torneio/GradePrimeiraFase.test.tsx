import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { GradeJogos, type JogoGrade } from './GradePrimeiraFase'

const PARES = [[1, 2], [3, 4], [5, 6], [7, 8], [1, 3], [2, 4], [5, 7], [6, 8], [2, 3], [1, 4], [6, 7], [5, 8],
  [3, 7], [2, 6], [4, 8], [1, 5], [2, 7], [3, 8], [1, 6], [4, 5], [2, 8], [1, 7], [3, 5], [4, 6], [1, 8], [2, 5], [4, 7], [3, 6]]

function jogos(feitos: number, aoVivo = false): JogoGrade[] {
  return PARES.map(([a, b], i) => ({
    codigo: `RR${Math.floor(i / 4) + 1}.${(i % 4) + 1}`, ordem: (i % 4) + 1, fase_rodada: Math.floor(i / 4) + 1, is_bye: 0,
    status: i < feitos ? 'encerrado' : i === feitos && aoVivo ? 'em_andamento' : 'agendado',
    time_a_id: a, time_b_id: b, time_a_nome: `Time ${a}`, time_b_nome: `Time ${b}`,
    placar_a: i < feitos ? 1 : null, placar_b: i < feitos ? 0 : null,
  }))
}

/** Número do jogo (cabeçalho) que carrega a marca. */
const marca = (html: string, cls: string) => [...html.matchAll(new RegExp(`<th class="gpf-num [^"]*${cls}[^"]*">(\\d+)</th>`, 'g'))].map(m => Number(m[1]))

describe('GradeJogos', () => {
  it('limite justo acompanha a rodada do próximo jogo (admin)', () => {
    expect(marca(renderToStaticMarkup(<GradeJogos jogos={jogos(2)} comGrupos admin />), 'gpf-l-limite')).toEqual([4])
    expect(marca(renderToStaticMarkup(<GradeJogos jogos={jogos(12)} comGrupos admin />), 'gpf-l-limite')).toEqual([16])
    expect(marca(renderToStaticMarkup(<GradeJogos jogos={jogos(12, true)} comGrupos admin />), 'gpf-l-limite')).toEqual([16])
    expect(marca(renderToStaticMarkup(<GradeJogos jogos={jogos(21)} comGrupos admin />), 'gpf-l-limite')).toEqual([24])
  })

  it('agora fica antes do jogo ao vivo ou depois do último encerrado', () => {
    expect(marca(renderToStaticMarkup(<GradeJogos jogos={jogos(12)} comGrupos admin />), 'gpf-l-agora')).toEqual([12])
    expect(marca(renderToStaticMarkup(<GradeJogos jogos={jogos(13, true)} comGrupos admin />), 'gpf-l-agora')).toEqual([13])
  })

  it('público: sem grupos e sem limite justo', () => {
    const html = renderToStaticMarkup(<GradeJogos jogos={jogos(14)} comGrupos={false} />)
    expect(html).not.toContain('gpf-l-limite')
    expect(html).not.toContain('Limite justo')
    expect(html).not.toContain('gpf-tag')
    expect(marca(html, 'gpf-l-agora')).toEqual([14])
  })
})
