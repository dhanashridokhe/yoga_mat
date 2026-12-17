import { useEffect, useMemo, useState } from 'react'
import { POSE_CLASSES, POSE_META } from '../lib/landmarks'
import type { SessionSummaryData } from '../types/session'

interface YogaJourneyProps {
  sessions: SessionSummaryData[]
  onStartPractice: () => void
}

interface AchievementDef {
  id: string
  title: string
  description: string
  icon: string
  milestoneLabel: string
  current: number
  target: number
  unit: string
  unlocked: boolean
}

const SEEN_BADGES_KEY = 'smartyoga_unlocked_badges_v1'

/** Compute genuine consecutive calendar day streak ending on the most recent session day (or today/yesterday) */
function computeStreakDays(sessions: SessionSummaryData[]): number {
  if (sessions.length === 0) return 0
  const dayKeys = Array.from(
    new Set(
      sessions.map((s) => {
        const d = new Date(s.timestamp)
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      }),
    ),
  ).sort((a, b) => b.localeCompare(a))

  if (dayKeys.length === 0) return 0

  let streak = 1
  for (let i = 0; i < dayKeys.length - 1; i++) {
    const curr = new Date(dayKeys[i] + 'T00:00:00')
    const next = new Date(dayKeys[i + 1] + 'T00:00:00')
    const diffDays = Math.round((curr.getTime() - next.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays === 1) {
      streak++
    } else {
      break
    }
  }
  return streak
}

export function YogaJourney({ sessions, onStartPractice }: YogaJourneyProps) {
  const [newlyUnlockedIds, setNewlyUnlockedIds] = useState<string[]>([])
  const [celebratingId, setCelebratingId] = useState<string | null>(null)

  const stats = useMemo(() => {
    const totalSessions = sessions.length
    const totalMinutes = Math.round(sessions.reduce((acc, s) => acc + (s.durationSec || 0), 0) / 60)
    const uniquePoses = new Set(sessions.map((s) => s.poseId)).size
    const streakDays = computeStreakDays(sessions)
    const bestScore = sessions.reduce((max, s) => Math.max(max, s.combinedScore || 0), 0)
    const bestMatScore = sessions.reduce((max, s) => Math.max(max, s.matBalanceScore || 0), 0)

    return {
      totalSessions,
      totalMinutes,
      uniquePoses,
      streakDays,
      bestScore,
      bestMatScore,
    }
  }, [sessions])

  const achievements: AchievementDef[] = useMemo(
    () => [
      {
        id: 'first_session',
        title: 'First Session',
        description: 'Complete and save your very first AI-guided yoga practice session.',
        icon: '🌱',
        milestoneLabel: 'Milestone 01',
        current: Math.min(1, stats.totalSessions),
        target: 1,
        unit: 'session',
        unlocked: stats.totalSessions >= 1,
      },
      {
        id: 'yoga_explorer',
        title: 'Yoga Explorer',
        description: 'Practice at least 3 different classical asanas from the curriculum.',
        icon: '🧭',
        milestoneLabel: 'Milestone 02',
        current: Math.min(3, stats.uniquePoses),
        target: 3,
        unit: 'poses',
        unlocked: stats.uniquePoses >= 3,
      },
      {
        id: 'five_day_streak',
        title: '5-Day Streak',
        description: 'Build a consistent daily habit by practicing 5 consecutive calendar days.',
        icon: '🔥',
        milestoneLabel: 'Milestone 03',
        current: Math.min(5, stats.streakDays),
        target: 5,
        unit: 'days',
        unlocked: stats.streakDays >= 5,
      },
      {
        id: 'precision_form',
        title: 'Precision Form',
        description: 'Achieve 85% or higher combined alignment score in a saved session.',
        icon: '🎯',
        milestoneLabel: 'Milestone 04',
        current: Math.min(85, stats.bestScore),
        target: 85,
        unit: '% score',
        unlocked: stats.bestScore >= 85,
      },
      {
        id: 'mat_equilibrium',
        title: 'Mat Equilibrium',
        description: 'Demonstrate 85%+ bilateral weight balance on the smart pressure mat.',
        icon: '⚖️',
        milestoneLabel: 'Milestone 05',
        current: Math.min(85, stats.bestMatScore),
        target: 85,
        unit: '% balance',
        unlocked: stats.bestMatScore >= 85,
      },
      {
        id: 'zen_master',
        title: 'Zen Master',
        description: 'Complete 10 saved sessions with at least 30 total minutes on the mat.',
        icon: '🪷',
        milestoneLabel: 'Milestone 06',
        current: Math.min(10, stats.totalSessions),
        target: 10,
        unit: 'sessions',
        unlocked: stats.totalSessions >= 10 && stats.totalMinutes >= 30,
      },
    ],
    [stats],
  )

  // Detect newly unlocked badges against localStorage (never fabricate unlocked state)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SEEN_BADGES_KEY)
      const seen: string[] = raw ? JSON.parse(raw) : []
      const currentlyUnlocked = achievements.filter((a) => a.unlocked).map((a) => a.id)
      const fresh = currentlyUnlocked.filter((id) => !seen.includes(id))

      if (fresh.length > 0) {
        setNewlyUnlockedIds(fresh)
        setCelebratingId(fresh[0])
        localStorage.setItem(SEEN_BADGES_KEY, JSON.stringify(Array.from(new Set([...seen, ...currentlyUnlocked]))))
      } else {
        // Keep localStorage synced with actual unlocked badges if sessions were deleted
        localStorage.setItem(SEEN_BADGES_KEY, JSON.stringify(currentlyUnlocked))
      }
    } catch {
      // Ignore storage errors
    }
  }, [achievements])

  const unlockedCount = achievements.filter((a) => a.unlocked).length

  // Chronological real session milestones for the journey timeline
  const timelineEvents = useMemo(() => {
    const sorted = [...sessions].sort((a, b) => a.timestamp - b.timestamp)
    return sorted.slice(-6).reverse().map((s) => ({
      id: s.id,
      date: new Date(s.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      poseName: POSE_META[s.poseId]?.name ?? s.poseName,
      score: s.combinedScore,
      durationSec: s.durationSec,
    }))
  }, [sessions])

  return (
    <div className="w-full px-4 sm:px-6 lg:px-10 py-12 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#d8d8d8] pb-6">
        <div>
          <span className="text-[13px] font-medium uppercase tracking-[0.1em] text-[#5a5a5a]">
            Gamified Milestones
          </span>
          <h2 className="font-wf-display mt-1 text-2xl sm:text-3xl text-[#080808]">
            Yoga Journey
          </h2>
          <p className="mt-1 text-sm text-[#5a5a5a]">
            Collectible achievements earned directly from your genuine saved practice sessions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-[4px] border border-[#d8d8d8] bg-[#f0f0f0] px-4 py-2 text-xs font-mono text-[#080808]">
            Badges Unlocked: <strong className="text-[#146ef5]">{unlockedCount} / {achievements.length}</strong>
          </div>
          <button
            type="button"
            onClick={onStartPractice}
            className="rounded-[4px] bg-[#146ef5] px-4 py-2 text-xs font-medium text-white hover:bg-[#1366e2] transition-colors"
          >
            Practice Now
          </button>
        </div>
      </div>

      {/* Celebration Banner if a badge was newly unlocked */}
      {celebratingId && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-[8px] border border-[#146ef5] bg-[#146ef5]/10 p-5 animate-hero-reveal">
          <div className="flex items-center gap-3">
            <span className="text-3xl animate-bounce">
              {achievements.find((a) => a.id === celebratingId)?.icon ?? '🏆'}
            </span>
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.08em] text-[#146ef5] font-semibold">
                Achievement Unlocked!
              </p>
              <p className="text-base font-semibold text-[#080808]">
                {achievements.find((a) => a.id === celebratingId)?.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCelebratingId(null)}
            className="rounded-[4px] border border-[#d8d8d8] bg-[#ffffff] px-3 py-1.5 text-xs font-medium text-[#080808] hover:bg-[#f0f0f0]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Real Stats Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Saved Sessions', value: `${stats.totalSessions}`, sub: 'Completed practices' },
          { label: 'Current Streak', value: `${stats.streakDays}d`, sub: 'Consecutive days' },
          { label: 'Asanas Explored', value: `${stats.uniquePoses} / ${POSE_CLASSES.length}`, sub: 'Unique poses practiced' },
          { label: 'Total Mat Time', value: `${stats.totalMinutes} min`, sub: 'Mindful practice' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-[8px] border border-[#d8d8d8] bg-[#ffffff] p-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#5a5a5a]">{stat.label}</p>
            <p className="mt-2 text-2xl font-semibold text-[#080808] tabular-nums">{stat.value}</p>
            <p className="mt-1 text-xs text-[#5a5a5a]">{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Achievement Gallery Grid */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-[#080808]">Achievement Gallery</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((badge) => {
            const pct = Math.min(100, Math.round((badge.current / badge.target) * 100))
            const isFresh = newlyUnlockedIds.includes(badge.id)

            return (
              <div
                key={badge.id}
                onClick={() => {
                  if (badge.unlocked) setCelebratingId(badge.id)
                }}
                className={`relative flex flex-col justify-between rounded-[8px] border p-6 transition-all duration-300 wf-card-hover ${
                  badge.unlocked
                    ? 'cursor-pointer border-[#146ef5] bg-[#ffffff]'
                    : 'border-[#d8d8d8] bg-[#f0f0f0]/60 opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-[8px] border text-2xl transition-transform duration-300 ${
                        badge.unlocked
                          ? 'border-[#146ef5]/40 bg-[#146ef5]/10 scale-100'
                          : 'border-[#d8d8d8] bg-[#ffffff] grayscale'
                      } ${isFresh ? 'animate-bounce' : ''}`}
                    >
                      {badge.icon}
                    </div>
                    <span
                      className={`rounded-[4px] px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.08em] ${
                        badge.unlocked
                          ? 'bg-[#146ef5] text-white'
                          : 'bg-[#d8d8d8] text-[#5a5a5a]'
                      }`}
                    >
                      {badge.unlocked ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>

                  <p className="mt-4 text-[11px] font-mono uppercase tracking-[0.08em] text-[#5a5a5a]">
                    {badge.milestoneLabel}
                  </p>
                  <h4 className="mt-1 text-base font-semibold text-[#080808]">{badge.title}</h4>
                  <p className="mt-1.5 text-xs text-[#5a5a5a] leading-relaxed">{badge.description}</p>
                </div>

                {/* Progress Bar */}
                <div className="mt-5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#5a5a5a]">Progress</span>
                    <span className="font-semibold text-[#080808]">
                      {badge.current} / {badge.target} {badge.unit}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-[4px] bg-[#d8d8d8]">
                    <div
                      className={`h-full rounded-[4px] transition-all duration-500 ${
                        badge.unlocked ? 'bg-[#146ef5]' : 'bg-[#5a5a5a]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Journey Timeline */}
      <div className="rounded-[8px] border border-[#d8d8d8] bg-[#ffffff] p-6 sm:p-8 space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-[#080808]">Journey Timeline</h3>
          <p className="text-xs text-[#5a5a5a]">
            Your recent genuine practice milestones recorded from saved sessions.
          </p>
        </div>

        {timelineEvents.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[#d8d8d8] bg-[#f0f0f0]/50 p-8 text-center">
            <p className="text-sm font-medium text-[#080808]">Your timeline begins with your first session</p>
            <p className="mt-1 text-xs text-[#5a5a5a]">
              Complete and save a session in Live Yoga Coach to unlock your First Session badge and populate your timeline.
            </p>
            <button
              type="button"
              onClick={onStartPractice}
              className="mt-4 rounded-[4px] bg-[#146ef5] px-4 py-2 text-xs font-medium text-white hover:bg-[#1366e2]"
            >
              Start First Session
            </button>
          </div>
        ) : (
          <div className="relative border-l-2 border-[#d8d8d8] pl-6 space-y-6">
            {timelineEvents.map((ev) => (
              <div key={ev.id} className="relative">
                <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-[#ffffff] bg-[#146ef5]" />
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 rounded-[8px] border border-[#d8d8d8] bg-[#f0f0f0]/50 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[#080808]">{ev.poseName}</p>
                    <p className="text-xs text-[#5a5a5a]">{ev.date} · {ev.durationSec}s practice</p>
                  </div>
                  <span className="inline-flex items-center rounded-[4px] bg-[#ffffff] border border-[#d8d8d8] px-2.5 py-1 text-xs font-mono font-semibold text-[#146ef5] self-start sm:self-auto">
                    Score: {ev.score}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
