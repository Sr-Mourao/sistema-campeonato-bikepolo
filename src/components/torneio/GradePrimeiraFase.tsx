import { useEffect, useState } from 'react'
import { torneioPublico } from '../../services/torneioPublico'
import './GradePrimeiraFase.css'

const JOGOS_GRUPOS = 12
const FEITO = new Set(['encerrado', 'wo', 'cancelado'])

/** Campos mínimos de um jogo para a grade (servem ao público e ao admin). */
export interface JogoGrade {
  codigo: string; ordem: number; status: string; is_bye: number; fase_rodada: number | null
  time_a_id: number | null; time_b_id: number | null; time_a_nome: string | null; time_b_nome: string | null
  placar_a: number | null; placar_b: number | null
}

interface Linha { id: number; nome: string; grupo: 'A' | 'B' | null }

/** Times dos 12 primeiros jogos formam 2 grupos de 4 fechados? (grade "grupos primeiro") */
function detectarGrupos(jogos: JogoGrade[]): Map<number, 'A' | 'B'> | null {
  const pai = new Map<number, number>()
  const raiz = (x: number): number => { const p = pai.get(x) ?? x; return p === x ? x : raiz(p) }
  for (const j of jogos.slice(0, JOGOS_GRUPOS)) {
    const a = j.time_a_id!, b = j.time_b_id!
    if (!pai.has(a)) pai.set(a, a)
    if (!pai.has(b)) pai.set(b, b)
    pai.set(raiz(a), raiz(b))
  }
  const comps = new Map<number, number[]>()
  for (const t of pai.keys()) comps.set(raiz(t), [...(comps.get(raiz(t)) ?? []), t])
  const lista = [...comps.values()]
  if (lista.length !== 2 || lista.some(c => c.length !== 4)) return null
  const primeiro = (c: number[]) => Math.min(...c.map(t => jogos.findIndex(j => j.time_a_id === t || j.time_b_id === t)))
  lista.sort((x, y) => primeiro(x) - primeiro(y))
  return new Map(lista.flatMap((c, i) => c.map(t => [t, i === 0 ? 'A' : 'B'] as const)))
}

/**
 * Grade da 1ª fase de 8 times: uma linha por time, uma coluna por jogo na ordem oficial.
 * Marcas verticais: "agora" (depois do último jogo resolvido) e, só no admin, "limite
 * justo" (fim da rodada do próximo jogo — até ali todos ficam com o mesmo nº de jogos).
 */
export default function GradePrimeiraFase({ categoria }: { categoria: string }) {
  const [jogos, setJogos] = useState<JogoGrade[] | null>(null)
  useEffect(() => {
    const carregar = () => torneioPublico.jogos(categoria, { fase_tipo: 'round_robin' }).then(d => setJogos(d.jogos)).catch(() => setJogos([]))
    carregar()
    const id = setInterval(carregar, 10000)
    return () => clearInterval(id)
  }, [categoria])
  return <GradeJogos jogos={jogos} comGrupos={false} />
}

/**
 * Apresentação da grade. `comGrupos` (só no admin) pinta os grupos virtuais A/B dos
 * 12 primeiros jogos; o público vê só a sequência, sem saber da divisão interna.
 */
