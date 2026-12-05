import { describe, expect, it } from 'vitest'
import { pontoDaFoto, posicaoDaFoto } from './fotoPosicao'

describe('enquadramento da foto', () => {
  it('lê o ponto do fragmento, mesmo depois do ?v=', () => {
    expect(posicaoDaFoto('/imgs/atletas/7/foto.webp?v=1#p=40,20')).toBe('40% 20%')
    expect(pontoDaFoto('/imgs/atletas/7/foto.webp#p=0,100')).toEqual({ x: 0, y: 100 })
  })
  it('sem ajuste usa o centro', () => {
    expect(posicaoDaFoto('/imgs/atletas/7/foto.webp?v=1')).toBeUndefined()
    expect(posicaoDaFoto(null)).toBeUndefined()
    expect(posicaoDaFoto('/f.webp#p=50,50')).toBeUndefined()
  })
  it('limita valores fora da faixa', () => {
    expect(pontoDaFoto('/f.webp#p=250,30')).toEqual({ x: 100, y: 30 })
  })
})
