// Alertas do relógio na mesa (som e/ou vibração): faltando 2 minutos, 1 minuto, 30 segundos
// e a cada segundo dos 10 finais. Cada aparelho liga/desliga os seus (localStorage).
// O iPhone não vibra pelo navegador (o Safari não tem a API de vibração); lá só o som funciona.
// Padrão: som e vibração LIGADOS até o aparelho desligar.

export type AlertaRelogio = 'dois-minutos' | 'um-minuto' | 'trinta-segundos' | 'contagem' | 'fim'

export interface PreferenciasAlerta { som: boolean; vibrar: boolean }

export const ALERTAS_KEY = 'polo.mesa.alertas.v1'

export function lerPreferenciasAlerta(storage: Pick<Storage, 'getItem'> | null): PreferenciasAlerta {
  try {
    const p = JSON.parse(storage?.getItem(ALERTAS_KEY) ?? 'null') as Partial<PreferenciasAlerta> | null
    return { som: p?.som !== false, vibrar: p?.vibrar !== false }
  } catch {
    return { som: true, vibrar: true }
  }
}

/**
 * Qual alerta disparar quando o tempo restante passa de `antes` para `agora` (em segundos
 * inteiros). Saltos grandes (zerar o relógio, ajuste manual longo) não disparam nada.
 */
export function alertaEntre(antes: number | null, agora: number): AlertaRelogio | null {
  if (antes === null || agora >= antes || antes - agora > 11) return null
  if (agora <= 0) return antes > 0 ? 'fim' : null
  if (agora <= 10) return 'contagem'
  if (antes > 30 && agora <= 30) return 'trinta-segundos'
  if (antes > 60 && agora <= 60) return 'um-minuto'
  if (antes > 120 && agora <= 120) return 'dois-minutos'
  return null
}

const PADROES: Record<AlertaRelogio, { bipes: number[]; hz: number; vibra: number[] }> = {
  'dois-minutos': { bipes: [220, 220], hz: 880, vibra: [250, 120, 250] },
  'um-minuto': { bipes: [400, 400], hz: 760, vibra: [450, 150, 450] },
  'trinta-segundos': { bipes: [180, 180, 180], hz: 990, vibra: [180, 90, 180, 90, 180] },
  contagem: { bipes: [90], hz: 1320, vibra: [80] },
  fim: { bipes: [900], hz: 660, vibra: [700] },
}

let audio: AudioContext | null = null

/** Libera o áudio do navegador; chamar num clique (o navegador só toca som após um gesto). */
export function prepararAudio() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    // iPhone: sem isto o Web Audio fica mudo com a chave de silencioso ligada (Safari 16.4+)
    const sessao = (navigator as unknown as { audioSession?: { type: string } }).audioSession
    if (sessao) { try { sessao.type = 'playback' } catch { /* ignorado */ } }
    if (!audio) {
      audio = new Ctx()
      // iOS só libera o áudio depois de tocar algo dentro do toque: um buffer mudo resolve
      const mudo = audio.createBuffer(1, 1, 22050)
      const fonte = audio.createBufferSource()
      fonte.buffer = mudo
      fonte.connect(audio.destination)
      fonte.start(0)
    }
    if (audio.state !== 'running') void audio.resume()
  } catch { /* sem áudio neste navegador */ }
}

export function dispararAlerta(alerta: AlertaRelogio, pref: PreferenciasAlerta) {
  const p = PADROES[alerta]
  if (pref.vibrar && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { navigator.vibrate(p.vibra) } catch { /* ignorado */ }
  }
  if (!pref.som) return
  prepararAudio()
  const ctx = audio
  if (!ctx) return
  // Espera o áudio acordar (iPhone) antes de agendar os bipes
  if (ctx.state !== 'running') { void ctx.resume().then(() => tocarBipes(ctx, p)).catch(() => { /* bloqueado */ }); return }
  tocarBipes(ctx, p)
}

function tocarBipes(audio: AudioContext, p: { bipes: number[]; hz: number }) {
  let t = audio.currentTime + 0.01
  for (const ms of p.bipes) {
    const osc = audio.createOscillator()
    const vol = audio.createGain()
    osc.type = 'square'
    osc.frequency.value = p.hz
    vol.gain.setValueAtTime(0.0001, t)
    vol.gain.exponentialRampToValueAtTime(0.25, t + 0.01)
    vol.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000)
    osc.connect(vol).connect(audio.destination)
    osc.start(t)
    osc.stop(t + ms / 1000 + 0.02)
    t += (ms + 110) / 1000
  }
}
