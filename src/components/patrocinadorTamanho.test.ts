import { describe, expect, it } from 'vitest'
import { blocoRodape, colunasRodape, escalaValida, fatorLogo, type BlocoRodape } from './patrocinadorTamanho'

describe('tamanho das logos de patrocinadores', () => {
  it('automático equilibra pelo formato: quadrada cresce, muito larga encolhe', () => {
    expect(fatorLogo('auto', 2.5)).toBe(1)
    expect(fatorLogo('auto', 1)).toBe(1.58) // quadrada: √2,5
    expect(fatorLogo('auto', 2)).toBe(1.12)
    expect(fatorLogo('auto', 8)).toBe(0.8) // muito larga: limitada a 0.8
  })
  it('sem proporção conhecida (imagem ainda carregando) usa 1', () => {
    expect(fatorLogo('auto', undefined)).toBe(1)
    expect(fatorLogo('auto', 0)).toBe(1)
  })
  it('tamanho fixo escolhido no admin ignora o formato', () => {
    expect(fatorLogo('pequena', 1)).toBe(0.75)
    expect(fatorLogo('normal', 1)).toBe(1)
    expect(fatorLogo('grande', 8)).toBe(1.4)
  })
  it('valor desconhecido vira automático', () => {
    expect(escalaValida('gigante')).toBe('auto')
    expect(fatorLogo(null, 1)).toBe(1.58)
  })
})

describe('bloco do rodapé', () => {
  it('automático: quadradas e quase quadradas ganham bloco grande', () => {
    expect(blocoRodape('auto', 1)).toBe('grande')
    expect(blocoRodape('auto', 1.44)).toBe('grande') // Luli Shield
    expect(blocoRodape('auto', 2.4)).toBe('normal')
    expect(blocoRodape('auto', undefined)).toBe('normal')
  })
  it('escolha do admin manda', () => {
    expect(blocoRodape('grande', 3)).toBe('grande')
    expect(blocoRodape('normal', 1)).toBe('normal')
    expect(blocoRodape('pequena', 1)).toBe('pequeno')
  })
})

describe('colunas do mosaico do rodapé', () => {
  it('grande sozinho; baixos empilhados em dupla; sobra fica numa coluna só', () => {
    const b = (x: string): BlocoRodape => (x.startsWith('G') ? 'grande' : 'normal')
    expect(colunasRodape(['G1', 'G2', 'n1', 'n2', 'n3'], b)).toEqual([['G1'], ['G2'], ['n1', 'n2'], ['n3']])
    expect(colunasRodape(['n1', 'G1', 'n2'], b)).toEqual([['n1', 'n2'], ['G1']])
  })
})
