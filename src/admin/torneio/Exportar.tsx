import { useEffect, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { fmtDate, fmtHora } from '../adminApi'
import { torneioApi, type ExportacaoPartidas, type PartidaExportada } from './torneioApi'
import { nomeArquivoJson, rotuloEvento, tempoDoEvento } from './exportacao'

const STATUS_LABEL: Record<PartidaExportada['status'], string> = {
  agendado: 'Agendada', atrasado: 'Atrasada', chamado: 'Chamada', em_andamento: 'Em andamento',
  encerrado: 'Encerrada', wo: 'W.O.', cancelado: 'Cancelada',
}

function baixarJson(dados: ExportacaoPartidas) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivoJson(dados)
  a.click()
  // O navegador ainda está lendo o blob quando click() volta
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export default function Exportar({ torneioId }: { torneioId: number }) {
  const [dados, setDados] = useState<ExportacaoPartidas | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [tentativa, setTentativa] = useState(0)
  const [fase, setFase] = useState('')

  useEffect(() => {
    let ativo = true
    torneioApi.exportarPartidas(torneioId).then(r => {
      if (!ativo) return
      if (r) setDados(r)
      setCarregando(false)
    })
    return () => { ativo = false }
  }, [torneioId, tentativa])

  const recarregar = () => { setCarregando(true); setTentativa(n => n + 1) }

  if (!dados) {
    return (
      <div className="adm-card">
        {carregando ? 'Carregando partidas…' : (
          <>
            <p style={{ marginBottom: 12 }}>Não foi possível carregar as partidas.</p>
            <button className="adm-btn" onClick={recarregar}>Tentar de novo</button>
          </>
        )}
      </div>
    )
  }

  const fases = [...new Set(dados.partidas.map(p => p.fase.rotulo))]
  const partidas = fase ? dados.partidas.filter(p => p.fase.rotulo === fase) : dados.partidas
  const t = dados.totais
  const comAviso = dados.partidas.filter(p => p.avisos.length > 0).map(p => p.codigo)

  return (
    <div>
      <div className="trn-toolbar">
        <select className="adm-select" aria-label="Filtrar por fase" value={fase} onChange={e => setFase(e.target.value)}>
          <option value="">Todas as fases</option>
          {fases.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
        <button className="adm-btn" disabled={carregando} onClick={recarregar}>
          <RefreshCw size={14} /> {carregando ? 'Atualizando…' : 'Atualizar'}
        </button>
        <span className="trn-toolbar-spacer" />
        <button className="adm-btn-primary trn-exp-baixar" disabled={carregando} onClick={() => baixarJson(dados)}>
          <Download size={15} /> Baixar JSON
        </button>
      </div>

      <p className="trn-exp-resumo">
        <strong>{t.encerradas}</strong> de {t.partidas} partidas encerradas · <strong>{t.gols}</strong> gols · <strong>{t.faltas}</strong> faltas
        · <strong>{t.pausas_tecnicas}</strong> pausas técnicas · <strong>{t.pausas_mecanicas}</strong> pausas mecânicas
      </p>
      <p className="trn-exp-nota">O JSON leva todas as partidas, mesmo com uma fase filtrada. Dados de {fmtDate(dados.gerado_em)}.</p>
      {comAviso.length > 0 && <p className="trn-exp-aviso">Confira as partidas com diferença: {comAviso.join(', ')}.</p>}

      {partidas.length === 0 ? <div className="adm-card">Nenhuma partida gerada ainda.</div> : (
        <div className="adm-table-wrap">
          <table className="adm-table trn-exp-tabela">
            <thead>
              <tr><th>Tempo de jogo</th><th>Evento</th><th>Time</th><th>Atleta</th><th>Hora</th></tr>
            </thead>
            {partidas.map(p => <Partida key={p.id} p={p} />)}
          </table>
        </div>
      )}
    </div>
  )
}

function Partida({ p }: { p: PartidaExportada }) {
  const temPlacar = p.placar.a !== null && p.placar.b !== null
  const jogada = p.status === 'encerrado' || p.status === 'em_andamento'
  return (
    <tbody>
      <tr className="trn-exp-partida">
        <th colSpan={5} scope="rowgroup">
          <div className="trn-exp-cab">
            <span className="trn-exp-codigo">{p.codigo}</span>
            <span className="trn-exp-confronto">
              {p.time_a?.nome ?? 'A definir'} <b>{temPlacar ? `${p.placar.a} × ${p.placar.b}` : '×'}</b> {p.time_b?.nome ?? 'A definir'}
            </span>
            <span className="trn-exp-meta">
              {p.fase.rotulo} · {STATUS_LABEL[p.status] ?? p.status}
              {p.prorrogacao && ' · prorrogação'}
              {p.wo && p.status !== 'wo' && ' · W.O.'}
              {p.inicio_em && ` · ${fmtDate(p.inicio_em)}`}
              {p.fim_em && ` até ${fmtHora(p.fim_em)}`}
            </span>
          </div>
          {p.avisos.map(a => <div key={a} className="trn-exp-aviso">{a}</div>)}
          {p.observacoes && <div className="trn-exp-meta">Obs.: {p.observacoes}</div>}
        </th>
      </tr>
      {p.eventos.map(ev => (
        <tr key={ev.id}>
          <td className="trn-exp-num">{tempoDoEvento(ev)}</td>
          <td><span className={`trn-exp-tipo trn-exp-tipo--${ev.tipo}`}>{rotuloEvento(ev)}</span></td>
          <td>{ev.time.nome ?? '—'}</td>
          <td>{ev.atleta?.nome ?? (ev.tipo === 'gol' || ev.tipo === 'falta' ? <span className="trn-exp-vazio">sem atleta</span> : '—')}</td>
          {/* Sem a Mesa, a hora é a do registro na súmula, não a do lance */}
          <td className="trn-exp-num">{ev.fonte === 'sumula' ? '—' : fmtHora(ev.ocorrido_em)}</td>
        </tr>
      ))}
      {jogada && p.eventos.length === 0 && <tr><td colSpan={5} className="trn-exp-vazio">Nenhum evento registrado.</td></tr>}
      {jogada && !p.tem_registro_da_mesa && (
        <tr><td colSpan={5} className="trn-exp-vazio">Sem registro da Mesa: não dá para saber se houve pausas.</td></tr>
      )}
    </tbody>
  )
}
