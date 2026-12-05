// Enquadramento da foto da jogadora, escolhido no admin (Times → "Ajustar corte").
// Guardado no próprio caminho da foto como fragmento `#p=X,Y` (0–100, % horizontal e
// vertical do ponto que fica no centro do recorte). O fragmento não muda o arquivo
// baixado; só diz ao CSS (object-position) onde centralizar.

export interface PontoFoto { x: number; y: number }

const PADRAO: PontoFoto = { x: 50, y: 50 }

export function pontoDaFoto(src: string | null | undefined): PontoFoto {
  const m = /#p=(\d{1,3}),(\d{1,3})/.exec(src ?? '')
  if (!m) return PADRAO
  return { x: Math.min(100, Number(m[1])), y: Math.min(100, Number(m[2])) }
}

/** Valor para `object-position`; undefined quando a foto usa o centro (padrão do CSS). */
export function posicaoDaFoto(src: string | null | undefined): string | undefined {
  const p = pontoDaFoto(src)
  return p.x === 50 && p.y === 50 ? undefined : `${p.x}% ${p.y}%`
}
