export type TamanhoConfronto = 'g' | 'm' | 'p' | 'pp'

/**
 * Tamanho da fonte do "Time A × Time B" na tela de início, pelo comprimento dos nomes:
 * cabe em uma linha até 'p'; em 'pp' o texto quebra em linhas (nunca corta com "...").
 */
export function tamanhoDoConfronto(a: string, b: string): TamanhoConfronto {
  const total = a.trim().length + b.trim().length + 3
  const maior = Math.max(a.trim().length, b.trim().length)
  if (total <= 22) return 'g'
  if (total <= 30) return 'm'
  if (total <= 38 && maior <= 24) return 'p'
  return 'pp'
}
