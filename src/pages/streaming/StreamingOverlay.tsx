import { useEffect, useMemo, useRef, useState } from 'react'
import { useObsDocument } from '../../hooks/useObsDocument'
import { useStreamingSync } from '../../hooks/useStreamingSync'
import {
  calculateElapsed,
  eventPlayerTeam,
  estadoParaCamera,
  POPUP_MS,
  textAgeMs,
  playerStatsFor,
  formatPauseTime,
  fxAgeMs,
  pauseRemainingMs,
  getClockDisplayText,
} from '../../services/streamingState'
import './StreamingOverlay.css'
import { useSaida } from './useSaida'
import { posicaoDaFoto } from '../../components/equipes/fotoPosicao'

/**
 * Endereço da cena da Central. A Emissora é um selo de canto: vai para o canto
 * oposto ao do placar, para não ficar escondida atrás dele.
 */
/** A partir de quanto falta o relógio ganha o destaque de "últimos minutos" */
const FINAL_MINUTES_MS = 2 * 60 * 1000

function sceneSrc(path: string, boardPos?: string): string {
  if (!path.includes('/overlay/emissora')) return path
  const canto = boardPos === 'tr' ? 'tl' : 'tr'
  return path + (path.includes('?') ? '&' : '?') + 'canto=' + canto
}