export function GradeJogos({ jogos, comGrupos, admin = false }: { jogos: JogoGrade[] | null; comGrupos: boolean; admin?: boolean }) {
  const lista = (jogos ?? [])
    .filter(j => !j.is_bye && j.time_a_id !== null && j.time_b_id !== null)
    .sort((a, b) => (a.fase_rodada ?? 0) - (b.fase_rodada ?? 0) || a.ordem - b.ordem)
  if (lista.length !== 28) return null

  const grupos = comGrupos ? detectarGrupos(lista) : null
  const nomes = new Map<number, string>()
  for (const j of lista) { nomes.set(j.time_a_id!, j.time_a_nome ?? '?'); nomes.set(j.time_b_id!, j.time_b_nome ?? '?') }
  const linhas: Linha[] = [...nomes.entries()]
    .map(([id, nome]) => ({ id, nome, grupo: grupos?.get(id) ?? null }))
    .sort((a, b) => (a.grupo ?? '').localeCompare(b.grupo ?? '') || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
  const rodadas = [...new Set(lista.map(j => j.fase_rodada ?? 0))]
  const porRodada = (r: number) => lista.filter(j => j.fase_rodada === r).length

  // "Agora": antes do jogo ao vivo; sem jogo ao vivo, logo depois do último resolvido
  // (encerrado/W.O./cancelado) — mesmo que algum anterior tenha ficado para trás.
  const aoVivo = lista.findIndex(j => j.status === 'em_andamento')
  let agora = 0
  if (aoVivo >= 0) agora = aoVivo
  else lista.forEach((j, i) => { if (FEITO.has(j.status)) agora = i + 1 })
  // Fim da rodada em andamento: próximo ponto em que todos os times têm o mesmo nº de jogos.
  // Fim da rodada do próximo jogo (ou do jogo ao vivo): até ali todos ficam com o mesmo nº de jogos.
  let limite = 0
  for (const r of rodadas) { limite += porRodada(r); if (limite > agora) break }
  const terminou = agora === lista.length
  const jogosNoLimite = rodadas.findIndex((_, i) => rodadas.slice(0, i + 1).reduce((s, r) => s + porRodada(r), 0) === limite) + 1

  const marca = (i: number) => {
    const c: string[] = []
    if (!terminou && i === agora - 1) c.push('gpf-l-agora')
    if (admin && !terminou && i === limite - 1) c.push('gpf-l-limite')
    return c.join(' ')
  }

  function celula(t: Linha, j: JogoGrade, i: number) {
    const ehA = j.time_a_id === t.id
    if (!ehA && j.time_b_id !== t.id) return <td key={j.codigo} className={`gpf-c ${marca(i)}`} />
    const tipo = grupos ? (i < JOGOS_GRUPOS ? `gpf-g${t.grupo}` : 'gpf-x') : 'gpf-x'
    const adv = ehA ? j.time_b_nome : j.time_a_nome
    const pro = ehA ? j.placar_a : j.placar_b, contra = ehA ? j.placar_b : j.placar_a
    const estado = j.status === 'cancelado' ? 'gpf-cancelado' : j.status === 'em_andamento' ? 'gpf-aovivo' : FEITO.has(j.status) ? 'gpf-feito' : 'gpf-futuro'
    const info = j.status === 'cancelado' ? ' · cancelado' : FEITO.has(j.status) && pro !== null ? ` · ${pro}–${contra}` : j.status === 'em_andamento' ? ' · ao vivo' : ''
    return <td key={j.codigo} className={`gpf-c gpf-on ${tipo} ${estado} ${marca(i)}`} title={`Jogo ${i + 1} · ${t.nome} × ${adv}${info}`} />
  }

  return (
    <section className={`gpf${admin ? ' gpf--admin' : ''}`}>
      {admin ? <h3 className="gpf-titulo-admin">Grade da 1ª fase</h3> : <h3 className="trp-section-title">Grade de jogos</h3>}
      <div className="gpf-legenda">
        {grupos && <><span><i className="gpf-chip gpf-gA" />Grupo A</span><span><i className="gpf-chip gpf-gB" />Grupo B</span></>}
        <span><i className="gpf-chip gpf-x" />{grupos ? 'Entre grupos' : 'Jogo disputado'}</span>
        <span><i className="gpf-chip gpf-x gpf-futuro" />A jogar</span>
        {!terminou && <span><i className="gpf-traco gpf-traco--agora" />Agora</span>}
        {admin && !terminou && <span><i className="gpf-traco gpf-traco--limite" />Limite justo · todos com {jogosNoLimite} jogos</span>}
      </div>
      <div className="gpf-scroll">
        <table className="gpf-tabela">
          <thead>
            {grupos && (
              <tr>
                <th className="gpf-time" />
                <th colSpan={JOGOS_GRUPOS} className="gpf-fase">Dentro dos grupos</th>
                <th colSpan={lista.length - JOGOS_GRUPOS} className="gpf-fase">Entre grupos</th>
              </tr>
            )}
            <tr>
              <th className="gpf-time" />
              {rodadas.map(r => <th key={r} colSpan={porRodada(r)} className="gpf-rodada">R{r}</th>)}
            </tr>
            <tr>
              <th className="gpf-time" />
              {lista.map((j, i) => <th key={j.codigo} className={`gpf-num ${marca(i)}`}>{i + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            {linhas.map(t => (
              <tr key={t.id}>
                <th className="gpf-time" scope="row">{t.grupo && <span className={`gpf-tag gpf-g${t.grupo}`}>{t.grupo}</span>}{t.nome}</th>
                {lista.map((j, i) => celula(t, j, i))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="gpf-lista">
        {lista.map((j, i) => {
          const placar = (j.status === 'encerrado' || j.status === 'wo') && j.placar_a !== null ? `${j.placar_a}–${j.placar_b}` : null
          return (
            <li key={j.codigo} className={`gpf-item gpf-item--${j.status}${i === agora && !terminou ? ' gpf-item--proximo' : ''}`}>
              <span className="gpf-item-n">{i + 1}</span>
              <span>{j.time_a_nome} × {j.time_b_nome}</span>
              <span className="gpf-item-st">{placar ?? (j.status === 'cancelado' ? 'cancelado' : j.status === 'em_andamento' ? 'ao vivo' : i === agora && !terminou ? 'próximo' : '')}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
