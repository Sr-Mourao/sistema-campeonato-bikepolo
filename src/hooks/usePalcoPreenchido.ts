import { useEffect, type RefObject } from 'react'

const PALCO = { largura: 1920, altura: 1080 }

/**
 * Telas de fundo OPACO (Início da live, Sinal caiu): o palco de 1920×1080 é esticado para
 * preencher a janela inteira, sem faixas sobrando. Em 1920×1080 a escala é 1 (nada muda);
 * numa Browser Source com outro tamanho (o OBS cria com 800×600) esticada para o canvas 16:9,
 * o desenho volta à proporção certa em vez de aparecer achatado e com bordas.
 */
export function usePalcoPreenchido(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const ajustar = () => {
      ref.current?.style.setProperty('--palco-ex', String(window.innerWidth / PALCO.largura))
      ref.current?.style.setProperty('--palco-ey', String(window.innerHeight / PALCO.altura))
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
  }, [ref])
}