export default function StreamingOverlay() {
  useObsDocument('OBS · Placar Streaming')
  const { state: estadoMesa, clockOffset } = useStreamingSync({ mirror: true })
  const espelhar = new URLSearchParams(window.location.search).get('espelhar') === '1'
  const state = useMemo(() => estadoParaCamera(estadoMesa, espelhar), [estadoMesa, espelhar])

  // Background chroma-key option
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search)
    if (qs.get('bg') === 'green') {
      document.body.style.background = '#00ff00'
    } else {
      document.body.style.background = 'transparent'
    }
  }, [])

  // Relógio com ticker a cada segundo
  const [clockTick, setClockTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setClockTick(t => t + 1), 250)
    return () => clearInterval(timer)
  }, [])

  const clockText = useMemo(() => {
    return getClockDisplayText(state.clock, state.settings, clockOffset)
  }, [state.clock, state.settings, clockOffset, clockTick])

  const durMs = (state.settings.durMin || 18) * 60000
  const elapsed = calculateElapsed(state.clock, clockOffset)
  const isClockEnded = state.settings.mode !== 'up' && elapsed >= durMs
  // Últimos 2 minutos de jogo (vale para regressivo e progressivo): destaque discreto no relógio
  const isFinalMinutes = !isClockEnded && elapsed > 0 && durMs - elapsed <= FINAL_MINUTES_MS

  // Letreiro: quantas cópias do texto cabem na faixa. Cada metade da fita precisa
  // ser pelo menos tão larga quanto a faixa; senão sobra um buraco e o texto
  // "reaparece do nada" quando a animação volta ao início.
  const tickerLaneRef = useRef<HTMLDivElement>(null)
  const tickerCopyRef = useRef<HTMLSpanElement>(null)
  const [ticker, setTicker] = useState({ copies: 2, dur: 20 })
  useEffect(() => {
    const lane = tickerLaneRef.current
    const copy = tickerCopyRef.current
    if (!lane || !copy || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const cw = copy.offsetWidth
      if (!cw) return
      const copies = Math.max(1, Math.ceil(lane.clientWidth / cw) + 1)
      const dur = Math.max(6, (copies * cw) / 110) // ~110 px/s, a mesma velocidade para qualquer texto
      setTicker(t => (t.copies === copies && Math.abs(t.dur - dur) < 0.5 ? t : { copies, dur }))
    }
    const ro = new ResizeObserver(measure)
    ro.observe(lane)
    ro.observe(copy)
    return () => ro.disconnect()
  }, [])

  // Bump & Pop animations
  const prevScores = useRef({ a: state.a.score, b: state.b.score })
  const prevFouls = useRef({ a: state.a.fouls, b: state.b.fouls })
  const [popScore, setPopScore] = useState<{ a: boolean; b: boolean }>({ a: false, b: false })
  const [bumpFoul, setBumpFoul] = useState<{ a: boolean; b: boolean }>({ a: false, b: false })

  useEffect(() => {
    if (state.a.score > prevScores.current.a) {
      setPopScore(p => ({ ...p, a: true }))
      setTimeout(() => setPopScore(p => ({ ...p, a: false })), 800)
    }
    if (state.b.score > prevScores.current.b) {
      setPopScore(p => ({ ...p, b: true }))
      setTimeout(() => setPopScore(p => ({ ...p, b: false })), 800)
    }
    prevScores.current = { a: state.a.score, b: state.b.score }

    if (state.a.fouls > prevFouls.current.a) {
      setBumpFoul(f => ({ ...f, a: true }))
      setTimeout(() => setBumpFoul(f => ({ ...f, a: false })), 600)
    }
    if (state.b.fouls > prevFouls.current.b) {
      setBumpFoul(f => ({ ...f, b: true }))
      setTimeout(() => setBumpFoul(f => ({ ...f, b: false })), 600)
    }
    prevFouls.current = { a: state.a.fouls, b: state.b.fouls }
  }, [state.a.score, state.b.score, state.a.fouls, state.b.fouls])

  // Alerta de lance na faixa inferior (Strip). Derivado da idade do fx: antes
  // havia um setTimeout que qualquer atualização de estado cancelava, e a faixa
  // ficava presa na tela.
  const strip = (() => {
    const fx = state.fx
    if (!fx) return null
    const age = fxAgeMs(fx, clockOffset)
    const team = fx.short || fx.team || ''
    const who = fx.player ? ` · ${fx.player}` : ''
    if (fx.type === 'foul' && age < 4800) return { cancel: false, tag: 'FALTA', cls: '', text: team + who }
    const bar = state.settings.goalAnim === 'bar'
    if (fx.type === 'goal' && fx.own) {
      // Gol contra: a animação não diz quem foi; a autora aparece só aqui,
      // depois da animação (ou junto dela, no modo faixa)
      const from = bar ? 0 : 4900
      if (age < from || age >= from + 5000) return null
      const other = fx.side === 'a' ? state.b : state.a
      const otherName = other.short || other.name
      const by = fx.player ? `${fx.player} (${otherName})` : otherName
      return { cancel: false, tag: 'GOL CONTRA', cls: 'goal', text: by }
    }
    if (fx.type === 'goal' && bar && age < 4800) {
      return { cancel: false, tag: 'GOL', cls: 'goal', text: team + who }
    }
    // Lance anulado: aparece no canto inferior direito (.str-annul), não na faixa
    return null
  })()

  // Pausa encerrada: o cartão fica mais 400 ms saindo, em vez de sumir seco
  type PausaAtiva = NonNullable<typeof state.pauses.a.active>
  const [pausaSaindo, setPausaSaindo] = useState<{ a: PausaAtiva | null; b: PausaAtiva | null }>({ a: null, b: null })
  const ultimaPausa = useRef<{ a: PausaAtiva | null; b: PausaAtiva | null }>({ a: null, b: null })
  const pausaA = state.pauses.a.active
  const pausaB = state.pauses.b.active
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    for (const [side, atual] of [['a', pausaA], ['b', pausaB]] as const) {
      const antes = ultimaPausa.current[side]
      ultimaPausa.current[side] = atual
      if (antes && !atual) {
        setPausaSaindo(s => ({ ...s, [side]: antes }))
        timers.push(setTimeout(() => setPausaSaindo(s => ({ ...s, [side]: null })), 400))
      } else if (atual) {
        setPausaSaindo(s => (s[side] ? { ...s, [side]: null } : s))
      }
    }
    return () => timers.forEach(clearTimeout)
  }, [pausaA, pausaB])

  // Animação de GOL em tela cheia (GFX)
  const [gfxSaindo, setGfxSaindo] = useState(false)
  const [goalGfx, setGoalGfx] = useState<{
    play: boolean
    id: string
    team: string
    player: string
    score: string
    color: string
  }>({
    play: false,
    id: '',
    team: '',
    player: '',
    score: '',
    color: '#de04ac',
  })

  useEffect(() => {
    const fx = state.fx
    if (!fx || fx.type !== 'goal' || state.settings.goalAnim !== 'full') return
    if (fxAgeMs(fx, clockOffset) > 6000) return

    setGoalGfx({
      play: true,
      id: fx.id,
      team: fx.team || '',
      player: fx.player || '',
      score: `${state.a.score} x ${state.b.score}`,
      color: fx.color || '#de04ac',
    })

    // Saída: some com fade em vez de cortar seco
    const saida = setTimeout(() => setGfxSaindo(true), 4350)
    const timer = setTimeout(() => {
      setGoalGfx(g => ({ ...g, play: false }))
      setGfxSaindo(false)
    }, 4800)

    return () => { clearTimeout(saida); clearTimeout(timer); setGfxSaindo(false) }
  }, [state.fx?.id, state.settings.goalAnim])

  // Jogadora pode ser escolhida na mesa depois que a animação começou: lê do fx atual
  const liveFx = state.fx && state.fx.id === goalGfx.id ? state.fx : null

  // Cena da Central: qual quadro já terminou de carregar (para entrar sem piscar)
  const sceneKey = state.scene ? `${state.scene.path}@${state.scene.at}` : ''
  const [sceneLoaded, setSceneLoaded] = useState('')
  // Cena tirada do ar: some com fade (450 ms) em vez de cortar
  const cenaAtual = useMemo(() => (state.scene ? { key: sceneKey, scene: state.scene } : null), [sceneKey, state.scene])
  const cena = useSaida(cenaAtual, 450)

  // Cores: as dos times (como cadastradas) ou o padrão da IDV do site
  const idv = state.settings.colorMode === 'idv'
  const sideColor = (side: 'a' | 'b') =>
    idv ? (side === 'a' ? 'var(--pal-magenta)' : 'var(--pal-orange)') : state[side].color

  // Foto da atleta (vinda do campeonato ao carregar o jogo na mesa): por id; nome como reserva.
  const fotoAtleta = (side: 'a' | 'b' | undefined, pid: string | null | undefined, nome: string | null | undefined): string | null => {
    if (!side) return null
    const lista = state[side].players
    const p = (pid && lista.find(x => x.id === pid)) || (nome ? lista.find(x => x.name === nome) : undefined)
    return p?.photo ?? null
  }

  // Aviso grande de lance anulado (derivado do fx; o ticker de 250 ms re-renderiza)
  const annul = state.fx?.type === 'cancel' && fxAgeMs(state.fx, clockOffset) < 4500 ? state.fx : null
  // Lance corrigido depois de anunciado: card no mesmo canto, dizendo o que mudou
  const fix = state.fx?.type === 'fix' && fxAgeMs(state.fx, clockOffset) < 6000 ? state.fx : null

  // Cartão da jogadora: sobe pcDelay s depois da animação de gol (gol contra não tem autora)
  const card = (() => {
    const fx = state.fx
    const st = state.settings
    if (annul || !st.pcOn || !fx || fx.type !== 'goal' || fx.own || !fx.player) return null
    const ev = state.events.find(e => e.id === fx.id)
    if (!ev || !ev.player) return null
    const now = fx.at + fxAgeMs(fx, clockOffset)
    // o fx nasce quando a jogadora é escolhida, junto com a animação
    const start = fx.at + Math.max(0, st.pcDelay ?? 5) * 1000
    if (now < start || now > start + (st.pcSecs || 7) * 1000) return null
    const team = eventPlayerTeam(ev)
    const color = sideColor(team === state.b.name ? 'b' : 'a')
    const s = playerStatsFor(state, ev.player, team)
    const items: [number, string][] = []
    if (st.pcMatchGoals) items.push([s.matchGoals, s.matchGoals === 1 ? 'gol no jogo' : 'gols no jogo'])
    if (st.pcMatchFouls) items.push([s.matchFouls, s.matchFouls === 1 ? 'falta no jogo' : 'faltas no jogo'])
    if (st.pcChampGoals) items.push([s.champGoals, s.champGoals === 1 ? 'gol no campeonato' : 'gols no campeonato'])
    if (st.pcChampFouls) items.push([s.champFouls, s.champFouls === 1 ? 'falta no campeonato' : 'faltas no campeonato'])
    const side: 'a' | 'b' = team === state.b.name ? 'b' : 'a'
    return { name: ev.player, team, color, own: !!ev.own, items, foto: fotoAtleta(ev.side, ev.pid, ev.player), logo: state[side].logo ?? null }
  })()

  // Textos na tela ativos
  const activeTexts = useMemo(() => {
    const onMap = state.texts.on
    const items = state.texts.items
    return {
      lower: items.find(t => t.id === onMap.lower) ?? null,
      center: items.find(t => t.id === onMap.center) ?? null,
      ticker: items.find(t => t.id === onMap.ticker) ?? null,
      badge: items.find(t => t.id === onMap.badge) ?? null,
      popup: items.find(t => t.id === onMap.popup) ?? null,
    }
  }, [state.texts])

  // Saída animada dos Textos na Tela: o texto que saiu fica ~450 ms com a classe "out"
  const txLower = useSaida(activeTexts.lower, 450)
  const txCenter = useSaida(activeTexts.center, 400)
  const txTicker = useSaida(activeTexts.ticker, 400)
  const txBadge = useSaida(activeTexts.badge, 350)
  const txClasse = (t: { valor: unknown; saindo: boolean }) => (t.saindo ? 'out' : t.valor ? 'on' : '')

  // Pop-up: derivado da idade (sai sozinho, sem timer); os últimos 600 ms são a saída
  const popupAge = textAgeMs(state.texts.at.popup, clockOffset)
  const popup = activeTexts.popup && popupAge < POPUP_MS ? activeTexts.popup : null
  const popupOut = popupAge > POPUP_MS - 600

  // Posição e escala
  const posClass = `str-pos-${state.settings.pos || 'tl'}`
  const scaleStyle = { '--str-s': state.settings.scale || 1 } as React.CSSProperties

  const teamAName = state.settings.useShort ? state.a.short : state.a.name
  const teamBName = state.settings.useShort ? state.b.short : state.b.name

  return (
    <main
      className={`str-overlay-root ${idv ? 'str-idv' : ''} ${state.scene?.hideBoard ? 'str-scene-solo' : ''}`}
      style={{
        ...scaleStyle,
        // @ts-expect-error CSS variable
        '--str-a': sideColor('a') || '#de04ac',
        '--str-b': sideColor('b') || '#ff931e',
        '--str-gc': idv && state.fx?.type === 'goal' ? sideColor(state.fx.side || 'a') : goalGfx.color,
        '--str-brand': idv ? 'var(--pal-orange)' : state.settings.brand || '#ff931e',
      }}
    >
      {/* Cena da Central no ar (Operador da live): a própria página do overlay,
          numa camada abaixo do placar, dos textos e da animação de gol.
          A key muda a cada envio, então mandar a mesma cena de novo recarrega a animação. */}
      {cena.valor && (
        <iframe
          key={cena.valor.key}
          className={`str-scene ${sceneLoaded === cena.valor.key ? 'loaded' : ''} ${cena.saindo ? 'saindo' : ''}`}
          src={sceneSrc(cena.valor.scene.path, state.settings.pos)}
          title={cena.valor.scene.nome}
          // Fica invisível até a página da cena carregar: sem isso o quadro pisca em branco
          onLoad={() => setSceneLoaded(cena.valor!.key)}
        />
      )}

      {/* Placar permanente */}
      <div className={`str-board ${posClass} ${state.hidden ? 'hidden' : ''}`}>
        {state.label && <div className="str-label">{state.label}</div>}

        <div className="str-bar">
          {idv && <img className="str-idv-logo" src="/identidade/logo.svg" alt="" />}
          {/* Lado A */}
          <div className="str-team a">
            <div className="str-chip" />
            {state.a.logo && <img className="str-team-logo" src={state.a.logo} alt="" />}
            <span>{teamAName}</span>
            {state.settings.showFouls && state.a.fouls > 0 && (
              <span className={`str-fb ${bumpFoul.a ? 'bump' : ''}`}>
                F:{state.a.fouls}
              </span>
            )}
          </div>

          <div className={`str-score a ${popScore.a ? 'pop' : ''}`}>
            <span>{state.a.score}</span>
          </div>

          {/* Relógio */}
          <div className={`str-clock ${isClockEnded ? 'ended' : state.clock.running ? '' : 'paused'} ${isFinalMinutes ? 'final' : ''}`}>
            {clockText}
          </div>

          {/* Lado B */}
          <div className={`str-score b ${popScore.b ? 'pop' : ''}`}>
            <span>{state.b.score}</span>
          </div>

          <div className="str-team b">
            {state.settings.showFouls && state.b.fouls > 0 && (
              <span className={`str-fb ${bumpFoul.b ? 'bump' : ''}`}>
                F:{state.b.fouls}
              </span>
            )}
            <span>{teamBName}</span>
            {state.b.logo && <img className="str-team-logo" src={state.b.logo} alt="" />}
            <div className="str-chip" />
          </div>
        </div>

        {/* Faixa inferior de alerta sob o placar */}
        <div className={`str-strip ${strip ? 'show' : ''} ${strip?.cancel ? 'cancel' : ''}`}>
          <div className="str-strip-inner">
            {strip && <span className={`tag ${strip.cls}`}>{strip.tag}</span>}{' '}
            {strip?.text && <span>{strip.text}</span>}
          </div>
        </div>
      </div>

      {/* 1. Faixa inferior */}      <div id="strLower" className={`str-tx ${txClasse(txLower)}`}>
        <div className="t">{txLower.valor?.title}</div>
        <div className="s">{txLower.valor?.sub}</div>
      </div>

      {/* 2. Cartão central */}
      <div id="strCenter" className={`str-tx ${txClasse(txCenter)}`}>
        <div className="card">
          <div className="t">{txCenter.valor?.title}</div>
          <div className="bar" />
          <div className="s">{txCenter.valor?.sub}</div>
        </div>
      </div>

      {/* 3. Letreiro rolante */}
      <div id="strTicker" className={`str-tx ${txClasse(txTicker)}`}>
        <div className="t">{txTicker.valor?.title}</div>
        <div className="lane" ref={tickerLaneRef}>
          <div className="run" style={{ '--dur': `${ticker.dur}s` } as React.CSSProperties}>
            {[0, 1].map(half => (
              <div className="half" key={half}>
                {Array.from({ length: ticker.copies }, (_, i) => (
                  <span key={i} ref={half === 0 && i === 0 ? tickerCopyRef : undefined}>{txTicker.valor?.sub}</span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5. Pop-up: cartão que entra pulando, com o lobo espiando e ✱ estourando.
          A key é o horário de entrada: mostrar de novo repete a animação. */}
      {popup && (
        <div className={`str-popup ${popupOut ? 'out' : ''}`} key={state.texts.at.popup}>
          <img className="str-popup-lobo" src="/identidade/artes/lobo-taco.webp" alt="" />
          <img className="str-popup-braco" src="/identidade/artes/braco-bola.webp" alt="" />
          <div className="str-popup-card">
            <b>{popup.title}</b>
            {popup.sub && <span>{popup.sub}</span>}
          </div>
          {[1, 2, 3, 4, 5, 6].map(n => <i key={n} className={`str-popup-star s${n}`}>✱</i>)}
        </div>
      )}

      {/* 4. Selo de canto */}
      <div id="strBadge" className={`str-tx ${txClasse(txBadge)}`}>
        <i />
        <span className="tt">{txBadge.valor?.title}</span>
        <span className="s">{txBadge.valor?.sub}</span>
      </div>

      {/* Lance anulado */}
      <div className={`str-annul ${annul ? 'on' : ''}`} style={{ '--str-ac': (annul && idv ? sideColor(annul.side || 'a') : annul?.color) || '#ff3b3b' } as React.CSSProperties}>
        {idv && <img className="str-card-art str-card-art--estrela" src="/identidade/artes/lobo-estrela-anulado.png" alt="" />}
        <div className="x">✕</div>
        <div className="t">{annul?.of === 'foul' ? 'Falta anulada' : 'Gol anulado'}</div>
        <div className="s">{[annul?.team, annul?.player].filter(Boolean).join(' · ')}</div>
      </div>

      {/* Pausas dos times: canto inferior direito, no formato do cartão da jogadora.
          Recolhem enquanto o cartão de gol ou o "lance anulado" ocupa o mesmo canto. */}
      <div className={`str-pauses ${card || annul || fix ? 'behind' : ''}`}>
        {(['a', 'b'] as const).map(side => {
          const saindo = !state.pauses[side].active && !!pausaSaindo[side]
          const p = state.pauses[side].active ?? pausaSaindo[side]
          if (!p) return null
          const remaining = pauseRemainingMs(p, clockOffset)
          const pct = p.durMs > 0 ? Math.max(0, Math.min(100, (remaining / p.durMs) * 100)) : 0
          const logo = state[side].logo
          return (
            <div
              key={side}
              className={`str-pause ${remaining < 0 ? 'over' : ''} ${p.running ? '' : 'held'} ${saindo ? 'saindo' : ''}`}
              style={{ '--tc': sideColor(side) } as React.CSSProperties}
            >
              <div className="k">
                <i className="dot" />
                {p.kind === 'tech' ? `Pausa técnica ${state.pauses[side].techUsed}/${state.settings.techMax ?? 2}` : 'Pausa mecânica'}
              </div>
              <div className="tt">{formatPauseTime(remaining)}</div>
              <div className="tm">{logo && <img className="str-mini-logo" src={logo} alt="" />}{side === 'a' ? teamAName : teamBName}</div>
              <div className="bar"><b style={{ width: `${pct}%` }} /></div>
            </div>
          )
        })}
      </div>

      {/* Lance corrigido */}
      <div className={`str-annul str-fix ${fix ? 'on' : ''}`} style={{ '--str-ac': (fix && (idv ? sideColor(fix.side || 'a') : fix.color)) || '#ffb020' } as React.CSSProperties}>
        <div className="x">✎</div>
        <div className="t">{fix?.of === 'foul' ? 'Falta corrigida' : 'Gol corrigido'}</div>
        <div className="s">
          {fix && <><span className="antes">{fix.antes}</span> → <b>{fix.depois}</b></>}
        </div>
      </div>

      {/* Cartão da jogadora */}
      <div className={`str-pcard ${card ? 'on' : ''}`} style={{ '--tc': card?.color || '#ff931e' } as React.CSSProperties}>
        {idv && <img className="str-card-art str-card-art--estrela" src="/identidade/artes/lobo-estrela.png" alt="" />}
        {card?.foto && <img className="str-pcard-foto" src={card.foto} alt="" style={{ objectPosition: posicaoDaFoto(card.foto) }} />}
        <div className="k">{card?.own ? 'Gol contra' : 'Gol'}</div>
        <div className="n">{card?.name}</div>
        <div className="tm">{card?.logo && <img className="str-mini-logo" src={card.logo} alt="" />}{card?.team}</div>
        {card && card.items.length > 0 && (
          <div className="st">
            {card.items.map(([v, label]) => (
              <span key={label}><b>{v}</b> {label}</span>
            ))}
          </div>
        )}
      </div>

      {/* Animação de GOL em tela cheia */}
      <div id="strGfx" className={`${goalGfx.play ? 'play' : ''} ${gfxSaindo ? 'saindo' : ''}`}>
        <div className="dim" />
        <div className="band b2" />
        <div className="band b1" />
        <div className="band b3" />
        <div className="band b4" />
        <div className="rings"><i /><i /><i /></div>
        <div className="flash" />
        {/* Artes do campeonato (modo IDV), pela referência REF_OVERLAYS_GOL(_CONTRA):
            trave com estrela no alto à direita, braço subindo pela esquerda e a cabeça
            do lobo no canto. Cada arte tem versão própria para o gol contra. */}
        {idv && goalGfx.play && (
          <>
            <img className="str-gfx-trave" src={`/identidade/overlay/trave-gol${liveFx?.own ? '-contra' : ''}.webp`} alt="" />
            <img className="str-gfx-braco" src={`/identidade/overlay/braco-gol${liveFx?.own ? '-contra' : ''}.webp`} alt="" />
            <img className="str-gfx-lobo" src={`/identidade/overlay/lobo-gol${liveFx?.own ? '-contra' : ''}.webp`} alt="" />
          </>
        )}
        <div className="core">
          {idv ? (
            <img
              className={`gol str-gfx-letreiro ${liveFx?.own ? 'own' : ''}`}
              src={`/identidade/overlay/letreiro-gol${liveFx?.own ? '-contra' : ''}.webp`}
              alt={liveFx?.own ? 'Gol contra' : 'Gol'}
            />
          ) : (
            <div className={`gol ${liveFx?.own ? 'own' : ''}`}>{liveFx?.own ? 'GOL CONTRA' : 'GOL!'}</div>
          )}
          {liveFx?.side && state[liveFx.side].logo && <img className="str-gfx-logo" src={state[liveFx.side].logo!} alt="" />}
          <div className="tm">{goalGfx.team}</div>
          {!liveFx?.own && (liveFx?.player || goalGfx.player) && <div className="pl on">{liveFx?.player || goalGfx.player}</div>}
          <div className="sc"><b>{goalGfx.score}</b></div>
        </div>
      </div>
    </main>
  )
}
