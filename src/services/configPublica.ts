import { useEffect, useState } from 'react'

/** Configuração pública da instância (public/api/config-publica.php). */
export interface ConfigPublica {
  mp_public_key: string
  pagamento_mock: boolean
  /** Página de Resultados liberada ao público (Admin → Configurações → Status geral). */
  resultados_publicos: boolean
}

let cache: Promise<ConfigPublica | null> | null = null

/** Uma requisição por carregamento de página; falha de rede = null (nunca quebra a tela). */
export function carregarConfigPublica(): Promise<ConfigPublica | null> {
  cache ??= fetch('/api/config-publica.php')
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)
  return cache
}

/** Só para testes. */
export function _limparCacheConfigPublica() { cache = null }

/**
 * A página de Resultados está liberada ao público? `null` enquanto carrega. Quem usa trata
 * `null` como oculto, para o link não "piscar" na tela antes de sumir.
 */
export function useResultadosPublicos(): boolean | null {
  const [publico, setPublico] = useState<boolean | null>(null)
  useEffect(() => {
    let ativo = true
    carregarConfigPublica().then(c => { if (ativo) setPublico(c?.resultados_publicos ?? false) })
    return () => { ativo = false }
  }, [])
  return publico
}
