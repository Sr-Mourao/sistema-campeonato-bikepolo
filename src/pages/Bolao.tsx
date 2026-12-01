import { useEffect, useState, type FormEvent } from 'react'
import SiteNavbar from '../components/SiteNavbar'
import { useTournamentCategory } from '../contexts/TournamentContext'
import { TOURNAMENT_LIVE_POLL_MS } from '../hooks/useTournamentLive'
import './Torneio.css'
import './Bolao.css'

type Resultado = 'a' | 'b' | 'empate'
type Jogo = { id: number; time_a: string; time_b: string }
type Confronto = Jogo & { time_a_id: number; time_b_id: number; fase: string; permite_empate: boolean }
type Placar = { placar_a: number | null; placar_b: number | null }
type Palpite = Placar & { jogo_id: number; resultado: Resultado }
type AoVivo = Jogo & Placar & { resultado: string[]; exato: string[] }
type Perfil = { equipes: string[]; gols: number; partidas: (Jogo & Placar & { gols: number })[] }
type BolaoDados = { ativo: false } | {
  ativo: true
  torneio: { id: number; nome: string; categoria: string; finalizado: boolean }
  proximos: Confronto[]
  ao_vivo: AoVivo[]
  ranking: { apelido: string; pontos: number; exatos: number; posicao: number }[]
  eu: { apelido: string | null; atleta: Perfil | null; palpites: Palpite[]; sessao_bolao: boolean } | null
}

function lerSessao() {
  try {
    const sessao = JSON.parse(localStorage.getItem('ins_session') ?? 'null')
    return typeof sessao?.token === 'string' ? sessao.token : ''
  } catch {
    return ''
  }
}

