import { useRef, useState, type PointerEvent } from 'react'
import { pontoDaFoto } from '../../components/equipes/fotoPosicao'
import './AjusteCorteFoto.css'

interface Props {
  nome: string
  foto: string
  onSalvar: (x: number, y: number) => Promise<boolean>
  onFechar: () => void
}

// Escolhe o ponto da foto que fica no centro do recorte (círculos do overlay, cards etc.).
// Clique ou arraste sobre a foto inteira; as prévias mostram como fica.
export default function AjusteCorteFoto({ nome, foto, onSalvar, onFechar }: Props) {
  const [ponto, setPonto] = useState(() => pontoDaFoto(foto))
  const [salvando, setSalvando] = useState(false)
  const arrastando = useRef(false)
  const src = foto.split('#')[0]
  const pos = `${ponto.x}% ${ponto.y}%`

  function marcar(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)))
    const y = Math.round(Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)))
    setPonto({ x, y })
  }

  async function salvar() {
    setSalvando(true)
    const ok = await onSalvar(ponto.x, ponto.y)
    setSalvando(false)
    if (ok) onFechar()
  }

  return (
    <div className="corte-backdrop" onClick={onFechar}>
      <div className="corte-modal" role="dialog" aria-label={`Ajustar corte da foto de ${nome}`} onClick={e => e.stopPropagation()}>
        <h3>Ajustar corte · {nome}</h3>
        <p className="corte-dica">Clique (ou arraste) no ponto que deve ficar no centro — normalmente o rosto.</p>
        <div className="corte-corpo">
          <div
            className="corte-foto"
            onPointerDown={e => { arrastando.current = true; e.currentTarget.setPointerCapture(e.pointerId); marcar(e) }}
            onPointerMove={e => { if (arrastando.current) marcar(e) }}
            onPointerUp={() => { arrastando.current = false }}
          >
            <img src={src} alt="" draggable={false} />
            <span className="corte-mira" style={{ left: `${ponto.x}%`, top: `${ponto.y}%` }} />
          </div>
          <div className="corte-previas">
            <img className="corte-previa corte-previa--circulo" src={src} alt="" style={{ objectPosition: pos }} />
            <img className="corte-previa corte-previa--retrato" src={src} alt="" style={{ objectPosition: pos }} />
            <small>Prévias</small>
          </div>
        </div>
        <div className="corte-acoes">
          <button type="button" className="adm-btn adm-btn--sm" onClick={() => setPonto({ x: 50, y: 50 })}>Centralizar</button>
          <span style={{ flex: 1 }} />
          <button type="button" className="adm-btn adm-btn--sm" onClick={onFechar}>Cancelar</button>
          <button type="button" className="adm-btn adm-btn--sm adm-btn--success" disabled={salvando} onClick={salvar}>
            {salvando ? 'Salvando…' : 'Salvar corte'}
          </button>
        </div>
      </div>
    </div>
  )
}
