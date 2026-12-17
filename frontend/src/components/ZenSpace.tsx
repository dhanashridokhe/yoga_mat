import { useEffect, useRef, useState } from 'react'

type NatureScene = 'forest' | 'mountains' | 'beach'
type BreathPhase = 'inhale' | 'hold' | 'exhale'

interface BreathPreset {
  id: string
  label: string
  inhale: number
  hold: number
  exhale: number
}

const BREATH_PRESETS: BreathPreset[] = [
  { id: 'balanced', label: 'Balanced (4-4-4)', inhale: 4, hold: 4, exhale: 4 },
  { id: 'relax',    label: '4-7-8 Calm',       inhale: 4, hold: 7, exhale: 8 },
  { id: 'deep',     label: 'Deep Flow (5-2-6)', inhale: 5, hold: 2, exhale: 6 },
]

const WELLNESS_QUOTES = [
  { text: 'Yoga is the journey of the self, through the self, to the self.', author: 'The Bhagavad Gita' },
  { text: 'Inhale the future, exhale the past. Let every breath anchor you in the present.', author: 'Mindfulness Studio' },
  { text: 'Quiet the mind, and the soul will speak.', author: 'Ma Jaya Sati Bhagavati' },
  { text: 'Your breath is your greatest anchor. When the mind wanders, return to the rhythm.', author: 'SmartYoga Wellness' },
  { text: 'Flexibility is not about touching your toes; it is about what you learn on the way down.', author: 'Jigar Gor' },
  { text: 'Peace comes from within. Do not seek it without.', author: 'Gautama Buddha' },
  { text: 'Stillness is where creativity and clarity are born.', author: 'Eckhart Tolle' },
]

const SCENES: { id: NatureScene; name: string; subtitle: string; icon: string }[] = [
  { id: 'forest',    name: 'Misty Forest',   subtitle: 'Gentle canopy breeze & fireflies', icon: '🌲' },
  { id: 'mountains', name: 'Alpine Peaks',   subtitle: 'Crisp high-altitude stillness',    icon: '🏔️' },
  { id: 'beach',     name: 'Ocean Shore',    subtitle: 'Rhythmic coastal tide waves',      icon: '🌊' },
]

