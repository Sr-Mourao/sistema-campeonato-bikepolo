import { describe, expect, it } from 'vitest'
import { alertaEntre, lerPreferenciasAlerta } from './alertasRelogio'

describe('alertas do relógio da mesa', () => {
  it('avisa ao cruzar 2 minutos, 1 minuto e 30 segundos', () => {
    expect(alertaEntre(121, 120)).toBe('dois-minutos')
    expect(alertaEntre(61, 60)).toBe('um-minuto')
    expect(alertaEntre(31, 30)).toBe('trinta-segundos')
    expect(alertaEntre(120, 119)).toBeNull()
    expect(alertaEntre(45, 44)).toBeNull()
  })
  it('bipa a cada segundo dos 10 finais e no fim', () => {
    expect(alertaEntre(11, 10)).toBe('contagem')
    expect(alertaEntre(2, 1)).toBe('contagem')
    expect(alertaEntre(1, 0)).toBe('fim')
    expect(alertaEntre(0, 0)).toBeNull()
  })
  it('não dispara sem leitura anterior, com relógio voltando ou em salto grande', () => {
    expect(alertaEntre(null, 120)).toBeNull()
    expect(alertaEntre(100, 1080)).toBeNull()
    expect(alertaEntre(1080, 120)).toBeNull()
  })
  it('preferências começam ligadas e toleram lixo', () => {
    expect(lerPreferenciasAlerta(null)).toEqual({ som: true, vibrar: true })
    expect(lerPreferenciasAlerta({ getItem: () => '{x' })).toEqual({ som: true, vibrar: true })
    expect(lerPreferenciasAlerta({ getItem: () => '{"som":true,"vibrar":false}' })).toEqual({ som: true, vibrar: false })
  })
})
