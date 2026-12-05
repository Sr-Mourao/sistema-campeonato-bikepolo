import { useEffect, useState } from 'react'

/**
 * Animação de saída: quando `valor` some (vira null), devolve o último valor por mais
 * `ms` milissegundos com `saindo = true`, para o CSS tocar a animação de saída antes de
 * o elemento sumir de vez. `valor` deve ser estável entre renders (useMemo).
 */
export function useSaida<T>(valor: T | null | undefined, ms: number): { valor: T | null; saindo: boolean } {
  const ativo = valor ?? null
  const [anterior, setAnterior] = useState<T | null>(ativo)
  const [preso, setPreso] = useState<{ v: T } | null>(null)

  // Ajuste durante o render (padrão do React para "estado derivado do anterior")
  if (ativo !== anterior) {
    setAnterior(ativo)
    setPreso(ativo === null && anterior !== null ? { v: anterior } : null)
  }

  useEffect(() => {
    if (!preso) return
    const t = setTimeout(() => setPreso(null), ms)
    return () => clearTimeout(t)
  }, [preso, ms])

  return ativo !== null ? { valor: ativo, saindo: false } : { valor: preso?.v ?? null, saindo: preso !== null }
}
