// Regras puras da mesa de streaming no modo "Campeonato" (dados oficiais do banco).
// Sem React e sem rede: tudo aqui é testável em campeonatoMesa.test.ts.
import type { Jogo, Torneio } from '../../admin/torneio/torneioApi'
import type { StreamingTournamentLink } from '../../services/streamingState'

/** De onde a mesa tira times e jogos. Preferência local de cada aparelho. */
export type FonteMesa = 'campeonato' | 'teste'
export const FONTE_MESA_KEY = 'polo.streaming.fonte.v1'

export function lerFonteMesa(storage: Pick<Storage, 'getItem'> | null): FonteMesa {
  try {
    return storage?.getItem(FONTE_MESA_KEY) === 'teste' ? 'teste' : 'campeonato'
  } catch {
    return 'campeonato'
  }
}

/**
 * Torneio que a mesa opera: o Misto mais recente ainda não finalizado (é o que o site
 * público mostra). Arquivados (ex.: 'demo_arquivado') e o MTNB oculto ficam de fora.
 * Sem nenhum Misto em aberto, usa o Misto mais recente.
 */
export function escolherTorneioAtivo(torneios: Pick<Torneio, 'id' | 'categoria' | 'estado'>[]): number | null {
  const mistos = torneios.filter(t => t.categoria === 'misto').sort((a, b) => b.id - a.id)
  return (mistos.find(t => t.estado !== 'FINALIZADO') ?? mistos[0])?.id ?? null
}

export const STATUS_JOGO: Record<string, { rotulo: string; tom: 'neutro' | 'aviso' | 'vivo' | 'ok' | 'off' }> = {
  agendado: { rotulo: 'Agendado', tom: 'neutro' },
  atrasado: { rotulo: 'Atrasado', tom: 'aviso' },
  chamado: { rotulo: 'Chamado', tom: 'aviso' },
  em_andamento: { rotulo: 'Ao vivo', tom: 'vivo' },
  encerrado: { rotulo: 'Encerrado', tom: 'ok' },
  wo: { rotulo: 'W.O.', tom: 'off' },
  cancelado: { rotulo: 'Cancelado', tom: 'off' },
}

export const JOGO_FECHADO = new Set(['encerrado', 'wo', 'cancelado'])

export interface EtapaJogos {
  /** Chave estável: `${fase_tipo}-${rodada}` (Double = 'double-') */
  chave: string
  /** Rótulo curto para a aba: "R1", "Double"… */
  curto: string
  /** Rótulo completo: "Rodada 1", "Double Elimination"… */
  rotulo: string
  jogos: Jogo[]
  pendentes: number
}

/**
 * Agrupa os jogos (já na ordem oficial: fase, depois `ordem`) em etapas para as abas
 * da mesa. Bye e jogo sem os dois times definidos ficam de fora — não dá para operar.
 */
export function agruparJogosPorEtapa(jogos: Jogo[]): EtapaJogos[] {
  const etapas = new Map<string, EtapaJogos>()
  for (const j of jogos) {
    if (j.is_bye) continue
    const chave = `${j.fase_tipo}-${j.fase_rodada ?? ''}`
    let etapa = etapas.get(chave)
    if (!etapa) {
      const rodada = j.fase_rodada != null
      etapa = {
        chave,
        curto: rodada ? `R${j.fase_rodada}` : j.fase_tipo === 'double' ? 'Double' : j.fase_rotulo,
        rotulo: rodada ? `Rodada ${j.fase_rodada}` : j.fase_rotulo,
        jogos: [],
        pendentes: 0,
      }
      etapas.set(chave, etapa)
    }
    etapa.jogos.push(j)
    if (!JOGO_FECHADO.has(j.status)) etapa.pendentes++
  }
  return [...etapas.values()]
}

/** Etapa para abrir por padrão: a do jogo em foco; senão a primeira com jogo pendente. */
export function etapaInicial(etapas: EtapaJogos[], focoCodigo: string | null | undefined): string | null {
  if (focoCodigo) {
    const comFoco = etapas.find(e => e.jogos.some(j => j.codigo === focoCodigo))
    if (comFoco) return comFoco.chave
  }
  return (etapas.find(e => e.pendentes > 0) ?? etapas[etapas.length - 1])?.chave ?? null
}

export function jogoOperavel(j: Pick<Jogo, 'time_a_id' | 'time_b_id' | 'is_bye'>): boolean {
  return !j.is_bye && j.time_a_id != null && j.time_b_id != null
}

export type SituacaoVinculo =
  | { tipo: 'ok'; jogo: Jogo }
  | { tipo: 'outro_torneio' }
  | { tipo: 'jogo_removido'; substituto: Jogo | null }
  | { tipo: 'times_mudaram'; jogo: Jogo }

/**
 * O vínculo da mesa guarda ids do momento em que o jogo foi carregado. Se a 1ª fase foi
 * refeita (ids novos) ou os times do jogo mudaram, a mesa estaria mostrando dados
 * errados — isso precisa aparecer para o operador antes de ir ao ar.
 */
export function situacaoDoVinculo(link: StreamingTournamentLink, torneioAtivoId: number | null, jogos: Jogo[]): SituacaoVinculo {
  if (torneioAtivoId != null && link.torneioId !== torneioAtivoId) return { tipo: 'outro_torneio' }
  const jogo = jogos.find(j => j.id === link.jogoId)
  if (!jogo) return { tipo: 'jogo_removido', substituto: jogos.find(j => j.codigo === link.jogoCodigo && jogoOperavel(j)) ?? null }
  if (jogo.time_a_id !== link.timeAId || jogo.time_b_id !== link.timeBId) return { tipo: 'times_mudaram', jogo }
  return { tipo: 'ok', jogo }
}
