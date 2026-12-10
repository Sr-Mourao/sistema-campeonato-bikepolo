import { useEffect, useState } from 'react'
import { torneioApi, type TorneioDetalhe, type Jogo } from './torneioApi'
import { GradeJogos } from '../../components/torneio/GradePrimeiraFase'

/** Grade da 1ª fase no admin, com os grupos virtuais A/B (informação interna). */
export default function GradeAdmin({ torneio }: { torneio: TorneioDetalhe }) {
  const [jogos, setJogos] = useState<Jogo[] | null>(null)
  const temRR = torneio.fases.some(f => f.tipo === 'round_robin')
  useEffect(() => {
    if (!temRR) return
    const carregar = () => torneioApi.jogos(torneio.id, { fase_tipo: 'round_robin' }).then(r => { if (r) setJogos(r.jogos) })
    carregar()
    const id = setInterval(carregar, 10000)
    return () => clearInterval(id)
  }, [torneio.id, torneio.fases, temRR])
  if (!temRR) return null
  return (
    <div className="adm-card" style={{ marginTop: 16 }}>
      <GradeJogos jogos={jogos} comGrupos admin />
    </div>
  )
}
