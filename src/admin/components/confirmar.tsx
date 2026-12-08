import { createRoot } from 'react-dom/client'
import './AjusteCorteFoto.css'

interface Opcoes { titulo: string; mensagem: string; sim?: string; nao?: string }

/**
 * Confirmação na própria interface (no lugar de window.confirm, que o iPhone pode
 * bloquear ou não mostrar). Resolve true em "sim" e false em cancelar/fechar.
 */
export function confirmar({ titulo, mensagem, sim = 'Confirmar', nao = 'Cancelar' }: Opcoes): Promise<boolean> {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  return new Promise(resolve => {
    const fim = (ok: boolean) => { root.unmount(); host.remove(); resolve(ok) }
    root.render(
      <div className="corte-backdrop" onClick={() => fim(false)}>
        <div className="corte-modal" role="alertdialog" aria-modal="true" aria-label={titulo} onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') fim(false) }}>
          <h3>{titulo}</h3>
          <p style={{ whiteSpace: 'pre-line', lineHeight: 1.5, margin: '10px 0 16px', fontSize: '.92rem' }}>{mensagem}</p>
          <div className="corte-acoes">
            <span style={{ flex: 1 }} />
            <button type="button" className="adm-btn adm-btn--sm" autoFocus onClick={() => fim(false)}>{nao}</button>
            <button type="button" className="adm-btn-primary" onClick={() => fim(true)}>{sim}</button>
          </div>
        </div>
      </div>,
    )
  })
}
