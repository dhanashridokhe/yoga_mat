import type { DetailedCue } from './coachCues'

export interface DynamicFeedbackInput {
  poseName: string
  scorePct: number
  matched: boolean
  improvementPct: number
  topFault?: DetailedCue
  hipSwayVelocity: number
  matActive: boolean
  matLeftPct: number
  matRightPct: number
}

export interface DynamicCueOutput {
  en: string
  mr: string
  signature: string
}

/**
 * Generates concise, 1-sentence dynamic coaching instructions directly from
 * live kinematic joint errors, balance/sway telemetry, and progress deltas.
 * Zero hardcoded per-pose script templates.
 */
export function buildDynamicKinematicCue(input: DynamicFeedbackInput): DynamicCueOutput | null {
  const {
    poseName,
    scorePct,
    matched,
    improvementPct,
    topFault,
    hipSwayVelocity,
    matActive,
    matLeftPct,
    matRightPct,
  } = input

  // 1. Progress delta encouragement: if user is actively improving, encourage instead of nagging
  if (improvementPct >= 5 && scorePct >= 60 && !matched) {
    return {
      en: `Nice adjustment in ${poseName}, your alignment improved by ${Math.round(improvementPct)} percent.`,
      mr: `${poseName} मध्ये छान सुधारणा झाली आहे, तुमची अचूकता ${Math.round(improvementPct)} टक्क्यांनी वाढली आहे.`,
      signature: `progress-${Math.floor(scorePct / 5)}`,
    }
  }

  // 2. Balance stability / sway velocity from webcam hip jitter + mat pressure shifts
  if (hipSwayVelocity > 0.022) {
    return {
      en: 'Steady your hips and engage your core to reduce side-to-side sway.',
      mr: 'कंबर स्थिर ठेवा आणि शरीर डोलणे कमी करण्यासाठी पोट घट्ट करा.',
      signature: 'sway-high',
    }
  }

  if (matActive && Math.abs(matLeftPct - matRightPct) >= 18) {
    const heavierSide = matLeftPct > matRightPct ? 'left' : 'right'
    const targetSideEn = heavierSide === 'left' ? 'right' : 'left'
    const targetSideMr = targetSideEn === 'left' ? 'डाव्या' : 'उजव्या'
    return {
      en: `Shift slightly more weight toward your ${targetSideEn} foot to center your mat balance.`,
      mr: `समतोल साधण्यासाठी थोडे अधिक वजन ${targetSideMr} पायावर घ्या.`,
      signature: `mat-shift-${targetSideEn}`,
    }
  }

  // 3. Signed directional joint error with exact degree deviation
  if (topFault) {
    const cleanEn = topFault.en.replace(/\s*\(.*?\)\s*/g, '').trim().replace(/\.$/, '')
    const cleanMr = topFault.mr.replace(/\s*\(.*?\)\s*/g, '').trim().replace(/\.$/, '')
    const degMatch = topFault.en.match(/(\d+)\s*°/)
    const deg = degMatch ? Number(degMatch[1]) : 0
    const degPhrase = deg > 0 ? ` by about ${deg} degrees` : ''
    const degPhraseMr = deg > 0 ? ` सुमारे ${deg} अंशांनी` : ''

    return {
      en: `${cleanEn}${degPhrase}.`,
      mr: `${cleanMr}${degPhraseMr}.`,
      signature: `fault-${topFault.id}-${Math.round(deg / 5)}`,
    }
  }

  // 4. Matched / well-aligned steady state
  if (matched) {
    return {
      en: `Strong ${poseName} alignment at ${scorePct} percent, hold steady and breathe evenly.`,
      mr: `${poseName} मुद्रा ${scorePct} टक्के अचूक आहे, शांत श्वास घेत स्थिर रहा.`,
      signature: `matched-${poseName}`,
    }
  }

  return null
}
