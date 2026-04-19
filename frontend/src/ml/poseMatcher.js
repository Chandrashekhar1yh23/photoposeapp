/**
 * poseMatcher.js — Step 5: Pose Matching Engine
 *
 * ALGORITHM: Cosine Similarity
 *
 * Why cosine similarity instead of Euclidean distance?
 *
 *   Euclidean: measures raw distance. If one person is taller,
 *   their arms extend further in normalized space — false mismatch.
 *
 *   Cosine: measures the ANGLE between two vectors, ignoring magnitude.
 *   Two poses have the same "direction" (shape) even if one is
 *   slightly larger. More robust for body pose comparison.
 *
 *   score = dot(A, B) / (|A| × |B|)
 *   Range: [-1, 1] → we map to [0, 100]%
 *
 * ADDITIONAL: Per-joint Euclidean distance for feedback
 *   We use joint-level Euclidean distance to identify which specific
 *   joints are most misaligned — powers the "Raise your left arm" hints.
 */

import { MATCHING_JOINT_NAMES } from './poseNormalizer'

// Threshold below which we call a joint "mismatched" (in normalized units)
const MISMATCH_THRESHOLD = 0.18

/**
 * cosineSimilarity — computes similarity between two flat vectors
 *
 * @param {number[]} vecA
 * @param {number[]} vecB
 * @returns {number} value in [-1, 1], higher is more similar
 */
function cosineSimilarity(vecA, vecB) {
  if (vecA.length !== vecB.length || vecA.length === 0) return 0

  let dot  = 0
  let magA = 0
  let magB = 0

  for (let i = 0; i < vecA.length; i++) {
    dot  += vecA[i] * vecB[i]
    magA += vecA[i] * vecA[i]
    magB += vecB[i] * vecB[i]
  }

  const denom = Math.sqrt(magA) * Math.sqrt(magB)
  if (denom < 1e-8) return 0  // guard zero-division

  return dot / denom
}

/**
 * matchPose — main entry point for Phase 2 matching
 *
 * @param {number[]} userVector     — from normalizePose(userLandmarks).vector
 * @param {number[]} templateVector — from stored pose template
 * @param {Object}   userJoints     — normalized joint map for feedback
 * @param {Object}   templateJoints — template joint map for feedback
 * @returns {{ score, grade, feedback, jointScores }}
 *
 *   score:       0–100 (integer)
 *   grade:       'Excellent' | 'Good' | 'Fair' | 'Keep Trying'
 *   feedback:    string[] — actionable hints e.g. "Raise your left wrist"
 *   jointScores: { index → { distance, matched } } — per joint detail
 */
export function matchPose(userVector, templateVector, userJoints = {}, templateJoints = {}) {
  if (!userVector.length || !templateVector.length) {
    return { score: 0, grade: 'No Pose', feedback: ['Stand in frame to start matching'], jointScores: {} }
  }

  // ── 1. Overall cosine similarity → score ─────────────────────────────
  const cosine = cosineSimilarity(userVector, templateVector)

  // Map cosine [-1,1] to score [0,100]
  // In practice, body poses are never exactly opposite so cosine rarely
  // goes below ~0.5. We apply a minimum floor of 0 for clean display.
  const rawScore = ((cosine + 1) / 2) * 100
  const score = Math.max(0, Math.min(100, Math.round(rawScore)))

  // ── 2. Grade ──────────────────────────────────────────────────────────
  const grade =
    score >= 85 ? 'Excellent' :
    score >= 65 ? 'Good'      :
    score >= 40 ? 'Fair'      :
    'Keep Trying'

  // ── 3. Per-joint analysis for feedback ───────────────────────────────
  const jointScores = {}
  const feedback    = []

  const jointIndices = Object.keys(userJoints).map(Number)

  for (const idx of jointIndices) {
    const u = userJoints[idx]
    const t = templateJoints[idx]

    if (!u || !t) continue

    // Euclidean distance in normalized space
    const dist = Math.sqrt(
      Math.pow(u.x - t.x, 2) +
      Math.pow(u.y - t.y, 2)
    )

    const matched = dist < MISMATCH_THRESHOLD
    jointScores[idx] = { distance: parseFloat(dist.toFixed(3)), matched }

    // ── Generate directional feedback ──────────────────────────────
    if (!matched && feedback.length < 3) {
      const name = MATCHING_JOINT_NAMES[idx] || `Joint ${idx}`
      const hint = generateJointHint(name, u, t)
      if (hint) feedback.push(hint)
    }
  }

  // If score is high but no mismatch detected yet, give positive feedback
  if (feedback.length === 0) {
    if (score >= 85) feedback.push('🎯 Perfect! Hold this pose!')
    else if (score >= 65) feedback.push('👍 Looking good, fine-tune your position')
    else feedback.push('📐 Adjust your pose to match the guide')
  }

  return { score, grade, feedback, jointScores }
}

/**
 * generateJointHint — produces a human-readable correction hint
 *
 * We compare the DIRECTION of the offset (user vs template) and
 * generate a natural language instruction.
 *
 * Coordinate system reminder:
 *   x: positive = right in normalized space (but camera is mirrored!)
 *   y: positive = downward (screen y-axis)
 *   So y < 0 = above hips, y > 0 = below hips
 */
function generateJointHint(jointName, user, template) {
  const dx = template.x - user.x  // positive = user needs to move right
  const dy = template.y - user.y  // positive = user needs to move down

  const absX = Math.abs(dx)
  const absY = Math.abs(dy)

  // Only give horizontal OR vertical hint, whichever is bigger
  if (absX < 0.05 && absY < 0.05) return null  // close enough

  if (absY > absX) {
    // Vertical correction
    if (dy < -0.05) return `⬆️ Raise your ${jointName.toLowerCase()}`
    if (dy >  0.05) return `⬇️ Lower your ${jointName.toLowerCase()}`
  } else {
    // Horizontal correction
    // Note: since video is mirrored, "right" in landmark space = user's LEFT
    if (dx > 0.05) return `➡️ Move your ${jointName.toLowerCase()} out`
    if (dx < -0.05) return `⬅️ Bring your ${jointName.toLowerCase()} in`
  }

  return null
}

/**
 * scoreToColor — returns a CSS color string for the given score
 * Used by MatchScoreRing to show red→yellow→green gradient
 */
export function scoreToColor(score) {
  if (score >= 85) return '#10B981'  // green — excellent
  if (score >= 65) return '#F59E0B'  // amber — good
  if (score >= 40) return '#EF4444'  // red   — needs work
  return '#6B7280'                    // gray  — no pose / very low
}
