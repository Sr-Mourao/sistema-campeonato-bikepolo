import { describe, expect, it } from 'vitest'
import { tamanhoDoConfronto } from './inicioLive'

describe('tela de início da live — confronto', () => {
  it('nomes curtos usam a fonte grande', () => {
    expect(tamanhoDoConfronto('Alento', 'Buena Mira')).toBe('g')
  })

  it('reduz a fonte conforme os nomes crescem', () => {
    expect(tamanhoDoConfronto('Os Pior do Bairro', 'Buena Mira')).toBe('m')
    expect(tamanhoDoConfronto('Clube Curitibano Polo', 'Bike Polo SP')).toBe('p')
  })

  it('nomes muito longos vão para o menor tamanho, com quebra de linha', () => {
    expect(tamanhoDoConfronto('Associação Desportiva de Bici Polo de Florianópolis', 'Alento')).toBe('pp')
    expect(tamanhoDoConfronto('Sociedade Recreativa Pedal', 'Coletivo Bici Polo Litoral')).toBe('pp')
  })
})
