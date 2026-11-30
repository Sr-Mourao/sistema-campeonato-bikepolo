import { useMemo, useState } from 'react'
import type { Jogo } from '../../admin/torneio/torneioApi'
import Avatar from '../../components/equipes/Avatar'
import TeamLogo from '../../components/equipes/TeamLogo'
import { JOGO_FECHADO, STATUS_JOGO, etapaInicial, jogoOperavel, type FonteMesa } from './campeonatoMesa'
import type { DadosCampeonato } from './useCampeonatoMesa'

/** Chave segmentada da fonte de dados da mesa (Campeonato oficial × Teste local). */
export function FonteSwitch({ fonte, onChange }: { fonte: FonteMesa; onChange: (f: FonteMesa) => void }) {
  return (
    <div className="stm-fonte" role="radiogroup" aria-label="Fonte dos times e jogos">
      <span className="stm-fonte-label">Fonte</span>
      {([['campeonato', '🏆 Campeonato', 'Times e jogos oficiais do banco'], ['teste', '🧪 Teste', 'Times e fila locais deste aparelho, para ensaio']] as const).map(([valor, rotulo, dica]) => (
        <button
          key={valor}
          type="button"
          role="radio"
          aria-checked={fonte === valor}
          className={fonte === valor ? `sel ${valor}` : ''}
          title={dica}
          onClick={() => onChange(valor)}
        >
          {rotulo}
        </button>
      ))}
    </div>
  )
}

