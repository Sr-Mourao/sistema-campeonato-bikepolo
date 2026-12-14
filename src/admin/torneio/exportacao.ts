import type { EventoExportado, ExportacaoPartidas } from './torneioApi'

/** "Gol", "Gol contra", "Pausa técnica"… para a tabela de conferência. */
export function rotuloEvento(ev: Pick<EventoExportado, 'tipo' | 'detalhe'>): string {
  if (ev.tipo === 'gol') return ev.detalhe === 'gol_contra' ? 'Gol contra' : 'Gol'
  if (ev.tipo === 'falta') return 'Falta'
  return ev.tipo === 'pausa_mecanica' ? 'Pausa mecânica' : 'Pausa técnica'
}

/** Tempo de jogo corrido (mm:ss); sem registro da Mesa, só o minuto da súmula ("5º min"). */
export function tempoDoEvento(ev: Pick<EventoExportado, 'tempo_jogo_s' | 'minuto'>): string {
  if (ev.tempo_jogo_s !== null) {
    const mm = String(Math.floor(ev.tempo_jogo_s / 60)).padStart(2, '0')
    return `${mm}:${String(ev.tempo_jogo_s % 60).padStart(2, '0')}`
  }
  return ev.minuto !== null ? `${ev.minuto}º min` : '—'
}

/** Ex.: "partidas-2-pior-misto-2026-12-14.json" (data de quando os dados foram gerados) */
export function nomeArquivoJson(dados: Pick<ExportacaoPartidas, 'torneio' | 'gerado_em'>): string {
  const slug = dados.torneio.nome.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `partidas-${slug || 'torneio'}-${dados.gerado_em.slice(0, 10)}.json`
}
