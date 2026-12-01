import { useState, type CSSProperties, type SyntheticEvent } from 'react'
import { fatorLogo, type EscalaLogo } from './patrocinadorTamanho'

interface Props {
  src: string
  alt: string
  escala?: EscalaLogo | null
  className?: string
}

// Logo da faixa de apoiadores: a altura base vem do CSS e é multiplicada por --logo-escala,
// calculada pelo formato da imagem (lido no carregamento) ou pelo tamanho fixado no admin.
export default function LogoFaixa({ src, alt, escala, className = 'red-zone-logo' }: Props) {
  const [proporcao, setProporcao] = useState<number | null>(null)

  function carregou(e: SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget
    if (w > 0 && h > 0) setProporcao(w / h)
  }

  function falhou(e: SyntheticEvent<HTMLImageElement>) {
    e.currentTarget.style.visibility = 'hidden'
  }

  const style = { '--logo-escala': fatorLogo(escala, proporcao) } as CSSProperties
  return <img src={src} alt={alt} className={className} style={style} onLoad={carregou} onError={falhou} />
}