export function ZenSpace() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<NatureScene>('forest')
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Breathing state
  const [breathingActive, setBreathingActive] = useState(false)
  const [inhaleSec, setInhaleSec] = useState(4)
  const [holdSec, setHoldSec] = useState(4)
  const [exhaleSec, setExhaleSec] = useState(4)
  const [phase, setPhase] = useState<BreathPhase>('inhale')
  const [phaseRemaining, setPhaseRemaining] = useState(4)
  const [cyclesCompleted, setCyclesCompleted] = useState(0)

  // Quotes
  const [quoteIdx, setQuoteIdx] = useState(0)

  // Web Audio API ambient soundscape
  const [soundPlaying, setSoundPlaying] = useState(false)
  const [volume, setVolume] = useState(0.45)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const gainNodeRef = useRef<GainNode | null>(null)
  const waveLfoRef = useRef<OscillatorNode | null>(null)

  // Track fullscreen changes
  useEffect(() => {
    const handler = () => setIsFullscreen(document.fullscreenElement === containerRef.current)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  const toggleFullscreen = async () => {
    if (!containerRef.current) return
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Ignore if browser blocks fullscreen
    }
  }

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      try {
        waveLfoRef.current?.stop()
        void audioCtxRef.current?.close()
      } catch {}
    }
  }, [])

  // Update volume live
  useEffect(() => {
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(
        soundPlaying ? volume * 0.35 : 0,
        audioCtxRef.current.currentTime,
        0.15,
      )
    }
  }, [volume, soundPlaying])

  const startOrSwitchSound = (targetScene: NatureScene, shouldPlay: boolean) => {
    if (!shouldPlay) {
      if (gainNodeRef.current && audioCtxRef.current) {
        gainNodeRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.2)
      }
      return
    }

    try {
      // Tear down previous graph cleanly when switching scenes
      if (audioCtxRef.current) {
        try {
          waveLfoRef.current?.stop()
          void audioCtxRef.current.close()
        } catch {}
        audioCtxRef.current = null
        gainNodeRef.current = null
        waveLfoRef.current = null
      }

      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctx()
      audioCtxRef.current = ctx

      const masterGain = ctx.createGain()
      masterGain.gain.value = volume * 0.35
      masterGain.connect(ctx.destination)
      gainNodeRef.current = masterGain

      // Generate soft brown/pink noise buffer (3 seconds loop)
      const bufferSize = ctx.sampleRate * 3
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const output = noiseBuffer.getChannelData(0)
      let lastOut = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        output[i] = (lastOut + 0.02 * white) / 1.02
        lastOut = output[i]
        output[i] *= 3.2
      }

      const noiseSource = ctx.createBufferSource()
      noiseSource.buffer = noiseBuffer
      noiseSource.loop = true

      const filter = ctx.createBiquadFilter()
      if (targetScene === 'forest') {
        filter.type = 'bandpass'
        filter.frequency.value = 420
        filter.Q.value = 0.9
      } else if (targetScene === 'mountains') {
        filter.type = 'lowpass'
        filter.frequency.value = 260
      } else {
        filter.type = 'lowpass'
        filter.frequency.value = 520
      }

      // Add slow rhythmic LFO for ocean waves / wind swells
      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = targetScene === 'beach' ? 0.14 : targetScene === 'forest' ? 0.09 : 0.06
      lfoGain.gain.value = targetScene === 'beach' ? 280 : 120
      lfo.connect(lfoGain)
      lfoGain.connect(filter.frequency)
      lfo.start()
      waveLfoRef.current = lfo

      // Subtle warm harmonic drone for mountain stillness
      if (targetScene === 'mountains') {
        const drone = ctx.createOscillator()
        const droneGain = ctx.createGain()
        drone.type = 'sine'
        drone.frequency.value = 136.1 // Om / Earth year frequency
        droneGain.gain.value = 0.08
        drone.connect(droneGain)
        droneGain.connect(masterGain)
        drone.start()
      }

      noiseSource.connect(filter)
      filter.connect(masterGain)
      noiseSource.start()
    } catch {
      // Ignore if AudioContext is unavailable
    }
  }

  const toggleSound = () => {
    const next = !soundPlaying
    setSoundPlaying(next)
    startOrSwitchSound(scene, next)
  }

  const handleSelectScene = (nextScene: NatureScene) => {
    setScene(nextScene)
    if (soundPlaying) {
      startOrSwitchSound(nextScene, true)
    }
  }

  // Breathing timer loop
  useEffect(() => {
    if (!breathingActive) return

    const timer = window.setInterval(() => {
      setPhaseRemaining((prev) => {
        if (prev > 1) return prev - 1

        // Advance phase
        setPhase((currentPhase) => {
          if (currentPhase === 'inhale') {
            if (holdSec > 0) {
              setPhaseRemaining(holdSec)
              return 'hold'
            }
            setPhaseRemaining(exhaleSec)
            return 'exhale'
          }
          if (currentPhase === 'hold') {
            setPhaseRemaining(exhaleSec)
            return 'exhale'
          }
          // exhale -> inhale
          setCyclesCompleted((c) => c + 1)
          setPhaseRemaining(inhaleSec)
          return 'inhale'
        })
        return 1
      })
    }, 1000)

    return () => window.clearInterval(timer)
  }, [breathingActive, inhaleSec, holdSec, exhaleSec])

  const startStopBreathing = () => {
    if (!breathingActive) {
      setPhase('inhale')
      setPhaseRemaining(inhaleSec)
      setBreathingActive(true)
    } else {
      setBreathingActive(false)
    }
  }

  const applyPreset = (p: BreathPreset) => {
    setInhaleSec(p.inhale)
    setHoldSec(p.hold)
    setExhaleSec(p.exhale)
    setPhase('inhale')
    setPhaseRemaining(p.inhale)
  }

  const nextQuote = () => {
    setQuoteIdx((prev) => (prev + 1) % WELLNESS_QUOTES.length)
  }

  const currentQuote = WELLNESS_QUOTES[quoteIdx]

  // Orb scale based on phase
  const orbScale = !breathingActive
    ? 'scale(1)'
    : phase === 'inhale'
    ? 'scale(1.28)'
    : phase === 'hold'
    ? 'scale(1.28)'
    : 'scale(0.88)'

  const phaseTransitionSec =
    phase === 'inhale' ? inhaleSec : phase === 'exhale' ? exhaleSec : 0.4

  const phaseLabel =
    !breathingActive
      ? 'Ready'
      : phase === 'inhale'
      ? 'Inhale'
      : phase === 'hold'
      ? 'Hold'
      : 'Exhale'

  return (
    <div className="w-full px-4 sm:px-6 lg:px-10 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#d8d8d8] pb-6">
        <div>
          <span className="text-[13px] font-medium uppercase tracking-[0.1em] text-[#5a5a5a]">
            Mindfulness &amp; Breathwork
          </span>
          <h2 className="font-wf-display mt-1 text-2xl sm:text-3xl text-[#080808]">
            Zen Space
          </h2>
          <p className="mt-1 text-sm text-[#5a5a5a]">
            Immerse in calming nature soundscapes, guided breathing rhythms, and mindful stillness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SCENES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSelectScene(s.id)}
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-medium transition-colors ${
                scene === s.id
                  ? 'border-[#146ef5] bg-[#146ef5] text-white'
                  : 'border-[#d8d8d8] bg-[#ffffff] text-[#080808] hover:bg-[#f0f0f0]'
              }`}
            >
              <span>{s.icon}</span>
              <span>{s.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Immersive Zen Canvas */}
      <div
        ref={containerRef}
        className={`relative overflow-hidden rounded-[8px] border border-[#d8d8d8] transition-all duration-700 ${
          isFullscreen ? 'fixed inset-0 z-50 rounded-none border-none flex flex-col justify-between' : 'min-h-[540px] flex flex-col justify-between'
        }`}
        style={{
          background:
            scene === 'forest'
              ? 'linear-gradient(160deg, #0b241d 0%, #12382c 50%, #091a15 100%)'
              : scene === 'mountains'
              ? 'linear-gradient(160deg, #0f172a 0%, #1e293b 50%, #090d16 100%)'
              : 'linear-gradient(160deg, #0c2d48 0%, #145374 52%, #071e30 100%)',
        }}
      >
        {/* Animated Nature Scenery SVG Backdrop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {scene === 'forest' && (
            <>
              <div className="absolute -top-20 left-1/4 h-72 w-72 rounded-full bg-emerald-400/15 blur-[90px] animate-pulse" />
              <div className="absolute bottom-10 right-1/4 h-64 w-64 rounded-full bg-teal-300/10 blur-[80px] animate-pulse" />
              <svg viewBox="0 0 1200 400" preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-56 opacity-35">
                <path d="M0,400 L0,260 L60,180 L110,250 L170,150 L230,250 L300,190 L370,270 L440,160 L510,250 L590,175 L660,260 L740,145 L820,255 L900,185 L980,265 L1060,170 L1140,250 L1200,200 L1200,400 Z" fill="#061611" />
                <path d="M0,400 L0,310 L90,235 L160,300 L240,220 L320,310 L410,240 L490,315 L580,225 L670,305 L760,230 L850,310 L940,245 L1040,315 L1130,235 L1200,295 L1200,400 Z" fill="#04100c" />
              </svg>
            </>
          )}

          {scene === 'mountains' && (
            <>
              <div className="absolute top-12 right-1/4 h-40 w-40 rounded-full bg-sky-200/15 blur-[60px] animate-pulse" />
              <svg viewBox="0 0 1200 400" preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-64 opacity-45">
                <polygon points="0,400 180,150 380,400" fill="#0f172a" />
                <polygon points="220,400 480,110 740,400" fill="#1e293b" />
                <polygon points="560,400 840,140 1100,400" fill="#0f172a" />
                <polygon points="880,400 1080,180 1200,340 1200,400" fill="#162033" />
              </svg>
            </>
          )}

          {scene === 'beach' && (
            <>
              <div className="absolute top-10 left-1/3 h-48 w-48 rounded-full bg-amber-300/20 blur-[80px] animate-pulse" />
              <svg viewBox="0 0 1200 400" preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-48 opacity-40">
                <path d="M0,260 Q150,220 300,260 T600,260 T900,260 T1200,260 L1200,400 L0,400 Z" fill="#082032" />
                <path d="M0,300 Q150,270 300,300 T600,300 T900,300 T1200,300 L1200,400 L0,400 Z" fill="#051624" />
              </svg>
            </>
          )}
        </div>

        {/* Top Bar inside Immersive Canvas */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-black/20 backdrop-blur-sm border-b border-white/10">
          <div className="flex items-center gap-2 text-white">
            <span className="text-lg">{SCENES.find((s) => s.id === scene)?.icon}</span>
            <div>
              <p className="text-sm font-semibold leading-tight">
                {SCENES.find((s) => s.id === scene)?.name}
              </p>
              <p className="text-[11px] text-white/70">
                {SCENES.find((s) => s.id === scene)?.subtitle}
              </p>
            </div>
          </div>

          {/* Ambient Sound + Fullscreen Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleSound}
              className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors ${
                soundPlaying
                  ? 'bg-[#146ef5] text-white'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <span>{soundPlaying ? '⏸ Pause Sound' : '▶ Play Ambient'}</span>
            </button>

            <div className="flex items-center gap-2 rounded-[4px] bg-white/10 px-2.5 py-1.5">
              <span className="text-xs text-white/80">🔊</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-20 accent-[#146ef5] cursor-pointer"
                aria-label="Ambient volume"
              />
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded-[4px] bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25 transition-colors"
            >
              {isFullscreen ? 'Exit Fullscreen' : '⛶ Fullscreen'}
            </button>
          </div>
        </div>

        {/* Center Interactive Breathing Orb */}
        <div className="relative z-10 flex flex-col items-center justify-center py-12 px-4 text-center">
          <div className="relative flex items-center justify-center h-56 w-56">
            {/* Outer soft halo */}
            <div
              className="absolute inset-0 rounded-full bg-white/10 blur-xl"
              style={{
                transform: orbScale,
                transition: `transform ${phaseTransitionSec}s ease-in-out`,
              }}
            />
            {/* Breathing Ring */}
            <div
              className="flex h-40 w-40 flex-col items-center justify-center rounded-full border-2 border-white/50 bg-white/15 backdrop-blur-md text-white shadow-lg"
              style={{
                transform: orbScale,
                transition: `transform ${phaseTransitionSec}s ease-in-out`,
              }}
            >
              <span className="text-xs font-mono uppercase tracking-[0.15em] text-white/80">
                {phaseLabel}
              </span>
              <span className="mt-1 text-3xl font-semibold tabular-nums">
                {breathingActive ? `${phaseRemaining}s` : '●'}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={startStopBreathing}
              className="rounded-[4px] bg-[#146ef5] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1366e2] transition-colors"
            >
              {breathingActive ? 'Pause Breathing' : 'Start Guided Breathing'}
            </button>
            <span className="rounded-[4px] bg-white/10 px-3 py-2 text-xs font-mono text-white/85">
              Cycles: {cyclesCompleted}
            </span>
          </div>
        </div>

        {/* Bottom Quote Strip */}
        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 bg-black/25 backdrop-blur-sm border-t border-white/10 text-white">
          <div className="text-center sm:text-left">
            <p className="text-sm italic text-white/95">&ldquo;{currentQuote.text}&rdquo;</p>
            <p className="text-[11px] text-white/65 mt-0.5">— {currentQuote.author}</p>
          </div>
          <button
            type="button"
            onClick={nextQuote}
            className="shrink-0 rounded-[4px] bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25 transition-colors"
          >
            New Quote ↻
          </button>
        </div>
      </div>

      {/* Customizable Breathing Duration Controls */}
      <div className="rounded-[8px] border border-[#d8d8d8] bg-[#ffffff] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#080808]">
              Customize Breathing Rhythm
            </h3>
            <p className="text-xs text-[#5a5a5a]">
              Choose a preset or adjust Inhale, Hold, and Exhale durations in seconds.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {BREATH_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className="rounded-[4px] border border-[#d8d8d8] bg-[#f0f0f0] px-3 py-1.5 text-xs font-medium text-[#080808] hover:border-[#146ef5] transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Inhale (sec)', val: inhaleSec, set: setInhaleSec, min: 2, max: 10 },
            { label: 'Hold (sec)',   val: holdSec,   set: setHoldSec,   min: 0, max: 10 },
            { label: 'Exhale (sec)', val: exhaleSec, set: setExhaleSec, min: 2, max: 12 },
          ].map((ctrl) => (
            <div key={ctrl.label} className="rounded-[8px] border border-[#d8d8d8] bg-[#f0f0f0]/60 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#080808]">
                <span>{ctrl.label}</span>
                <span className="font-mono font-semibold text-[#146ef5]">{ctrl.val}s</span>
              </div>
              <input
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                value={ctrl.val}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  ctrl.set(v)
                  if (!breathingActive) setPhaseRemaining(inhaleSec)
                }}
                className="mt-3 w-full accent-[#146ef5] cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
