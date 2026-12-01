import { useEffect, useState, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { adminGet, adminPostStrict } from '../adminApi'
import { adminPostMultipart } from './lojinha/adminUpload'
import type { Patrocinador } from '../../hooks/usePatrocinadores'
import LogoFaixa from '../../components/LogoFaixa'
import { ESCALAS_LOGO, ESCALAS_RODAPE, blocoRodape, escalaValida, type EscalaLogo, type OpcaoEscala } from '../../components/patrocinadorTamanho'
import './Patrocinadores.css'

interface Cadastro extends Patrocinador {
  id: number
  ordem: number
  oculto: boolean
  miniatura: string | null
}

const API = '/api/admin/patrocinadores.php'
const logoStyle = { width: 56, height: 44, objectFit: 'contain' } as const

export default function Patrocinadores() {
  const [lista, setLista] = useState<Cadastro[] | null>(null)
  const [formulario, setFormulario] = useState<{ patrocinador?: Cadastro } | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [escala, setEscala] = useState<EscalaLogo>('auto')
  const [escalaRodape, setEscalaRodape] = useState<EscalaLogo>('auto')
  const [arquivoPrevia, setArquivoPrevia] = useState<string | null>(null)

  useEffect(() => () => { if (arquivoPrevia) URL.revokeObjectURL(arquivoPrevia) }, [arquivoPrevia])

  useEffect(() => {
    let ativo = true
    adminGet<Cadastro[]>(API).then(dados => {
      if (!ativo) return
      setLista(dados)
      setCarregando(false)
    })
    return () => { ativo = false }
  }, [])

  const editando = formulario?.patrocinador

  function abrir(patrocinador?: Cadastro) {
    setErro('')
    setAviso('')
    setEscala(escalaValida(patrocinador?.escala))
    setEscalaRodape(escalaValida(patrocinador?.escalaRodape))
    setArquivoPrevia(null)
    setFormulario({ patrocinador })
  }

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    form.set('acao', 'salvar')
    if (editando) form.set('id', String(editando.id))

    setOcupado(true)
    setErro('')
    try {
      const dados = await adminPostMultipart<Cadastro[]>(API, form)
      if (!dados) return
      setLista(dados)
      setFormulario(null)
      setAviso(editando ? 'Patrocinador atualizado.' : 'Patrocinador cadastrado.')
    } catch (error) {
      setErro((error as { message?: string }).message ?? 'Não foi possível salvar o patrocinador.')
    } finally {
      setOcupado(false)
    }
  }

  async function excluir(patrocinador: Cadastro) {
    if (!window.confirm(`Excluir “${patrocinador.nome}” da lista de patrocinadores?`)) return
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      const dados = await adminPostStrict<Cadastro[]>(API, { acao: 'excluir', id: patrocinador.id })
      setLista(dados)
      setAviso('Patrocinador excluído.')
    } catch (error) {
      setErro((error as { message?: string }).message ?? 'Não foi possível excluir o patrocinador.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div>
      <div className="adm-toolbar">
        <button type="button" className="adm-btn adm-btn--sm" disabled={!lista || ocupado} onClick={() => abrir()}>
          <Plus size={16} /> Novo patrocinador
        </button>
      </div>
      {aviso && <p role="status">{aviso}</p>}
      {erro && !formulario && <p role="alert">{erro}</p>}
      {carregando && <p role="status">Carregando patrocinadores…</p>}
      {!carregando && !lista && <p role="alert">Não foi possível carregar os patrocinadores.</p>}
      {lista?.length === 0 && <p>Nenhum patrocinador cadastrado.</p>}
      {!!lista?.length && (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr><th>Imagem</th><th>Nome</th><th>Link</th><th>Ordem</th><th>Tamanho na faixa</th><th>Tamanho no rodapé</th><th>Visibilidade</th><th>Ações</th></tr>
            </thead>
            <tbody>
              {lista.map(p => (
                <tr key={p.id}>
                  <td>{(p.logoOriginal || p.logo) && <img src={p.logoOriginal ?? p.logo ?? undefined} alt="" style={logoStyle} />}</td>
                  <td>{p.nome}</td>
                  <td>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">Abrir link</a> : '—'}</td>
                  <td>{p.ordem}</td>
                  <td>{ESCALAS_LOGO.find(e => e.valor === escalaValida(p.escala))?.rotulo}</td>
                  <td>{ESCALAS_RODAPE.find(e => e.valor === escalaValida(p.escalaRodape))?.rotulo}</td>
                  <td>{p.oculto ? 'Oculto' : 'Publicado'}</td>
                  <td>
                    <button type="button" className="adm-btn adm-btn--sm" disabled={ocupado} onClick={() => abrir(p)}>Editar</button>{' '}
                    <button type="button" className="adm-btn adm-btn--sm adm-btn--danger" disabled={ocupado} onClick={() => void excluir(p)}>Excluir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {formulario && (
        <div className="adm-drawer-overlay" onClick={() => { if (!ocupado) setFormulario(null) }}>
          <form className="adm-drawer" role="dialog" aria-modal="true" aria-labelledby="patrocinador-titulo"
            onClick={event => event.stopPropagation()} onSubmit={salvar}>
            <div className="adm-drawer-header">
              <h2 id="patrocinador-titulo">{editando ? 'Editar patrocinador' : 'Novo patrocinador'}</h2>
              <button type="button" className="adm-drawer-close" disabled={ocupado} onClick={() => setFormulario(null)} aria-label="Fechar">
                <X size={20} />
              </button>
            </div>
            <div className="adm-drawer-body">
              <div className="adm-field">
                <label htmlFor="patrocinador-nome">Nome</label>
                <input id="patrocinador-nome" name="nome" defaultValue={editando?.nome} maxLength={120} required autoFocus />
              </div>
              <div className="adm-field">
                <label htmlFor="patrocinador-link">Link de redirecionamento (opcional)</label>
                <input id="patrocinador-link" name="url" type="url" defaultValue={editando?.url} maxLength={2048} placeholder="https://" />
              </div>
              <div className="adm-field">
                <label htmlFor="patrocinador-imagem">{editando ? 'Substituir imagem' : 'Imagem'}</label>
                {editando && (editando.logoOriginal || editando.logo) && (
                  <img src={editando.logoOriginal ?? editando.logo ?? undefined} alt={editando.nome} style={logoStyle} />
                )}
                <input id="patrocinador-imagem" name="imagem" type="file"
                  onChange={e => { const f = e.currentTarget.files?.[0]; setArquivoPrevia(f ? URL.createObjectURL(f) : null) }} accept="image/png,image/jpeg,image/webp" aria-describedby="patrocinador-formatos" required={!editando} />
                <small id="patrocinador-formatos">PNG, JPEG ou WebP, até 2 MB.</small>
              </div>
              <div className="adm-field">
                <label htmlFor="patrocinador-miniatura">Miniatura do carrossel (opcional)</label>
                {editando?.miniatura && (
                  <img src={editando.miniatura} alt="Miniatura atual do carrossel" style={logoStyle} />
                )}
                <input id="patrocinador-miniatura" name="miniatura" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="patrocinador-miniatura-ajuda" />
                <small id="patrocinador-miniatura-ajuda">PNG, JPEG ou WebP, até 2 MB. Sem miniatura, o carrossel usa a imagem principal.</small>
                {editando?.miniatura && (
                  <label><input name="remover_miniatura" type="checkbox" value="1" /> Remover miniatura e usar imagem principal</label>
                )}
              </div>
              <fieldset className="adm-field adm-escala">
                <legend>Tamanho na faixa de apoiadores (topo da Home)</legend>
                <EscolhaEscala nome="escala" opcoes={ESCALAS_LOGO} valor={escala} onChange={setEscala} />
                <PreviaFaixa
                  logo={arquivoPrevia ?? editando?.logo ?? editando?.logoOriginal ?? null}
                  nome={editando?.nome ?? 'Nova logo'}
                  escala={escala}
                  outros={(lista ?? []).filter(p => p.id !== editando?.id && !p.oculto && p.logo)}
                />
              </fieldset>
              <fieldset className="adm-field adm-escala">
                <legend>Tamanho no rodapé da Home</legend>
                <EscolhaEscala nome="escala_rodape" opcoes={ESCALAS_RODAPE} valor={escalaRodape} onChange={setEscalaRodape} />
                <PreviaRodape logo={arquivoPrevia ?? editando?.logoOriginal ?? editando?.logo ?? null} nome={editando?.nome ?? 'Nova logo'} escala={escalaRodape} />
              </fieldset>
              <div className="adm-field">
                <label htmlFor="patrocinador-ordem">Ordem de exibição</label>
                <input id="patrocinador-ordem" name="ordem" type="number" min={0} max={9999} defaultValue={editando?.ordem ?? Math.min(9999, Math.max(-1, ...(lista ?? []).map(p => p.ordem)) + 1)} required />
              </div>
              <label><input name="oculto" type="checkbox" value="1" defaultChecked={editando?.oculto} /> Ocultar da lista pública</label>
              {erro && <p role="alert">{erro}</p>}
            </div>
            <div className="adm-drawer-actions">
              <button type="button" className="adm-btn" disabled={ocupado} onClick={() => setFormulario(null)}>Cancelar</button>
              <button type="submit" className="adm-btn adm-btn--success" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

// Prévia da faixa vermelha da Home: a logo em edição (destacada) entre as demais publicadas.
function PreviaFaixa({ logo, nome, escala, outros }: { logo: string | null; nome: string; escala: EscalaLogo; outros: Cadastro[] }) {
  const vizinhos = outros.slice(0, 4)
  const meio = Math.ceil(vizinhos.length / 2)
  return (
    <div className="adm-faixa" aria-label="Prévia da faixa de apoiadores">
      {vizinhos.slice(0, meio).map(p => <LogoFaixa key={p.id} src={p.logo ?? ''} alt={p.nome} escala={p.escala} className="adm-faixa-logo" />)}
      {logo
        ? <span className="adm-faixa-atual"><LogoFaixa key={logo} src={logo} alt={nome} escala={escala} className="adm-faixa-logo" /></span>
        : <span className="adm-faixa-vazia">Escolha uma imagem</span>}
      {vizinhos.slice(meio).map(p => <LogoFaixa key={p.id} src={p.logo ?? ''} alt={p.nome} escala={p.escala} className="adm-faixa-logo" />)}
    </div>
  )
}

// Prévia do bloco no mosaico do rodapé: 2×2 (grande) ou 2×1 (normal/pequeno), com a imagem principal.
function PreviaRodape({ logo, nome, escala }: { logo: string | null; nome: string; escala: EscalaLogo }) {
  const [proporcao, setProporcao] = useState<number | null>(null)
  const bloco = blocoRodape(escala, proporcao)
  return (
    <div className="adm-rodape">
      <div className="adm-rodape-grade">
        <div className={`adm-rodape-bloco adm-rodape-bloco--${bloco}`}>
          {logo
            ? <img key={logo} src={logo} alt={nome} onLoad={e => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; if (w && h) setProporcao(w / h) }} />
            : <span>Escolha uma imagem</span>}
        </div>
        <div className="adm-rodape-bloco adm-rodape-bloco--vizinho" aria-hidden="true" />
        <div className="adm-rodape-bloco adm-rodape-bloco--vizinho" aria-hidden="true" />
      </div>
    </div>
  )
}

function EscolhaEscala({ nome, opcoes, valor, onChange }: { nome: string; opcoes: OpcaoEscala[]; valor: EscalaLogo; onChange: (v: EscalaLogo) => void }) {
  return (
    <>
      <div className="adm-escala-opcoes">
        {opcoes.map(op => (
          <label key={op.valor} className={valor === op.valor ? 'is-ativa' : ''} title={op.dica}>
            <input type="radio" name={nome} value={op.valor} checked={valor === op.valor} onChange={() => onChange(op.valor)} />
            {op.rotulo}
          </label>
        ))}
      </div>
      <small>{opcoes.find(op => op.valor === valor)?.dica}</small>
    </>
  )
}
