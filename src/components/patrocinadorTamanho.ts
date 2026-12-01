// Tamanho das logos na faixa "Apoiadores" da Home.
//
// Altura igual para todas deixa logo quadrada minúscula ao lado de logo horizontal (que
// se espalha na largura). No modo "auto", cada logo recebe um fator pelo formato, buscando
// área visual parecida: altura ∝ 1/√(largura/altura), tomando uma logo 2,5:1 (o formato horizontal típico) como referência.
// O admin pode fixar o tamanho de uma logo específica (Admin → Patrocinadores).

export type EscalaLogo = 'auto' | 'pequena' | 'normal' | 'grande'

export interface OpcaoEscala { valor: EscalaLogo; rotulo: string; dica: string }

// Faixa "Apoiadores" (topo da Home).
export const ESCALAS_LOGO: OpcaoEscala[] = [
  { valor: 'auto', rotulo: 'Automático', dica: 'Ajusta pelo formato: quadradas crescem, muito largas encolhem.' },
  { valor: 'pequena', rotulo: 'Pequeno', dica: 'Logo menor que as demais.' },
  { valor: 'normal', rotulo: 'Normal', dica: 'Altura padrão da faixa, sem ajuste pelo formato.' },
  { valor: 'grande', rotulo: 'Grande', dica: 'Logo maior, para traço fino ou muito respiro.' },
]

// Mosaico do rodapé da Home.
export const ESCALAS_RODAPE: OpcaoEscala[] = [
  { valor: 'auto', rotulo: 'Automático', dica: 'Quadradas e quase quadradas ganham bloco grande; as demais, bloco baixo.' },
  { valor: 'pequena', rotulo: 'Pequeno', dica: 'Bloco baixo, com a logo mais contida.' },
  { valor: 'normal', rotulo: 'Normal', dica: 'Bloco baixo (2×1).' },
  { valor: 'grande', rotulo: 'Grande', dica: 'Bloco grande (2×2).' },
]

const FIXOS: Record<Exclude<EscalaLogo, 'auto'>, number> = { pequena: 0.75, normal: 1, grande: 1.4 }
const PROPORCAO_REFERENCIA = 2.5
const FATOR_MIN = 0.8
const FATOR_MAX = 1.6

export function escalaValida(valor: unknown): EscalaLogo {
  return valor === 'pequena' || valor === 'normal' || valor === 'grande' ? valor : 'auto'
}

/**
 * Multiplicador da altura base da faixa.
 * @param proporcao largura/altura da imagem (naturalWidth/naturalHeight); sem ela, 1.
 */
export function fatorLogo(escala: EscalaLogo | undefined | null, proporcao?: number | null): number {
  const e = escalaValida(escala)
  if (e !== 'auto') return FIXOS[e]
  if (!proporcao || !Number.isFinite(proporcao) || proporcao <= 0) return 1
  const fator = Math.sqrt(PROPORCAO_REFERENCIA / proporcao)
  return Math.round(Math.min(FATOR_MAX, Math.max(FATOR_MIN, fator)) * 100) / 100
}

// Rodapé da Home: mosaico de blocos. "Grande" ocupa 2×2, "Normal" 2×1, "Pequeno" 2×1 com a
// logo mais contida. No automático, logos até 1,6:1 (quadradas e quase quadradas) ganham o
// bloco 2×2 — num bloco baixo elas ficariam minúsculas.
export type BlocoRodape = 'grande' | 'normal' | 'pequeno'

export function blocoRodape(escala: EscalaLogo | undefined | null, proporcao?: number | null): BlocoRodape {
  const e = escalaValida(escala)
  if (e === 'grande') return 'grande'
  if (e === 'pequena') return 'pequeno'
  if (e === 'normal') return 'normal'
  return proporcao && Number.isFinite(proporcao) && proporcao > 0 && proporcao <= 1.6 ? 'grande' : 'normal'
}

// Monta as colunas do mosaico do rodapé: cada bloco grande é uma coluna; blocos baixos vão
// empilhados de dois em dois. Todas as colunas têm a mesma largura e a última linha fica
// centralizada, sem buracos nem logo "sobrando" num canto.
export function colunasRodape<T>(itens: T[], bloco: (item: T) => BlocoRodape): T[][] {
  const colunas: T[][] = []
  let pendente: T[] | null = null
  for (const item of itens) {
    if (bloco(item) === 'grande') {
      colunas.push([item])
    } else if (pendente) {
      pendente.push(item)
      pendente = null
    } else {
      pendente = [item]
      colunas.push(pendente)
    }
  }
  return colunas
}
