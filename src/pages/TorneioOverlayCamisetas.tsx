import { useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useObsDocument } from '../hooks/useObsDocument'
import './TorneioOverlayCamisetas.css'

const PALCO = { largura: 1920, altura: 1080 }

/** QR: lojinha no mesmo endereço em que o overlay está rodando (produção no OBS). */
function urlLojinha() {
  return `${window.location.origin}/lojinha`
}

/** /torneio/overlay/camisetas — propaganda das camisetas oficiais com QR para a lojinha. */
export default function TorneioOverlayCamisetas() {
  useObsDocument('OBS · Camisetas do PIOR')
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

  return (
    <main className="cm-overlay" ref={overlay}>
      <div className="cm-stage">
        <span className="cm-estrela cm-estrela--a" aria-hidden="true" />
        <span className="cm-estrela cm-estrela--b" aria-hidden="true" />
        <span className="cm-estrela cm-estrela--c" aria-hidden="true" />

        <div className="cm-camisetas" aria-hidden="true">
          <img className="cm-camiseta cm-camiseta--preta" src="/imgs/lojinha/camiseta-preta.png" alt="" />
          <img className="cm-camiseta cm-camiseta--rosa" src="/imgs/lojinha/camiseta-rosa.webp" alt="" />
        </div>

        <section className="cm-texto">
          <p className="cm-kicker">Lojinha oficial · 2° Pior Campeonato de Bici Polo</p>
          <h1>Vista<br />o <em>PIOR</em></h1>
          <p className="cm-sub">Camisetas preta e rosa. Compre pelo celular e retire no evento.</p>
          <p className="cm-apoio">Cada camiseta ajuda a bancar a estrutura do campeonato.</p>

          <div className="cm-qr">
            <div className="cm-qr-plate">
              <QRCodeSVG value={urlLojinha()} size={232} level="M" marginSize={1} bgColor="#ffffff" fgColor="#2b0440" title="Abrir a lojinha" />
            </div>
            <div className="cm-qr-cta">
              <strong>Aponte a câmera</strong>
              <span>e garanta a sua</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
