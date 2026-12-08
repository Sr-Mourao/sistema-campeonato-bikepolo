import { useState, type FormEvent } from 'react'
import './AjusteCorteFoto.css'

interface Props {
  timeNome: string
  membros: { inscricao_id: number; nome: string }[]
  onSalvar: (dados: { nome: string; email: string; substitui_inscricao_id: number | null; motivo: string }) => Promise<string | null>
  onFechar: () => void
}

// Pessoa substituta (desistência, lesão…): raro, mas fica registrado — conta para os badges do Poloperator.
export default function AdicionarSubstituto({ timeNome, membros, onSalvar, onFechar }: Props) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [substitui, setSubstitui] = useState('')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const falha = await onSalvar({ nome, email, substitui_inscricao_id: substitui ? Number(substitui) : null, motivo })
    setSalvando(false)
    if (falha) setErro(falha)
    else onFechar()
  }

  return (
    <div className="corte-backdrop" onClick={onFechar}>
      <form className="corte-modal" role="dialog" aria-label={`Adicionar substituta em ${timeNome}`} onClick={e => e.stopPropagation()} onSubmit={enviar}>
        <h3>Adicionar pessoa substituta · {timeNome}</h3>
        <p className="corte-dica">Use em caso de desistência ou outro problema. A participação fica registrada (conta para os badges do Poloperator).</p>
        <div style={{ display: 'grid', gap: 10 }}>
          <label>Nome *<input className="adm-select" style={{ width: '100%' }} required maxLength={120} autoFocus value={nome} onChange={e => setNome(e.target.value)} /></label>
          <label>E-mail (opcional, use o do Poloperator se tiver)<input className="adm-select" style={{ width: '100%' }} type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label>Substitui
            <select className="adm-select" style={{ width: '100%' }} value={substitui} onChange={e => setSubstitui(e.target.value)}>
              <option value="">Ninguém (só reforço)</option>
              {membros.map(m => <option key={m.inscricao_id} value={m.inscricao_id}>{m.nome}</option>)}
            </select>
          </label>
          <label>Motivo (opcional)<input className="adm-select" style={{ width: '100%' }} maxLength={200} placeholder="Ex.: lesão, desistência" value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
          {erro && <span style={{ color: 'var(--adm-danger, #ef4444)', fontSize: '.85rem' }}>{erro}</span>}
        </div>
        <div className="corte-acoes">
          <span style={{ flex: 1 }} />
          <button type="button" className="adm-btn adm-btn--sm" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="adm-btn adm-btn--sm adm-btn--success" disabled={salvando}>{salvando ? 'Salvando…' : 'Adicionar substituta'}</button>
        </div>
      </form>
    </div>
  )
}