function Atualizacao({ dados, carregando, onRecarregar }: { dados: DadosCampeonato | null; carregando: boolean; onRecarregar: () => void }) {
  const hora = dados ? new Date(dados.atualizadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : null
  return (
    <div className="stm-camp-head">
      <div>
        <b>{dados?.torneioNome ?? 'Campeonato'}</b>
        <small>{hora ? `Dados oficiais · atualizado às ${hora}` : 'Dados oficiais'}</small>
      </div>
      <button type="button" className="stm-btn mini" onClick={onRecarregar} disabled={carregando} aria-label="Atualizar dados do campeonato">
        {carregando ? 'Atualizando…' : '↻ Atualizar'}
      </button>
    </div>
  )
}

/** Jogos oficiais por rodada, com status, próximo jogo e o jogo que está na mesa. */
export function CampeonatoJogos({ dados, carregando, erro, onRecarregar, jogoNaMesaId, onCarregar, carregandoJogo }: {
  dados: DadosCampeonato | null
  carregando: boolean
  erro: string | null
  onRecarregar: () => void
  jogoNaMesaId: number | null
  onCarregar: (jogo: Jogo) => void
  carregandoJogo: boolean
}) {
  const [etapaEscolhida, setEtapaEscolhida] = useState<string | null>(null)
  const [soPendentes, setSoPendentes] = useState(false)
  const etapas = useMemo(() => dados?.etapas ?? [], [dados])
  const jogoNaMesa = dados?.jogos.find(j => j.id === jogoNaMesaId)
  const padrao = etapaInicial(etapas, jogoNaMesa?.codigo ?? dados?.destaqueCodigo)
  const chave = etapas.some(e => e.chave === etapaEscolhida) ? etapaEscolhida : padrao
  const etapa = etapas.find(e => e.chave === chave)
  const lista = (etapa?.jogos ?? []).filter(j => !soPendentes || !JOGO_FECHADO.has(j.status))

  return (
    <div className="stm-camp">
      <Atualizacao dados={dados} carregando={carregando} onRecarregar={onRecarregar} />
      {erro && <div className="stm-camp-aviso">{erro}</div>}
      {!erro && dados && etapas.length === 0 && (
        <div className="stm-camp-vazio">
          <b>Nenhum jogo gerado ainda.</b>
          <span>Gere a 1ª fase em Admin → Torneio → Ao Vivo. Os jogos aparecem aqui na hora.</span>
        </div>
      )}

      {etapas.length > 0 && (
        <>
          <div className="stm-camp-etapas" role="tablist" aria-label="Rodadas">
            {etapas.map(e => (
              <button
                key={e.chave}
                type="button"
                role="tab"
                aria-selected={e.chave === chave}
                className={e.chave === chave ? 'sel' : ''}
                title={`${e.rotulo} · ${e.pendentes ? `${e.pendentes} pendente(s)` : 'concluída'}`}
                onClick={() => setEtapaEscolhida(e.chave)}
              >
                {e.curto}
                {e.pendentes === 0 ? <i aria-hidden="true">✓</i> : e.jogos.some(j => j.status === 'em_andamento') ? <i className="vivo" aria-hidden="true">●</i> : null}
              </button>
            ))}
          </div>
          <label className="stm-camp-filtro">
            <input type="checkbox" checked={soPendentes} onChange={ev => setSoPendentes(ev.target.checked)} />
            só jogos pendentes
          </label>

          <ol className="stm-camp-jogos" aria-label={etapa?.rotulo}>
            {lista.map(j => {
              const st = STATUS_JOGO[j.status] ?? { rotulo: j.status, tom: 'neutro' as const }
              const naMesa = j.id === jogoNaMesaId
              const proximo = j.codigo === dados?.destaqueCodigo
              const fechado = JOGO_FECHADO.has(j.status)
              const operavel = jogoOperavel(j)
              const placar = j.placar_a != null && j.placar_b != null
              return (
                <li key={j.id} className={`stm-camp-jogo ${naMesa ? 'na-mesa' : ''} ${proximo ? 'proximo' : ''} ${fechado ? 'fechado' : ''}`}>
                  <span className="cod">{j.codigo}</span>
                  <span className="times">
                    <span>{j.time_a_nome ?? 'A definir'}</span>
                    <em>{placar ? `${j.placar_a} × ${j.placar_b}` : '×'}</em>
                    <span>{j.time_b_nome ?? 'A definir'}</span>
                  </span>
                  <span className="marcas">
                    <span className={`stm-pill ${st.tom}`}>{st.rotulo}</span>
                    {proximo && <span className="stm-pill prox">Próximo</span>}
                    {naMesa && <span className="stm-pill mesa">Na mesa</span>}
                  </span>
                  <button
                    type="button"
                    className={`stm-btn mini ${naMesa ? '' : 'primary'}`}
                    disabled={carregandoJogo || !operavel || naMesa || fechado}
                    title={!operavel ? 'Times ainda não definidos' : fechado ? 'Jogo já encerrado' : naMesa ? 'Este jogo já está na mesa' : 'Carregar este jogo na mesa'}
                    onClick={() => onCarregar(j)}
                  >
                    {naMesa ? 'Na mesa' : 'Carregar'}
                  </button>
                </li>
              )
            })}
            {lista.length === 0 && <li className="stm-camp-vazio"><span>Nenhum jogo pendente nesta rodada.</span></li>}
          </ol>
        </>
      )}
    </div>
  )
}

/** Times oficiais (somente leitura): editar em Admin → Times / Poloperator. */
export function CampeonatoTimes({ dados, carregando, erro, onRecarregar }: {
  dados: DadosCampeonato | null
  carregando: boolean
  erro: string | null
  onRecarregar: () => void
}) {
  return (
    <div className="stm-camp">
      <Atualizacao dados={dados} carregando={carregando} onRecarregar={onRecarregar} />
      {erro && <div className="stm-camp-aviso">{erro}</div>}
      <p className="stm-camp-nota">Somente leitura. Para corrigir times ou atletas, use Admin → Times (ou a importação do Poloperator).</p>
      <div className="stm-camp-times">
        {(dados?.times ?? []).map(t => (
          <article key={t.id} className="stm-camp-time">
            <header>
              <TeamLogo nome={t.name} logo={t.logoPath} className="stm-camp-logo" />
              <b>{t.name}</b>
              <small>{t.players.length} atleta{t.players.length === 1 ? '' : 's'}</small>
            </header>
            <ul>
              {t.players.map(p => (
                <li key={p.id}>
                  <Avatar nome={p.name} foto={p.photoPath} className="stm-camp-avatar" />
                  <span>{p.name}</span>
                </li>
              ))}
              {t.players.length === 0 && <li className="vazio">Sem atletas cadastrados</li>}
            </ul>
          </article>
        ))}
        {dados && dados.times.length === 0 && !erro && <div className="stm-camp-vazio"><span>Nenhum time na categoria Misto.</span></div>}
      </div>
    </div>
  )
}
