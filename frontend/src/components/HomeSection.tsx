import { useState } from 'react'
import { POSE_CLASSES, POSE_META, POSE_IMAGES, type PoseClassId } from '../lib/landmarks'

interface HomeSectionProps {
  onStartSession: (poseId?: PoseClassId) => void
  onNavigateTab: (tab: 'camera' | 'pressure' | 'poses' | 'history' | 'settings') => void
  heroImageSrc?: string
}

const POSE_THUMBS: Record<PoseClassId, string> = POSE_IMAGES

export function HomeSection({
  onStartSession,
  onNavigateTab,
  heroImageSrc = '/images/yogaimage.jpg',
}: HomeSectionProps) {
  const [imageError, setImageError] = useState(false)

  const scrollToFeatures = () => {
    const el = document.getElementById('features-section')
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="w-full flex flex-col bg-[#ffffff] text-[#080808]">

      {/* ── 1. PURE WHITE TYPOGRAPHIC HERO ───────────────────────────────── */}
      <section className="w-full bg-[#ffffff] pt-16 pb-20 sm:pt-24 sm:pb-20">
        <div className="w-full px-4 sm:px-6 lg:px-10 text-center flex flex-col items-center">
          {/* Eyebrow Label */}
          <span className="mb-4 text-[13px] font-medium uppercase tracking-[0.1em] text-[#5a5a5a]">
            SmartYoga AI · Studio Platform
          </span>

          {/* Monumental Display Headline (56-72px, weight 600, -0.01em) */}
          <h1 className="font-wf-display max-w-4xl text-4xl sm:text-[56px] lg:text-[72px] leading-[1.02] tracking-[-0.01em] text-[#080808]">
            Precision yoga coaching.
            <br />
            Driven by biomechanics.
          </h1>

          {/* Subtext */}
          <p className="mt-6 max-w-[560px] text-lg sm:text-[20px] text-[#5a5a5a] leading-[1.5] font-normal">
            Practice yoga safely from home with instant posture guidance, live mat balance feedback, and hands-free voice coaching to improve your alignment every day.
          </p>

          {/* Primary CTA (4px sharp radius #146ef5) + Ghost Link */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => onStartSession()}
              className="inline-flex items-center gap-2 rounded-[4px] bg-[#146ef5] px-5 py-3 text-[14px] font-medium text-[#ffffff] transition-colors hover:bg-[#1366e2]"
            >
              <span>Start Yoga Session</span>
            </button>

            <button
              type="button"
              onClick={scrollToFeatures}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#080808] hover:underline"
            >
              <span>Explore Features</span>
              <span>→</span>
            </button>
          </div>

          {/* 3-Column Feature Choice Row (Webflow Feature Card Light) */}
          <div className="mt-14 grid w-full gap-4 md:grid-cols-3 text-left">
            <div
              onClick={() => onNavigateTab('camera')}
              className="group cursor-pointer rounded-[8px] border border-[#d8d8d8] bg-[#ffffff] p-6 transition-shadow duration-200 wf-card-hover"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-[16px] font-semibold text-[#080808]">
                    Live Vision Coach
                  </h3>
                  <span className="rounded-[4px] bg-[#146ef5] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#ffffff]">
                    NEW
                  </span>
                </div>
                <span className="text-[#5a5a5a] transition-transform group-hover:translate-x-1">→</span>
              </div>
              <p className="mt-2 text-[14px] text-[#5a5a5a] leading-[1.5]">
                33-point 3D skeleton tracking with 5-second calibration and real-time joint angle corrections.
              </p>
            </div>

            <div
              onClick={() => onNavigateTab('pressure')}
              className="group cursor-pointer rounded-[8px] border border-[#d8d8d8] bg-[#ffffff] p-6 transition-shadow duration-200 wf-card-hover"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold text-[#080808]">
                  6-Zone Smart Mat
                </h3>
                <span className="text-[#5a5a5a] transition-transform group-hover:translate-x-1">→</span>
              </div>
              <p className="mt-2 text-[14px] text-[#5a5a5a] leading-[1.5]">
                Live ESP32 FSR pressure distribution synced via Firebase Realtime Database for L/R balance.
              </p>
            </div>

            <div
              onClick={() => onNavigateTab('settings')}
              className="group cursor-pointer rounded-[8px] border border-[#d8d8d8] bg-[#ffffff] p-6 transition-shadow duration-200 wf-card-hover"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold text-[#080808]">
                  Bilingual Voice Coach
                </h3>
                <span className="text-[#5a5a5a] transition-transform group-hover:translate-x-1">→</span>
              </div>
              <p className="mt-2 text-[14px] text-[#5a5a5a] leading-[1.5]">
                Hands-free posture guidance spoken aloud in English and मराठी during live practice.
              </p>
            </div>
          </div>

          {/* ── 2. BROWSER-FRAME PRODUCT MOCKUP ───────────────────────────── */}
          <div className="mt-14 w-full animate-hero-reveal">
            <div className="overflow-hidden rounded-[8px] border border-[#d8d8d8] bg-[#ffffff] wf-shadow-xl">
              {/* 28px Browser Chrome Top Bar */}
              <div className="flex h-7 items-center justify-between border-b border-[#d8d8d8] bg-[#f0f0f0] px-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#ff5f56]" />
                  <span className="h-2 w-2 rounded-full bg-[#ffbd2e]" />
                  <span className="h-2 w-2 rounded-full bg-[#27c93f]" />
                </div>
                <div className="rounded-[4px] bg-[#ffffff] px-4 py-0.5 font-mono text-[11px] text-[#5a5a5a] border border-[#d8d8d8]">
                  smartyoga.ai/studio
                </div>
                <div className="w-10" />
              </div>

              {/* Content Frame */}
              <div className="relative aspect-[16/10] sm:aspect-[16/9] md:aspect-[21/9] w-full max-h-[540px] overflow-hidden bg-[#171717]">
                {heroImageSrc && !imageError ? (
                  <img
                    src={heroImageSrc}
                    alt="SmartYoga AI Studio Posture Tracking"
                    className="h-full w-full object-cover object-center"
                    loading="eager"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm text-[#bdbdbd]">
                    SmartYoga AI Studio Viewport
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. SPLIT FEATURE ARCHITECTURE SECTION (80px gap) ───────────────── */}
      <section id="features-section" className="w-full bg-[#ffffff] py-20">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-2 items-start">
            {/* Left Column */}
            <div>
              <span className="text-[13px] font-medium uppercase tracking-[0.1em] text-[#5a5a5a]">
                Intelligent Architecture
              </span>
              <h2 className="font-wf-display mt-4 text-3xl sm:text-[40px] leading-[1.08] tracking-[-0.01em] text-[#080808]">
                Engineered for absolute posture fidelity.
              </h2>
              <p className="mt-4 text-[16px] text-[#5a5a5a] leading-[1.6] max-w-lg">
                Every millimeter of skeletal movement and gram of mat pressure is computed client-side in real time to guide your practice safely.
              </p>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onNavigateTab('camera')}
                  className="rounded-[4px] bg-[#146ef5] px-4 py-2.5 text-[14px] font-medium text-[#ffffff] hover:bg-[#1366e2] transition-colors"
                >
                  Open Vision Cockpit
                </button>
              </div>
            </div>

            {/* Right Column: Webflow Feature List Items */}
            <div className="border-t border-[#d8d8d8]">
              {[
                {
                  title: 'Sub-Millisecond 3D Skeleton Tracking (158-Dim MLP)',
                  desc: '33 spatial landmarks + 16 3D joint angles + 10 distance ratios at 437 FPS.',
                  action: () => onNavigateTab('camera'),
                },
                {
                  title: '6-Zone IoT Smart Mat Pressure Matrix (ESP32 + Firebase)',
                  desc: 'Forefoot, midfoot, and heel FSR telemetry across left and right tracks.',
                  action: () => onNavigateTab('pressure'),
                },
                {
                  title: 'Hands-Free Bilingual Voice Coach (English & मराठी)',
                  desc: 'Spoken alignment cues, settlement countdowns, and pose confirmations.',
                  action: () => onNavigateTab('settings'),
                },
                {
                  title: 'Longitudinal Progress & Biomechanical Reports',
                  desc: 'Session journaling with joint deviations, hold stability, and trend charts.',
                  action: () => onNavigateTab('history'),
                },
              ].map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={item.action}
                  className="group flex w-full items-center justify-between border-b border-[#d8d8d8] py-4 text-left"
                >
                  <div className="pr-4">
                    <p className="text-[16px] font-medium text-[#080808]">{item.title}</p>
                    <p className="mt-0.5 text-[14px] text-[#5a5a5a]">{item.desc}</p>
                  </div>
                  <span className="text-[#5a5a5a] transition-transform duration-200 group-hover:translate-x-1">
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. ASANA LIBRARY PREVIEW (Mist #f0f0f0 Alternating Band) ──────── */}
      <section className="w-full bg-[#f0f0f0] py-20 border-t border-[#d8d8d8]">
        <div className="w-full px-4 sm:px-6 lg:px-10 space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <span className="text-[13px] font-medium uppercase tracking-[0.1em] text-[#5a5a5a]">
                Classical Curriculum
              </span>
              <h2 className="font-wf-display mt-3 text-3xl sm:text-[32px] leading-[1.2] text-[#080808]">
                Supported Asana Library
              </h2>
              <p className="mt-2 text-[16px] text-[#5a5a5a]">
                Pre-trained multi-angle computer vision models calibrated for 9 traditional postures.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('poses')}
              className="inline-flex items-center gap-2 rounded-[4px] border border-[#d8d8d8] bg-[#ffffff] px-4 py-2.5 text-[14px] font-medium text-[#080808] hover:border-[#080808] transition-colors self-start sm:self-auto"
            >
              <span>View All Asanas</span>
              <span>→</span>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {POSE_CLASSES.map((id) => {
              const meta = POSE_META[id]
              const thumb = POSE_THUMBS[id]
              return (
                <div
                  key={id}
                  className="group flex flex-col overflow-hidden rounded-[8px] border border-[#d8d8d8] bg-[#ffffff] transition-shadow duration-200 wf-card-hover"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-[#f0f0f0]">
                    <img
                      src={thumb}
                      alt={meta.name}
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.08em] text-[#5a5a5a]">
                        <span>{meta.group}</span>
                        <span>AI Calibrated</span>
                      </div>
                      <h4 className="mt-2 text-[18px] font-semibold text-[#080808]">
                        {meta.name}
                      </h4>
                      <p className="mt-0.5 text-[14px] text-[#5a5a5a]">
                        {meta.sanskrit}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onStartSession(id)}
                      className="mt-5 w-full rounded-[4px] border border-[#d8d8d8] bg-[#ffffff] py-2.5 text-[14px] font-medium text-[#080808] transition-colors hover:border-[#146ef5] hover:bg-[#146ef5] hover:text-[#ffffff]"
                    >
                      Practice {meta.name}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── 5. ONYX FOOTER BAND (#171717) ────────────────────────────────── */}
      <footer className="w-full bg-[#171717] py-12 text-[#bdbdbd]">
        <div className="w-full px-4 sm:px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px]">
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-[#ffffff]">SmartYoga AI</span>
            <span>·</span>
            <span>Precision Posture &amp; Mat Intelligence</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
