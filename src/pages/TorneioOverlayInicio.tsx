import { useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useObsDocument } from '../hooks/useObsDocument'
import { usePalcoPreenchido } from '../hooks/usePalcoPreenchido'
import { useStreamingSync } from '../hooks/useStreamingSync'
import { mesaTemTimes, nextScheduledMatch } from '../services/streamingState'
import { tamanhoDoConfronto } from '../components/obs/inicioLive'
import './TorneioOverlayInicio.css'

const SITE = 'https://pior.bikepolo.com.br'
const LOJINHA = `${SITE}/lojinha`
const FAIXA = Array.from({ length: 6 }, (_, i) => i)

/**
 * Tela de abertura da live ("começa já"): fundo bege chapado, grade de cartões sólidos
 * com o título, o primeiro jogo da mesa e QRs do site e da lojinha.
 * Opaca: entra antes da câmera. Browser Source direta ou cena da Central na mesa.
 */
export default function TorneioOverlayInicio() {
  useObsDocument('OBS · Início da live')
  const { state, teams } = useStreamingSync({ mirror: true })
  const preview = new URLSearchParams(window.location.search).has('preview')
  const overlay = useRef<HTMLElement>(null)

  usePalcoPreenchido(overlay)

  const primeiro = mesaTemTimes(state)
    ? { a: state.a.name, b: state.b.name, label: state.label }
    : nextScheduledMatch(state, teams) ?? (preview ? { a: 'Alento', b: 'Buena Mira', label: 'Rodada 1 · Jogo 1' } : null)

  return (
    <main className="il-overlay" ref={overlay}>
      <div className="il-stage">
        <header className="il-topo">
          <img src="/identidade/overlay/logo-camp-horizontal.webp" alt="2° Pior Campeonato de Bici Polo" className="il-logo" />
          <div className="il-meta">
            <span><b className="il-ponto" aria-hidden="true" /> Transmissão oficial</span>
            <span>12–13 dez 2026</span>
            <span>Curitiba · PR</span>
          </div>
        </header>

        <section className="il-card il-principal">
          <span className="il-tag">00 — Abertura</span>
          <h1>A live<br />começa<br /><em>já!</em></h1>
          <div className="il-rodape-card">
            {primeiro && (
              <div className="il-jogo">
                <span className="il-micro">Primeiro jogo{primeiro.label && ` · ${primeiro.label}`}</span>
                <strong className={`il-confronto il-confronto--${tamanhoDoConfronto(primeiro.a, primeiro.b)}`}>{primeiro.a} <em>×</em> {primeiro.b}</strong>
              </div>
            )}
          </div>
          <img src="/identidade/artes/lobo-taco.webp" alt="" className="il-lobo" aria-hidden="true" />
        </section>

        <section className="il-card il-site" aria-label="Site do campeonato">
          <span className="il-tag">01 / Site</span>
          <div className="il-qr-linha">
            <div className="il-qr"><QRCodeSVG value={SITE} size={196} level="M" marginSize={1} bgColor="#ffffff" fgColor="#2b0440" title="Abrir o site" /></div>
            <div>
              <h2>Tabelas, jogos e placar ao vivo</h2>
              <p className="il-url">pior.bikepolo.com.br</p>
            </div>
          </div>
        </section>

        <section className="il-card il-loja" aria-label="Lojinha oficial">
          <span className="il-tag">02 / Lojinha</span>
          <div className="il-qr-linha">
            <div className="il-qr"><QRCodeSVG value={LOJINHA} size={196} level="M" marginSize={1} bgColor="#ffffff" fgColor="#2b0440" title="Abrir a lojinha" /></div>
            <div>
              <h2>Vista o PIOR</h2>
              <div className="il-camisetas" aria-hidden="true">
                <img src="/identidade/lojinha/camiseta-preta.png" alt="" />
                <img src="/identidade/lojinha/camiseta-rosa.webp" alt="" />
              </div>
              <p className="il-url">pior.bikepolo.com.br/lojinha</p>
            </div>
          </div>
        </section>

        <div className="il-faixa" aria-hidden="true">
          <div className="il-faixa-trilho">
            {[0, 1].map(bloco => (
              <span key={bloco} className="il-faixa-bloco">
                {FAIXA.map(i => (
                  <span key={i}>2° Pior Campeonato de Bici Polo <img src="/identidade/estrelas/estrela-01.svg" alt="" /></span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
