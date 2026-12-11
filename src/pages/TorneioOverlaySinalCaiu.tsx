import { useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useObsDocument } from '../hooks/useObsDocument'
import { usePalcoPreenchido } from '../hooks/usePalcoPreenchido'
import { useStreamingSync } from '../hooks/useStreamingSync'
import { nextScheduledMatch } from '../services/streamingState'
import { placarParaSinal } from '../components/obs/sinalCaiu'
import IntervalSponsor from '../components/obs/IntervalSponsor'
import { usePatrocinadores } from '../hooks/usePatrocinadores'
// Estilos da placa de apoio (.iv-sponsor*, cortina, keyframes) vêm do Intervalo
import './TorneioIntervalo.css'
import './TorneioOverlaySinalCaiu.css'

const QR_LINK = 'https://pior.bikepolo.com.br/torneio'

/**
 * Tela cheia OPACA para quando a imagem da quadra cai (câmera/celular desconectou):
 * avisa que a transmissão volta já e mantém o público com o placar da mesa e o QR do site.
 * Funciona como Browser Source direta no OBS ou como cena da Central na mesa.
 */
export default function TorneioOverlaySinalCaiu() {
  useObsDocument('OBS · Sinal caiu')
  const { state, teams } = useStreamingSync({ mirror: true })
  const preview = new URLSearchParams(window.location.search).has('preview')
  const placar = placarParaSinal(state, preview)
  const proxima = nextScheduledMatch(state, teams)
  const patrocinadores = usePatrocinadores()
  const overlay = useRef<HTMLElement>(null)

  usePalcoPreenchido(overlay)

  return (
    <main className="sc-overlay" ref={overlay}>
      <div className="sc-stage">
        <div className="sc-regua sc-regua--topo" aria-hidden="true" />
        <div className="sc-regua sc-regua--base" aria-hidden="true" />
        <span className="sc-hachura" aria-hidden="true" />

        <img src="/identidade/overlay/logo-camp-horizontal.webp" alt="2° Pior Campeonato de Bici Polo" className="sc-logo" />

        <section className="sc-aviso" aria-live="polite">
          <p className="sc-kicker">
            <span className="sc-sinal" aria-hidden="true"><i /><i /><i /><i /></span>
            Transmissão interrompida
          </p>
          <h1>Já<br /><em>voltamos!</em></h1>
          <p className="sc-sub">Estamos reconectando a imagem da quadra. O jogo segue rolando por lá.</p>
        </section>

        {placar && (
          <section className="sc-placar" aria-label="Placar atual">
            <span className="sc-placar-k">Placar agora{placar.label && <i> · {placar.label}</i>}</span>
            <div className="sc-placar-linha">
              <b className="sc-time sc-time--a" style={{ '--tc': placar.corA } as React.CSSProperties}>{placar.a}</b>
              <strong className="sc-gols">{placar.golsA}<em>×</em>{placar.golsB}</strong>
              <b className="sc-time sc-time--b" style={{ '--tc': placar.corB } as React.CSSProperties}>{placar.b}</b>
            </div>
            {proxima && <span className="sc-proxima">Depois: {proxima.a} × {proxima.b}</span>}
          </section>
        )}

        <aside className="sc-qr">
          <div className="sc-qr-plate">
            <QRCodeSVG value={QR_LINK} size={170} level="M" marginSize={1} bgColor="#ffffff" fgColor="#2b0440" title="Abrir tabelas e placar ao vivo" />
          </div>
          <div className="sc-qr-cta"><strong>Placar ao vivo</strong><span>tabelas e jogos no site</span></div>
        </aside>

        {/* Carrossel de apoio, o mesmo do Intervalo (troca por cortina a cada 8 s) */}
        <div className="sc-apoio">
          <IntervalSponsor patrocinadores={patrocinadores} />
        </div>

        {/* Lobo encostado em cima da placa de apoio, como no Intervalo */}
        <img src="/identidade/artes/lobo-encostado.webp" alt="" className="sc-lobo" aria-hidden="true" />
      </div>
    </main>
  )
}
