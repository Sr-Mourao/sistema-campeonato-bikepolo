import { useState, type FormEvent } from 'react'
import './AjusteCorteFoto.css'

interface Props {
  timeNome: string
  membros: { inscricao_id: number; nome: string }[]
  /** Pessoas já inscritas no campeonato (sem time ou em outro time) */
  inscritos: { inscricao_id: number; nome: string; detalhe: string }[]
  onSalvar: (dados: { nome: string; email: string; substitui_inscricao_id: number | null; motivo: string; inscricao_existente_id: number | null }) => Promise<string | null>
  onFechar: () => void
}

// Pessoa substituta (desistência, lesão…): raro, mas fica registrado — conta para os badges do Poloperator.
export default function AdicionarSubstituto({ timeNome, membros, inscritos, onSalvar, onFechar }: Props) {
  const [busca, setBusca] = useState('')
  const [escolhida, setEscolhida] = useState<Props['inscritos'][number] | null>(null)
  const [nova, setNova] = useState(false)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [substitui, setSubstitui] = useState('')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!escolhida && !nova) { setErro('Escolha uma pessoa já inscrita ou cadastre uma nova.'); return }
    setSalvando(true)
    const falha = await onSalvar({
      nome: escolhida ? escolhida.nome : nome,
      email: escolhida ? '' : email,
      substitui_inscricao_id: substitui ? Number(substitui) : null,
      motivo,
      inscricao_existente_id: escolhida ? escolhida.inscricao_id : null,
    })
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
          {escolhida ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', border: '1px solid var(--adm-border, #333)', borderRadius: 8 }}>
              <span style={{ flex: 1 }}><b>{escolhida.nome}</b> <small style={{ opacity: .7 }}>· já inscrita ({escolhida.detalhe})</small></span>
              <button type="button" className="adm-btn adm-btn--sm" onClick={() => setEscolhida(null)}>Trocar</button>
            </div>
          ) : !nova ? (
            <div style={{ display: 'grid', gap: 6 }}>
              <label>Pessoa já inscrita no campeonato?
                <input className="adm-select" style={{ width: '100%' }} autoFocus placeholder="Buscar pelo nome" value={busca} onChange={e => setBusca(e.target.value)} />
              </label>
              {busca.trim().length >= 2 && (
                <div style={{ display: 'grid', gap: 4, maxHeight: 180, overflowY: 'auto' }}>
                  {inscritos.filter(p => p.nome.toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'))).slice(0, 12).map(p => (
                    <button type="button" key={p.inscricao_id} className="adm-btn adm-btn--sm" style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => { setEscolhida(p); setErro('') }}>
                      {p.nome} <small style={{ opacity: .65, marginLeft: 6 }}>{p.detalhe}</small>
                    </button>
                  ))}
                  {!inscritos.some(p => p.nome.toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'))) && <small style={{ opacity: .7 }}>Ninguém inscrito com esse nome.</small>}
                </div>
              )}
              <button type="button" className="adm-btn adm-btn--sm" style={{ justifySelf: 'start' }} onClick={() => { setNova(true); setNome(busca.trim()); setErro('') }}>+ Não está inscrita: cadastrar pessoa nova</button>
            </div>
          ) : (
            <>
              <label>Nome *<input className="adm-select" style={{ width: '100%' }} required maxLength={120} autoFocus value={nome} onChange={e => setNome(e.target.value)} /></label>
              <label>E-mail (opcional, use o do Poloperator se tiver)<input className="adm-select" style={{ width: '100%' }} type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
              <button type="button" className="adm-btn adm-btn--sm" style={{ justifySelf: 'start' }} onClick={() => setNova(false)}>← Buscar entre as inscritas</button>
            </>
          )}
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
