/**
 * poseNormalizer.js — Step 4 Core
 *
 * WHY NORMALIZE?
 * Raw MediaPipe coordinates are screen-relative [0,1].
 * Two people doing the same pose will have different coordinates
 * based on their distance from the camera and their position in frame.
 *
 * Normalization makes poses INVARIANT to:
 *   ✓ Position in frame  (by centering on hip midpoint)
 *   ✓ Distance from camera (by dividing by body height)
 *   ✗ Rotation           (handled by left/right mirroring, not rotation)
 *
 * ALGORITHM: Hip-Center Normalization
 *   1. Compute hip midpoint (anchor point)
 *   2. Compute torso height (hip→shoulder distance × 2 for full body scale)
 *   3. Subtract anchor from every keypoint (translation invariance)
 *   4. Divide by torso height (scale invariance)
 *
 * OUTPUT: normalized coordinates where:
 *   - (0, 0) = hip center
 *   - (0, -0.5) ≈ shoulder level
 *   - (0,  0.5) ≈ ankle level
 *   Units: fractions of body height
 */

/** Indices of joints used in matching (skip face, fingers, feet tips) */
export const MATCHING_JOINT_INDICES = [
  11, 12,  // left_shoulder, right_shoulder
  13, 14,  // left_elbow,    right_elbow
  15, 16,  // left_wrist,    right_wrist
  23, 24,  // left_hip,      right_hip
  25, 26,  // left_knee,     right_knee
  27, 28,  // left_ankle,    right_ankle
]

/** Human-readable names for matching joints (for feedback generation) */
export const MATCHING_JOINT_NAMES = {
  11: 'Left Shoulder',  12: 'Right Shoulder',
  13: 'Left Elbow',     14: 'Right Elbow',
  15: 'Left Wrist',     16: 'Right Wrist',
  23: 'Left Hip',       24: 'Right Hip',
  25: 'Left Knee',      26: 'Right Knee',
  27: 'Left Ankle',     28: 'Right Ankle',
}

/** Minimum visibility to include a joint in matching */
const VISIBILITY_THRESHOLD = 0.3

/**
 * normalizePose — converts raw MediaPipe landmarks to normalized pose vector
 *
 * @param {Array} landmarks - raw MediaPipe poseLandmarks (33 items)
 * @returns {{ vector: number[], joints: Object, valid: boolean, scale: number }}
 *
 *   vector: flat [x0,y0, x1,y1, ...] for MATCHING_JOINT_INDICES only
 *   joints: map of { index → {x, y, visibility} } in normalized space
 *   valid:  false if required landmarks (hips/shoulders) aren't visible
 *   scale:  the torso height used for normalization (debugging)
 */
export function normalizePose(landmarks) {
  if (!landmarks || landmarks.length < 29) {
    return { vector: [], joints: {}, valid: false, scale: 0, anchor: { x: 0, y: 0 } }
  }

  const lm = landmarks

  // ── Step 1: Compute hip anchor point ─────────────────────────────────
  const leftHip  = lm[23]
  const rightHip = lm[24]

  if (!leftHip || !rightHip) {
    return { vector: [], joints: {}, valid: false, scale: 0, anchor: { x: 0, y: 0 } }
  }

  const hipX = (leftHip.x  + rightHip.x)  / 2
  const hipY = (leftHip.y  + rightHip.y)  / 2

  // ── Step 2: Compute torso height for scale ────────────────────────────
  // We use the distance from hip midpoint to shoulder midpoint.
  // Multiplied by 2 to approximate full body height.
  //
  // Alternative: bounding box height (noisier) or hip-to-ankle (needs both)
  // Torso height is most stable since core joints are almost always visible.
  const leftShoulder  = lm[11]
  const rightShoulder = lm[12]

  let scale = 0.3 // safe fallback

  if (
    leftShoulder  && leftShoulder.visibility  > VISIBILITY_THRESHOLD &&
    rightShoulder && rightShoulder.visibility > VISIBILITY_THRESHOLD
  ) {
    const shoulderMidX = (leftShoulder.x  + rightShoulder.x)  / 2
    const shoulderMidY = (leftShoulder.y  + rightShoulder.y)  / 2

    const torsoHeight = Math.sqrt(
      Math.pow(shoulderMidX - hipX, 2) +
      Math.pow(shoulderMidY - hipY, 2)
    )

    // Guard against near-zero scale (person facing sideways / very far)
    if (torsoHeight > 0.05) scale = torsoHeight
  }

  // ── Step 3 & 4: Center and scale each matching joint ─────────────────
  const joints  = {}
  const vector  = []

  for (const idx of MATCHING_JOINT_INDICES) {
    const pt = lm[idx]

    if (!pt) {
      // Missing landmark — use zero (neutral position)
      joints[idx] = { x: 0, y: 0, visibility: 0, normalized: true }
      vector.push(0, 0)
      continue
    }

    const normX = (pt.x - hipX) / scale
    const normY = (pt.y - hipY) / scale

    joints[idx] = {
      x:          parseFloat(normX.toFixed(4)),
      y:          parseFloat(normY.toFixed(4)),
      visibility: pt.visibility,
      normalized: true,
    }

    // Weight by visibility: low-confidence joints contribute less
    // This is a soft approach — prevents poor detections tanking the score
    const weight = Math.min(1, pt.visibility / VISIBILITY_THRESHOLD)
    vector.push(normX * weight, normY * weight)
  }

  return { vector, joints, valid: true, scale, anchor: { x: hipX, y: hipY } }
}

/**
 * serializePose — converts normalized joint map to a storable object
 * Used when capturing a pose template via webcam.
 */
export function serializePose(name, normalizedResult) {
  return {
    id:        `pose_${Date.now()}`,
    name,
    vector:    normalizedResult.vector,
    joints:    normalizedResult.joints,
    capturedAt: new Date().toISOString(),
    source:    'captured',
  }
}