async function consultar<T>(categoria: string, body?: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = {}
  const token = lerSessao()
  if (token) headers['X-Session-Token'] = token
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch(`/api/bolao.php?categoria=${encodeURIComponent(categoria)}`, {
    headers, method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined, signal,
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'O bolão está indisponível agora.')
  return data
}

function mensagem(error: unknown) {
  return error instanceof Error && !(error instanceof SyntaxError) ? error.message : 'O bolão está indisponível agora.'
}

const ABAS = [
  { id: 'proximos', label: 'Próximos jogos' },
  { id: 'ao_vivo', label: 'Ao vivo' },
  { id: 'ranking', label: 'Ranking' },
] as const

export default function Bolao() {
  const categoria = useTournamentCategory()
  const [dados, setDados] = useState<BolaoDados | null>(null)
  const [erro, setErro] = useState('')
  const [atualizacao, setAtualizacao] = useState(0)
  const [aba, setAba] = useState<typeof ABAS[number]['id']>('proximos')
  const atualizar = () => setAtualizacao(n => n + 1)

  useEffect(() => {
    const controller = new AbortController()
    let timeout: number | undefined
    async function carregar() {
      try {
        const dados = await consultar<BolaoDados>(categoria, undefined, controller.signal)
        if (controller.signal.aborted) return
        setDados(dados)
        setErro('')
      } catch (error) {
        if (!controller.signal.aborted) setErro(mensagem(error))
      } finally {
        if (!controller.signal.aborted) timeout = window.setTimeout(carregar, TOURNAMENT_LIVE_POLL_MS)
      }
    }
    void carregar()
    return () => {
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [categoria, atualizacao])

  const abaAtual = dados?.ativo && dados.torneio.finalizado ? 'ranking' : aba

  return (
    <div className="trp-page">
      <SiteNavbar currentPath="/torneio" scrollThreshold={40} />
      <main className="trp-main bolao">
        <header className="trp-header">
          <a className="bolao-voltar" href="/torneio">← Torneio</a>
          {dados?.ativo && <p className="trp-header-eyebrow">{dados.torneio.nome}</p>}
          <h1 className="trp-header-title">Bolão ao vivo</h1>
          <p className="trp-header-sub">Gratuito · 1 ponto pelo resultado · 3 pelo placar exato</p>
        </header>
        {erro && <p className="trp-erro" role="status">{erro}</p>}
        {!dados && !erro && <p role="status">Carregando bolão…</p>}
        {dados && !dados.ativo && <p className="bolao-card">O bolão está fechado para este torneio.</p>}
        {dados?.ativo && (
          <>
            <AcessoBolao categoria={categoria} eu={dados.eu} atualizar={atualizar} />
            {dados.eu?.atleta && <MeuCampeonato atleta={dados.eu.atleta} categoria={dados.torneio.categoria} />}
            <nav className="trp-tabs" aria-label="Seções do bolão">
              {ABAS.filter(item => !dados.torneio.finalizado || item.id === 'ranking').map(item => (
                <button type="button" key={item.id} aria-pressed={abaAtual === item.id}
                  className={`trp-tab${abaAtual === item.id ? ' trp-tab--active' : ''}`} onClick={() => setAba(item.id)}>
                  {item.label}
                </button>
              ))}
            </nav>
            {abaAtual === 'proximos' && <section aria-labelledby="bolao-proximos">
              <h2 id="bolao-proximos">Próximos jogos</h2>
              {dados.proximos.length === 0 && <p className="bolao-card">Nenhum jogo aberto para palpites agora.</p>}
              <div className="bolao-grid">
                {dados.proximos.map(jogo => {
                  const palpite = dados.eu?.palpites.find(item => item.jogo_id === jogo.id)
                  return <PalpiteCard key={`${jogo.id}:${jogo.time_a_id}:${jogo.time_b_id}:${dados.eu?.apelido ?? ''}:${JSON.stringify(palpite)}`}
                    jogo={jogo} palpite={palpite} podePalpitar={Boolean(dados.eu?.apelido)} categoria={categoria} atualizar={atualizar} />
                })}
              </div>
            </section>}
            {abaAtual === 'ao_vivo' && <section aria-labelledby="bolao-vivo">
              <h2 id="bolao-vivo">Ao vivo</h2>
              <p>Os acertos são provisórios. Os pontos entram quando o jogo é encerrado.</p>
              {dados.ao_vivo.length === 0 && <p className="bolao-card">Nenhuma partida em andamento.</p>}
              <div className="bolao-grid">
                {dados.ao_vivo.map(jogo => <article className="bolao-card" key={jogo.id}>
                  <h3>{jogo.time_a} <span className="bolao-placar">{jogo.placar_a} × {jogo.placar_b}</span> {jogo.time_b}</h3>
                  <dl className="bolao-acertos">
                    <dt>Placar exato</dt><dd>{jogo.exato.join(', ') || 'Nenhum acerto'}</dd>
                    <dt>Resultado</dt><dd>{jogo.resultado.join(', ') || 'Nenhum acerto'}</dd>
                  </dl>
                </article>)}
              </div>
            </section>}
            {abaAtual === 'ranking' && <section aria-labelledby="bolao-ranking">
              <h2 id="bolao-ranking">{dados.torneio.finalizado ? 'Classificação final' : 'Ranking'}</h2>
              {dados.ranking.length === 0 ? <p className="bolao-card">Ainda não há participantes no ranking.</p> :
                <div className="trp-table-wrap">
                  <table className="trp-table">
                    <thead><tr><th scope="col">Posição</th><th scope="col">Participante</th><th scope="col">Pontos</th><th scope="col">Exatos</th></tr></thead>
                    <tbody>{dados.ranking.map(item => <tr key={item.apelido} className={item.apelido === dados.eu?.apelido ? 'bolao-minha-linha' : ''}>
                      <td>{item.posicao}º</td><td>{item.apelido}{item.apelido === dados.eu?.apelido && ' (você)'}</td><td>{item.pontos}</td><td>{item.exatos}</td>
                    </tr>)}</tbody>
                  </table>
                </div>}
            </section>}
          </>
        )}
      </main>
    </div>
  )
}

function AcessoBolao({ categoria, eu, atualizar }: {
  categoria: string; eu: Extract<BolaoDados, { ativo: true }>['eu']; atualizar: () => void
}) {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'))
  const [email, setEmail] = useState('')
  const [apelido, setApelido] = useState('')
  const [estado, setEstado] = useState({ enviando: false, erro: '', aviso: '' })

  useEffect(() => {
    if (token && window.location.hash.startsWith('#token=')) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
  }, [token])

  async function enviar(evento: FormEvent<HTMLFormElement>, body: Record<string, unknown>) {
    evento.preventDefault()
    setEstado({ enviando: true, erro: '', aviso: '' })
    try {
      await consultar(categoria, body)
      if (body.acao === 'solicitar') {
        setEstado({ enviando: false, erro: '', aviso: 'Confira seu e-mail para acessar o bolão.' })
        return
      }
      if (body.acao === 'consumir') setToken(null)
      atualizar()
      setEstado({ enviando: false, erro: '', aviso: '' })
    } catch (error) {
      setEstado({ enviando: false, erro: mensagem(error), aviso: '' })
    }
  }

  return (
    <section className="bolao-card bolao-acesso" aria-label="Meu acesso">
      {token ? <form onSubmit={e => enviar(e, { acao: 'consumir', token })}>
        <button className="bolao-acao" disabled={estado.enviando}>Confirmar acesso ao bolão</button>
        <button className="trp-tab" type="button" onClick={() => { setToken(null); setEstado({ enviando: false, erro: '', aviso: '' }) }}>Voltar</button>
      </form> : !eu ? <form onSubmit={e => enviar(e, { acao: 'solicitar', email })}>
        <label>E-mail para entrar<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
        <button className="bolao-acao" disabled={estado.enviando}>{estado.enviando ? 'Enviando…' : 'Enviar link de acesso'}</button>
      </form> : eu.apelido ? <p>Você está jogando como <strong>{eu.apelido}</strong>.</p> : <form onSubmit={e => enviar(e, { acao: 'apelido', apelido })}>
        <label>Apelido público<input required minLength={2} maxLength={30} value={apelido} onChange={e => setApelido(e.target.value)} /></label>
        <button className="bolao-acao" disabled={estado.enviando}>Salvar apelido</button>
      </form>}
      {eu?.sessao_bolao && !token && <form onSubmit={e => enviar(e, { acao: 'sair' })}>
        <button className="trp-tab" disabled={estado.enviando}>Sair</button>
      </form>}
      {estado.erro && <p role="alert">{estado.erro}</p>}
      {estado.aviso && <p role="status">{estado.aviso}</p>}
    </section>
  )
}

function PalpiteCard({ jogo, palpite, podePalpitar, categoria, atualizar }: {
  jogo: Confronto; palpite?: Palpite; podePalpitar: boolean; categoria: string; atualizar: () => void
}) {
  const [resultado, setResultado] = useState<Resultado | ''>(palpite?.resultado ?? '')
  const [a, setA] = useState(palpite?.placar_a?.toString() ?? '')
  const [b, setB] = useState(palpite?.placar_b?.toString() ?? '')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const temPlacar = a !== '' || b !== ''

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEnviando(true)
    setErro('')
    try {
      await consultar(categoria, {
        acao: 'palpite', jogo_id: jogo.id, time_a_id: jogo.time_a_id, time_b_id: jogo.time_b_id, resultado,
        placar_a: a === '' ? null : Number(a), placar_b: b === '' ? null : Number(b),
      })
      atualizar()
    } catch (error) {
      setErro(mensagem(error))
    } finally {
      setEnviando(false)
    }
  }

  return <article className="bolao-card">
    <p className="bolao-fase">{jogo.fase}</p>
    <h3>{jogo.time_a} × {jogo.time_b}</h3>
    {podePalpitar && <form onSubmit={salvar}>
      <label htmlFor={`bolao-resultado-${jogo.id}`}>Resultado</label>
      <select id={`bolao-resultado-${jogo.id}`} value={temPlacar ? '' : resultado} required={!temPlacar} disabled={temPlacar}
        onChange={e => setResultado(e.target.value as Resultado | '')}>
        <option value="">{temPlacar ? 'Definido pelo placar' : 'Escolha o resultado'}</option>
        <option value="a">{jogo.time_a}</option><option value="b">{jogo.time_b}</option>
        {jogo.permite_empate && <option value="empate">Empate</option>}
      </select>
      <fieldset className="bolao-placar-form">
        <legend>Placar exato (opcional)</legend>
        <label>{jogo.time_a}<input type="number" inputMode="numeric" min="0" step="1" required={temPlacar} value={a} onChange={e => setA(e.target.value)} /></label>
        <label>{jogo.time_b}<input type="number" inputMode="numeric" min="0" step="1" required={temPlacar} value={b} onChange={e => setB(e.target.value)} /></label>
      </fieldset>
      <button className="bolao-acao" disabled={enviando}>{enviando ? 'Salvando…' : palpite ? 'Atualizar palpite' : 'Salvar palpite'}</button>
      {erro ? <p role="alert">{erro}</p> : palpite && <p className="bolao-fase" role="status">Palpite salvo</p>}
    </form>}
  </article>
}

function MeuCampeonato({ atleta, categoria }: { atleta: Perfil; categoria: string }) {
  return <section className="bolao-card bolao-perfil" aria-labelledby="bolao-perfil">
    <h2 id="bolao-perfil">Meu campeonato</h2>
    <p>{atleta.equipes.join(', ')} · {categoria === 'misto' ? 'Misto' : categoria}</p>
    <p><strong>{atleta.gols}</strong> {atleta.gols === 1 ? 'gol' : 'gols'}</p>
    <h3>Partidas da equipe</h3>
    {atleta.partidas.length === 0 ? <p>Nenhuma partida encerrada.</p> : <ul className="bolao-partidas">
      {atleta.partidas.map(jogo => <li key={jogo.id}>
        <span>{jogo.time_a} <strong>{jogo.placar_a} × {jogo.placar_b}</strong> {jogo.time_b}</span>
        <span>{jogo.gols} {jogo.gols === 1 ? 'gol seu' : 'gols seus'}</span>
      </li>)}
    </ul>}
  </section>
}
