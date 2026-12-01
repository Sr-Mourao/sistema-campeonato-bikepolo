import type { Patrocinador } from '../../hooks/usePatrocinadores'

export const SPONSOR_DURATION_MS = 8000

export interface SponsorAsset {
  nome: string
  slug: string
  src: string
  url?: string
}

/** O intervalo aceita os originais locais e as imagens cadastradas no painel. */
export function localSponsorAssets(lista: Patrocinador[]): SponsorAsset[] {
  return lista.flatMap(p => {
    const original = p.logoOriginal
    if (!original || (!original.startsWith('/imgs/logos/originais/') && !/^\/api\/patrocinadores\.php\?imagem=\d+&v=\d+$/.test(original))) return []
    return [{ nome: p.nome, slug: p.slug, src: original, url: p.url.trim() || undefined }]
  })
}
