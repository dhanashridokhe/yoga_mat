import { voiceCoach } from '../lib/voiceCoach'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CoachResult } from '../lib/coachCues'
import type { Landmark } from '../lib/drawPose'
import { emptyScores, POSE_CLASSES, POSE_META, type PoseClassId } from '../lib/landmarks'
import { MlPoseClassifier } from '../lib/mlClassifier'
import {
  evaluatePoseAlignment,
  PostureCorrectionTracker,
  type LivePostureProgress,
  type PostureEvaluationResult,
} from '../lib/postureEngine'
import { cameraIssueFromError, startCamera, stopCamera } from '../services/camera'
import { PoseDetector } from '../services/poseDetector'
import type { PressureSnapshot } from '../services/pressureService'

export type AppIssue =
  | 'loading'
  | 'requesting-camera'
  | 'camera-denied'
  | 'camera-missing'
  | 'camera-in-use'
  | 'camera-error'
  | 'no-person'
  | 'tracking'

export type PoseScores = Record<PoseClassId, number>

const ROLLING_BUFFER_SIZE = 8

const EMPTY_COACH: CoachResult = {
  cues: [],
  cuesMr: [],
  detailedCues: [],
  status: 'off',
  score: 0,
  matched: false,
  isSettling: false,
  settlingRemainingSec: 0,
}

export type FrozenState = {
  isFrozen: boolean
  score: number
  declaredPercentage: number
  poseId: PoseClassId | null
  declaredAt: number
}

const INITIAL_FROZEN: FrozenState = {
  isFrozen: false,
  score: 0,
  declaredPercentage: 0,
  poseId: null,
  declaredAt: 0,
}

const COUNTDOWN_DURATION_MS = 1500 // 1.5s continuous physical stillness required before declaring accuracy
const CORE_STABILITY_JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
const STABLE_MOTION_THRESHOLD = 0.018 // max normalized per-frame joint displacement considered "still"
const RESET_MOTION_THRESHOLD  = 0.045 // large movement resets stability lock

function computeBodyMotion(prev: Landmark[] | null, curr: Landmark[]): number {
  if (!prev || prev.length < 33 || curr.length < 33) return 0.05
  let sum = 0
  let count = 0
  for (const idx of CORE_STABILITY_JOINTS) {
    const a = prev[idx]
    const b = curr[idx]
    if (!a || !b) continue
    if ((a.visibility ?? 1) < 0.25 || (b.visibility ?? 1) < 0.25) continue
    sum += Math.hypot(b.x - a.x, b.y - a.y)
    count++
  }
  return count > 0 ? sum / count : 0.05
}

const INITIAL_LIVE_PROGRESS: LivePostureProgress = {
  accuracy: 0,
  recentAccuracy: 0,
  initialAccuracy: 0,
  improvementPct: 0,
  activeMistakes: [],
  correctionsCount: 0,
  correctionsHistory: [],
  accuracyHistory: [],
  topFaultsSummary: [],
}

