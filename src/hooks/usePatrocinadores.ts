import { useState, useEffect } from 'react'
import type { EscalaLogo } from '../components/patrocinadorTamanho'

export interface Patrocinador {
  nome: string
  slug: string
  logo?: string | null
  logoOriginal?: string | null
  url: string
  escala?: EscalaLogo
  escalaRodape?: EscalaLogo
}

export function usePatrocinadores(): Patrocinador[] {
  const [lista, setLista] = useState<Patrocinador[]>([])
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/patrocinadores.php', { signal: controller.signal })
      .then(r => {
        if (!r.ok) throw new Error('Falha ao carregar patrocinadores')
        return r.json() as Promise<Patrocinador[]>
      })
      .then(setLista)
      .catch(() => {})
    return () => controller.abort()
  }, [])
  return lista
}
