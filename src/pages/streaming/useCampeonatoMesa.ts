import { useCallback, useEffect, useRef, useState } from 'react'
import { torneioApi, type Jogo } from '../../admin/torneio/torneioApi'
import { fetchEquipesLocais, type EquipeLocal } from '../../services/equipesLocais'
import { agruparJogosPorEtapa, escolherTorneioAtivo, type EtapaJogos } from './campeonatoMesa'

export interface DadosCampeonato {
  torneioId: number
  torneioNome: string
  estado: string
  jogos: Jogo[]
  etapas: EtapaJogos[]
  /** Próximo jogo oficial (mesmo resolvedor do placar e dos overlays). */
  destaqueCodigo: string | null
  times: EquipeLocal[]
  atualizadoEm: number
}

const INTERVALO_MS = 20000

/**
 * Dados oficiais do campeonato para a mesa: torneio Misto ativo, jogos (na ordem
 * oficial) e times com elenco e fotos. Atualiza sozinho a cada 20 s enquanto ativo,
 * e na hora com `recarregar()` (depois de carregar/finalizar um jogo, por exemplo).
 */
export function useCampeonatoMesa(ativo: boolean) {
  const [dados, setDados] = useState<DadosCampeonato | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const emVoo = useRef(false)

  const recarregar = useCallback(async () => {
    if (emVoo.current) return
    emVoo.current = true
    setCarregando(true)
    try {
      const lista = await torneioApi.listar()
      const id = escolherTorneioAtivo(lista?.torneios ?? [])
      if (id == null) {
        setDados(null)
        setErro(lista ? 'Nenhum torneio Misto cadastrado. Crie em Admin → Torneio.' : 'Faça login no admin para ver os dados do campeonato.')
        return
      }
      const [detalhe, jogosRes, equipes] = await Promise.all([
        torneioApi.detalhe(id),
        torneioApi.jogos(id),
        fetchEquipesLocais('brasileiro').catch(() => null),
      ])
      const jogos = jogosRes?.jogos ?? []
      const torneio = lista?.torneios.find(t => t.id === id)
      setDados({
        torneioId: id,
        torneioNome: torneio?.nome ?? 'Campeonato',
        estado: detalhe?.estado ?? torneio?.estado ?? '',
        jogos,
        etapas: agruparJogosPorEtapa(jogos),
        destaqueCodigo: detalhe?.jogo_destaque_codigo ?? null,
        times: equipes?.teams ?? [],
        atualizadoEm: Date.now(),
      })
      setErro(null)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar o campeonato.')
    } finally {
      emVoo.current = false
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    if (!ativo) return
    // Primeira carga fora do corpo do efeito (evita renderização em cascata).
    const primeira = window.setTimeout(() => void recarregar(), 0)
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void recarregar() }, INTERVALO_MS)
    return () => { window.clearTimeout(primeira); window.clearInterval(id) }
  }, [ativo, recarregar])

  return { dados, carregando, erro, recarregar }
}