export function usePoseClassifier(
  targetId: PoseClassId | 'auto' | null,
  matPressure?: PressureSnapshot | null,
) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const detectorRef = useRef<PoseDetector | null>(null)
  const classifierRef = useRef<MlPoseClassifier | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scoresRef = useRef<PoseScores>(emptyScores())
  const rollingBufferRef = useRef<PoseScores[]>([])
  const matPressureRef = useRef<PressureSnapshot | null | undefined>(matPressure)
  matPressureRef.current = matPressure
  const targetRef = useRef(targetId)
  targetRef.current = targetId
  const prevTargetRef = useRef(targetId)
  const rafRef = useRef(0)

  const countdownStartRef = useRef(0)
  const wasPersonDetectedRef = useRef(false)
  const postureTrackerRef = useRef(new PostureCorrectionTracker())
  const recentScoreEmaRef = useRef<number>(0)
  const prevLandmarksRef = useRef<Landmark[] | null>(null)
  const motionEmaRef = useRef<number>(0.05)
  const stableSinceRef = useRef<number>(0)
  const accuracyDeclaredRef = useRef<boolean>(false)

  const [issue, setIssue] = useState<AppIssue>('loading')
  const [running, setRunning] = useState(false)
  const [landmarks, setLandmarks] = useState<Landmark[] | null>(null)
  const [label, setLabel] = useState<PoseClassId | null>(null)
  const [confidence, setConfidence] = useState(0)
  const [scores, setScores] = useState<PoseScores>(emptyScores)
  const [guidance, setGuidance] = useState<CoachResult>(EMPTY_COACH)

  // 5-second countdown state
  const [countdownActive, setCountdownActive] = useState(false)
  const [countdownRemainingSec, setCountdownRemainingSec] = useState(0)
  const [countdownProgress, setCountdownProgress] = useState(0)

  // Posture Evaluation & Live Analytics
  const [postureEvaluation, setPostureEvaluation] = useState<PostureEvaluationResult | null>(null)
  const [liveProgress, setLiveProgress] = useState<LivePostureProgress>(INITIAL_LIVE_PROGRESS)
  const [hipSwayVelocity, setHipSwayVelocity] = useState(0)

  // FrozenState shim for backward-compat with components
  const [frozenState, setFrozenState] = useState<FrozenState>(INITIAL_FROZEN)

  const unfreeze = useCallback(() => {
    setFrozenState(INITIAL_FROZEN)
  }, [])

  const freeze = useCallback(() => {
    setFrozenState(INITIAL_FROZEN)
  }, [])

  const stop = useCallback(() => {
    voiceCoach.stopSession()
    cancelAnimationFrame(rafRef.current)
    stopCamera(streamRef.current, videoRef.current)
    streamRef.current = null
    detectorRef.current?.close()
    detectorRef.current = null
    classifierRef.current?.dispose()
    classifierRef.current = null
    scoresRef.current = emptyScores()
    rollingBufferRef.current = []
    countdownStartRef.current = 0
    wasPersonDetectedRef.current = false
    recentScoreEmaRef.current = 0
    prevLandmarksRef.current = null
    motionEmaRef.current = 0.05
    stableSinceRef.current = 0
    accuracyDeclaredRef.current = false
    postureTrackerRef.current.reset()

    setRunning(false)
    setLandmarks(null)
    setLabel(null)
    setConfidence(0)
    setScores(emptyScores())
    setGuidance(EMPTY_COACH)
    setCountdownActive(false)
    setCountdownRemainingSec(0)
    setCountdownProgress(0)
    setPostureEvaluation(null)
    setLiveProgress(INITIAL_LIVE_PROGRESS)
  }, [])

  const start = useCallback(async () => {
    stop()
    setIssue('loading')

    try {
      const clf = new MlPoseClassifier()
      const det = new PoseDetector()
      classifierRef.current = clf
      detectorRef.current = det
      await Promise.all([clf.load(), det.init()])
      if (clf.error) throw new Error(`Model load failed: ${clf.error}`)
    } catch {
      setIssue('camera-error')
      return
    }

    const video = videoRef.current
    if (!video) return
    setIssue('requesting-camera')

    try {
      streamRef.current = await startCamera(video)
    } catch (error) {
      setIssue(cameraIssueFromError(error))
      detectorRef.current?.close()
      detectorRef.current = null
      classifierRef.current?.dispose()
      classifierRef.current = null
      return
    }

    setRunning(true)
    setIssue('tracking')
    countdownStartRef.current = 0
    wasPersonDetectedRef.current = false
    postureTrackerRef.current.reset()

    const tick = () => {
      const detector = detectorRef.current
      const classifier = classifierRef.current
      const el = videoRef.current
      if (!detector || !classifier || !el) return

      const now = performance.now()

      // Handle pose selection switch — reset stability lock so new pose must stabilize first
      if (prevTargetRef.current !== targetRef.current) {
        prevTargetRef.current = targetRef.current
        countdownStartRef.current = wasPersonDetectedRef.current ? now : 0
        stableSinceRef.current = 0
        accuracyDeclaredRef.current = false
        recentScoreEmaRef.current = 0
        postureTrackerRef.current.reset()
      }

      const detected = detector.detect(el, now)

      if (!detected) {
        wasPersonDetectedRef.current = false
        countdownStartRef.current = 0
        prevLandmarksRef.current = null
        motionEmaRef.current = 0.05
        stableSinceRef.current = 0
        accuracyDeclaredRef.current = false
        recentScoreEmaRef.current = 0
        setIssue('no-person')
        setLandmarks(null)
        setLabel(null)
        setConfidence(0)
        setGuidance(EMPTY_COACH)
        setCountdownActive(false)
        setCountdownRemainingSec(0)
        setCountdownProgress(0)
        setPostureEvaluation(null)
      } else {
        // Person is detected — measure frame-to-frame body motion
        if (!wasPersonDetectedRef.current) {
          wasPersonDetectedRef.current = true
          countdownStartRef.current = now
          stableSinceRef.current = 0
          accuracyDeclaredRef.current = false
          recentScoreEmaRef.current = 0
          postureTrackerRef.current.reset()
        }

        const rawMotion = computeBodyMotion(prevLandmarksRef.current, detected.normalized)
        prevLandmarksRef.current = detected.normalized
        motionEmaRef.current = motionEmaRef.current * 0.72 + rawMotion * 0.28

        // ML classification forward pass + 8-frame rolling probability buffer
        const mlResult = classifier.classify(detected.normalized)
        rollingBufferRef.current.push(mlResult.scores)
        if (rollingBufferRef.current.length > ROLLING_BUFFER_SIZE) {
          rollingBufferRef.current.shift()
        }
        const smoothed = emptyScores()
        const bufLen = rollingBufferRef.current.length
        for (const id of POSE_CLASSES) {
          let sum = 0
          for (let i = 0; i < bufLen; i++) {
            sum += rollingBufferRef.current[i][id]
          }
          smoothed[id] = sum / bufLen
        }
        scoresRef.current = smoothed
        setHipSwayVelocity(motionEmaRef.current)

        let bestClass: PoseClassId | null = null
        let bestScore = 0
        for (const id of POSE_CLASSES) {
          if (smoothed[id] > bestScore) {
            bestScore = smoothed[id]
            bestClass = id
          }
        }
        const predicted = bestScore >= 0.22 ? bestClass : null
        const activeTarget = (targetRef.current && targetRef.current !== 'auto')
          ? targetRef.current
          : (predicted ?? bestClass ?? 'downdog')
        const targetMlProb = smoothed[activeTarget] ?? bestScore

        // Check physical stability in the pose before declaring accuracy
        if (accuracyDeclaredRef.current) {
          // If user makes a large movement (e.g., switching poses), re-enter stabilization
          if (motionEmaRef.current > RESET_MOTION_THRESHOLD) {
            accuracyDeclaredRef.current = false
            stableSinceRef.current = 0
            recentScoreEmaRef.current = 0
          }
        }

        if (!accuracyDeclaredRef.current) {
          if (motionEmaRef.current <= STABLE_MOTION_THRESHOLD && bestScore >= 0.22) {
            if (stableSinceRef.current === 0) {
              stableSinceRef.current = now
            }
          } else {
            stableSinceRef.current = 0
          }

          const stableElapsed = stableSinceRef.current > 0 ? now - stableSinceRef.current : 0
          if (stableSinceRef.current > 0 && stableElapsed >= COUNTDOWN_DURATION_MS) {
            accuracyDeclaredRef.current = true
          }
        }

        const isStabilizing = !accuracyDeclaredRef.current
        const stableElapsedMs = stableSinceRef.current > 0 ? now - stableSinceRef.current : 0
        const remainingSec = isStabilizing
          ? Math.max(1, Math.ceil((COUNTDOWN_DURATION_MS - Math.min(stableElapsedMs, COUNTDOWN_DURATION_MS)) / 1000))
          : 0
        const progress = isStabilizing
          ? Math.min(1, Math.max(0, stableElapsedMs / COUNTDOWN_DURATION_MS))
          : 1

        if (isStabilizing) {
          // ── PHASE 1: WAIT FOR PHYSICAL STILLNESS BEFORE DECLARING ACCURACY ──
          setCountdownActive(true)
          setCountdownRemainingSec(remainingSec)
          setCountdownProgress(progress)

          const isMoving = stableSinceRef.current === 0
          setIssue('tracking')
          setLandmarks(detected.normalized)
          setLabel(predicted)
          setConfidence(0) // Do not declare accuracy percentage until user is stable
          setScores(smoothed)
          setPostureEvaluation(null)

          setGuidance({
            cues: [
              isMoving
                ? `Hold ${bestClass ? POSE_META[bestClass]?.name : 'pose'} steady to measure accuracy…`
                : `Stabilizing ${bestClass ? POSE_META[bestClass]?.name : 'posture'}… hold still (${remainingSec}s)`,
            ],
            cuesMr: [
              isMoving
                ? 'आसनामध्ये स्थिर रहा, अचूकता मोजण्यासाठी हालचाल थांबवा…'
                : `मुद्रा स्थिर होत आहे… स्थिर रहा (${remainingSec} से)`,
            ],
            detailedCues: [],
            status: 'okay',
            score: 0,
            matched: false,
            isSettling: true,
            settlingRemainingSec: remainingSec,
          })
        } else {
          // ── PHASE 2: CONTINUOUS BIOMECHANICAL POSTURE CORRECTION ────────────
          setCountdownActive(false)
          setCountdownRemainingSec(0)
          setCountdownProgress(1)

          // Run rigorous anatomical angle and alignment comparison
          const evalResult = evaluatePoseAlignment(activeTarget, detected.normalized, targetMlProb)

          // Combine webcam joint-angle accuracy with live Smart Yoga Mat balance (if active)
          let combinedTargetAcc = evalResult.accuracy
          const mp = matPressureRef.current
          if (mp && mp.updatedAt > 0) {
            const leftAvg = (mp.front.fsr1 + mp.middle.fsr1 + mp.back.fsr1) / (3 * 1023) * 100
            const rightAvg = (mp.front.fsr2 + mp.middle.fsr2 + mp.back.fsr2) / (3 * 1023) * 100
            const totalLoad = leftAvg + rightAvg
            if (totalLoad > 5) {
              const leftRatio = (leftAvg / totalLoad) * 100
              const rightRatio = (rightAvg / totalLoad) * 100
              const matBalanceScore = Math.max(0, Math.min(100, 100 - Math.abs(leftRatio - rightRatio) * 1.4))
              combinedTargetAcc = evalResult.accuracy * 0.80 + matBalanceScore * 0.20
            }
          }

          // Smooth score with light EMA (0.35) for crisp, stable responsiveness
          if (recentScoreEmaRef.current === 0) {
            recentScoreEmaRef.current = combinedTargetAcc
          } else {
            recentScoreEmaRef.current =
              recentScoreEmaRef.current * 0.65 + combinedTargetAcc * 0.35
          }
          const dynamicAccuracy = Math.round(recentScoreEmaRef.current)

          // Update real-time mistake & correction tracker
          postureTrackerRef.current.update(evalResult, now)
          const liveReport = postureTrackerRef.current.getLiveReport(dynamicAccuracy)

          setIssue('tracking')
          setLandmarks(detected.normalized)
          setLabel(predicted)
          setConfidence(dynamicAccuracy / 100)
          setScores(smoothed)
          setPostureEvaluation(evalResult)
          setLiveProgress(liveReport)

          // Direct specific correction cues (English & Marathi) with exact joint degrees
          const activeCues =
            evalResult.faults.length > 0
              ? evalResult.faults.map((f) => `${f.jointNameEn}: ${f.en}`)
              : evalResult.warnings.length > 0
                ? evalResult.warnings.map((w) => `${w.jointNameEn}: ${w.en}`)
                : [evalResult.primaryCueEn]

          const activeCuesMr =
            evalResult.faults.length > 0
              ? evalResult.faults.map((f) => `${f.jointNameMr}: ${f.mr}`)
              : evalResult.warnings.length > 0
                ? evalResult.warnings.map((w) => `${w.jointNameMr}: ${w.mr}`)
                : [evalResult.primaryCueMr]

          const displayDetailed =
            evalResult.faults.length > 0
              ? evalResult.faults
              : evalResult.warnings.slice(0, 2)

          setGuidance({
            cues: activeCues,
            cuesMr: activeCuesMr,
            detailedCues: displayDetailed,
            status: evalResult.status,
            score: dynamicAccuracy / 100,
            matched: evalResult.isMatched,
            isSettling: false,
            settlingRemainingSec: 0,
          })
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
  }, [stop])

  useEffect(() => {
    void start()
    return () => stop()
  }, [start, stop])

  return {
    videoRef,
    issue,
    running,
    landmarks,
    label,
    confidence,
    scores,
    guidance,
    countdownActive,
    countdownRemainingSec,
    countdownProgress,
    postureEvaluation,
    liveProgress,
    hipSwayVelocity,
    postureTracker: postureTrackerRef.current,
    frozenState,
    unfreeze,
    freeze,
    start,
    stop,
  }
}
