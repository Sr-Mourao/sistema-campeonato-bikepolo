import { useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useObsDocument } from '../hooks/useObsDocument'
import './TorneioOverlayCamisetas.css'

const PALCO = { largura: 1920, altura: 1080 }

/** QR: lojinha no mesmo endereço em que o overlay está rodando (produção no OBS). */
function urlLojinha() {
  return `${window.location.origin}/lojinha`
}

/**
 * Propaganda das camisetas oficiais com QR para a lojinha. Fundo transparente (a câmera aparece).
 * - 'tela': moldura central (intervalo, entre jogos)
 * - 'rodape': faixa no pé da tela, convive com o placar
 */
export default function TorneioOverlayCamisetas({ formato = 'tela' }: { formato?: 'tela' | 'rodape' }) {
  useObsDocument(formato === 'rodape' ? 'OBS · Camisetas (rodapé)' : 'OBS · Camisetas do PIOR')
  const overlay = useRef<HTMLElement>(null)

  // Composição desenhada em 1920×1080 e escalada inteira (mesmo padrão do Intervalo)
  useEffect(() => {
    const ajustar = () => {
      const escala = Math.min(window.innerWidth / PALCO.largura, window.innerHeight / PALCO.altura)
      overlay.current?.style.setProperty('--cm-escala', String(escala))
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
  }, [])

  const qr = (tamanho: number) => (
    <div className="cm-qr-plate">
      <QRCodeSVG value={urlLojinha()} size={tamanho} level="M" marginSize={1} bgColor="#ffffff" fgColor="#2b0440" title="Abrir a lojinha" />
    </div>
  )

  if (formato === 'rodape') return (
    <main className="cm-overlay" ref={overlay}>
      <div className="cm-stage">
        <section className="cm-rodape" aria-label="Camisetas oficiais na lojinha">
          <img className="cm-rodape-estrela" src="/identidade/estrelas/estrela-01.svg" alt="" aria-hidden="true" />
          <div className="cm-rodape-camisetas" aria-hidden="true">
            <img src="/identidade/lojinha/camiseta-preta.png" alt="" />
            <img src="/identidade/lojinha/camiseta-rosa.webp" alt="" />
          </div>
          <div className="cm-rodape-texto">
            <span>Lojinha oficial</span>
            <strong>Vista o <em>PIOR</em></strong>
            <small>Camisetas preta e rosa · compre pelo celular e retire no evento</small>
          </div>
          <div className="cm-rodape-qr">
            {qr(150)}
            <b>Aponte a<br />câmera</b>
          </div>
        </section>
      </div>
    </main>
  )

  return (
    <main className="cm-overlay" ref={overlay}>
      <div className="cm-stage">
        <div className="cm-regua cm-regua--topo" aria-hidden="true" />
        <div className="cm-regua cm-regua--base" aria-hidden="true" />

        {/* Grafismos fora da moldura: avançam sobre a câmera pelos cantos */}
        <span className="cm-hachura cm-hachura--a" aria-hidden="true" />
        <span className="cm-hachura cm-hachura--b" aria-hidden="true" />

        <section className="cm-moldura" aria-label="Camisetas oficiais na lojinha">

          <div className="cm-camisetas" aria-hidden="true">
            <img className="cm-camiseta cm-camiseta--preta" src="/identidade/lojinha/camiseta-preta.png" alt="" />
            <img className="cm-camiseta cm-camiseta--rosa" src="/identidade/lojinha/camiseta-rosa.webp" alt="" />
          </div>

          <div className="cm-texto">
            <p className="cm-kicker">Lojinha oficial · 2° Pior Campeonato de Bici Polo</p>
            <h1>Vista<br />o <em>PIOR</em></h1>
            <p className="cm-sub">Camisetas preta e rosa. Compre pelo celular e retire no evento.</p>
            <p className="cm-apoio">Cada camiseta ajuda a bancar a estrutura do campeonato.</p>
            <div className="cm-qr">
              {qr(190)}
              <div className="cm-qr-cta"><strong>Aponte a câmera</strong><span>e garanta a sua</span></div>
            </div>
          </div>
        </section>

        <img className="cm-estrela cm-estrela--a" src="/identidade/estrelas/estrela-01.svg" alt="" aria-hidden="true" />
        <img className="cm-estrela cm-estrela--b" src="/identidade/estrelas/estrela-02.svg" alt="" aria-hidden="true" />
      </div>
    </main>
  )
}
