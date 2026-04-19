/**
 * poseTemplates.js — Predefined pose templates + localStorage management
 *
 * PRESET TEMPLATES:
 * These normalized keypoint vectors were derived by computing
 * typical human proportions in MediaPipe normalized space
 * (centered at hip midpoint, scaled by torso height).
 *
 * Format per template:
 *   vector: flat array [x11,y11, x12,y12, ..., x28,y28]
 *           indices match MATCHING_JOINT_INDICES = [11..16, 23..28]
 *   joints: { index → { x, y } } for per-joint feedback
 *
 * Each joint's x,y units: fractions of torso height from hip center
 *   Typical ranges:
 *     shoulders: y ≈ -1.0 to -0.8
 *     hips:      y ≈ 0
 *     knees:     y ≈ 0.5 to 0.7
 *     ankles:    y ≈ 1.0 to 1.2
 */

import { MATCHING_JOINT_INDICES } from './poseNormalizer'

// ── Helper: build flat vector from joint map ────────────────────────────
function jointsToVector(joints) {
  const vector = []
  for (const idx of MATCHING_JOINT_INDICES) {
    const j = joints[idx] || { x: 0, y: 0 }
    vector.push(j.x, j.y)
  }
  return vector
}

// ─────────────────────────────────────────────────────────────────────────
// PRESET 1: Standing Natural
// Arms relaxed at sides, neutral standing position
// ─────────────────────────────────────────────────────────────────────────
const standingNaturalJoints = {
  11: { x: -0.25, y: -0.90 },  // left_shoulder
  12: { x:  0.25, y: -0.90 },  // right_shoulder
  13: { x: -0.28, y: -0.50 },  // left_elbow
  14: { x:  0.28, y: -0.50 },  // right_elbow
  15: { x: -0.28, y: -0.05 },  // left_wrist
  16: { x:  0.28, y: -0.05 },  // right_wrist
  23: { x: -0.14, y:  0.02 },  // left_hip
  24: { x:  0.14, y:  0.02 },  // right_hip
  25: { x: -0.15, y:  0.60 },  // left_knee
  26: { x:  0.15, y:  0.60 },  // right_knee
  27: { x: -0.15, y:  1.15 },  // left_ankle
  28: { x:  0.15, y:  1.15 },  // right_ankle
}

// ─────────────────────────────────────────────────────────────────────────
// PRESET 2: T-Pose (Arms straight out to sides)
// Classic calibration pose — arms horizontal at shoulder height
// ─────────────────────────────────────────────────────────────────────────
const tPoseJoints = {
  11: { x: -0.25, y: -0.90 },  // left_shoulder
  12: { x:  0.25, y: -0.90 },  // right_shoulder
  13: { x: -0.55, y: -0.90 },  // left_elbow  — horizontal
  14: { x:  0.55, y: -0.90 },  // right_elbow
  15: { x: -0.90, y: -0.90 },  // left_wrist  — fully extended
  16: { x:  0.90, y: -0.90 },  // right_wrist
  23: { x: -0.14, y:  0.02 },
  24: { x:  0.14, y:  0.02 },
  25: { x: -0.15, y:  0.60 },
  26: { x:  0.15, y:  0.60 },
  27: { x: -0.15, y:  1.15 },
  28: { x:  0.15, y:  1.15 },
}

// ─────────────────────────────────────────────────────────────────────────
// PRESET 3: Victory V (Arms raised in a V shape)
// Both arms up and out — classic celebration pose
// ─────────────────────────────────────────────────────────────────────────
const victoryVJoints = {
  11: { x: -0.25, y: -0.90 },
  12: { x:  0.25, y: -0.90 },
  13: { x: -0.42, y: -1.20 },  // elbows up
  14: { x:  0.42, y: -1.20 },
  15: { x: -0.55, y: -1.55 },  // wrists raised
  16: { x:  0.55, y: -1.55 },
  23: { x: -0.14, y:  0.02 },
  24: { x:  0.14, y:  0.02 },
  25: { x: -0.15, y:  0.60 },
  26: { x:  0.15, y:  0.60 },
  27: { x: -0.15, y:  1.15 },
  28: { x:  0.15, y:  1.15 },
}

// ─────────────────────────────────────────────────────────────────────────
// PRESET 4: Hands on Hips
// Confidence pose — elbows out, wrists resting on hips
// ─────────────────────────────────────────────────────────────────────────
const handsOnHipsJoints = {
  11: { x: -0.25, y: -0.90 },
  12: { x:  0.25, y: -0.90 },
  13: { x: -0.48, y: -0.45 },  // elbows wide
  14: { x:  0.48, y: -0.45 },
  15: { x: -0.22, y: -0.05 },  // wrists at hips
  16: { x:  0.22, y: -0.05 },
  23: { x: -0.14, y:  0.02 },
  24: { x:  0.14, y:  0.02 },
  25: { x: -0.15, y:  0.60 },
  26: { x:  0.15, y:  0.60 },
  27: { x: -0.15, y:  1.15 },
  28: { x:  0.15, y:  1.15 },
}

// ─────────────────────────────────────────────────────────────────────────
// PRESET 5: Left Arm Raised
// One arm up — good for testing asymmetric pose matching
// ─────────────────────────────────────────────────────────────────────────
const leftArmRaisedJoints = {
  11: { x: -0.25, y: -0.90 },
  12: { x:  0.25, y: -0.90 },
  13: { x: -0.35, y: -1.25 },  // left elbow up
  14: { x:  0.28, y: -0.50 },  // right elbow down
  15: { x: -0.30, y: -1.60 },  // left wrist raised high
  16: { x:  0.28, y: -0.05 },  // right wrist down
  23: { x: -0.14, y:  0.02 },
  24: { x:  0.14, y:  0.02 },
  25: { x: -0.15, y:  0.60 },
  26: { x:  0.15, y:  0.60 },
  27: { x: -0.15, y:  1.15 },
  28: { x:  0.15, y:  1.15 },
}

// ─────────────────────────────────────────────────────────────────────────
// PRESET 6: Crossed Arms
// Confident and relaxed standing pose
// ─────────────────────────────────────────────────────────────────────────
const crossedArmsJoints = {
  11: { x: -0.25, y: -0.90 },
  12: { x:  0.25, y: -0.90 },
  13: { x: -0.15, y: -0.50 },  // elbows forward and down
  14: { x:  0.15, y: -0.50 },
  15: { x:  0.20, y: -0.75 },  // left wrist rightwards (crossed)
  16: { x: -0.20, y: -0.75 },  // right wrist leftwards
  23: { x: -0.14, y:  0.02 },
  24: { x:  0.14, y:  0.02 },
  25: { x: -0.15, y:  0.60 },
  26: { x:  0.15, y:  0.60 },
  27: { x: -0.15, y:  1.15 },
  28: { x:  0.15, y:  1.15 },
}

// ─────────────────────────────────────────────────────────────────────────
// PRESET 7: Double Biceps
// Strongman flexing pose
// ─────────────────────────────────────────────────────────────────────────
const doubleBicepsJoints = {
  11: { x: -0.25, y: -0.90 },
  12: { x:  0.25, y: -0.90 },
  13: { x: -0.60, y: -0.90 },  // elbows horizontal
  14: { x:  0.60, y: -0.90 },
  15: { x: -0.60, y: -1.35 },  // wrists flexed up
  16: { x:  0.60, y: -1.35 },
  23: { x: -0.14, y:  0.02 },
  24: { x:  0.14, y:  0.02 },
  25: { x: -0.30, y:  0.60 },  // wide stance
  26: { x:  0.30, y:  0.60 },
  27: { x: -0.35, y:  1.15 },
  28: { x:  0.35, y:  1.15 },
}

// ─────────────────────────────────────────────────────────────────────────
// PRESET 8: Yoga Tree
// One leg bent resting on the other, hands in prayer above head
// ─────────────────────────────────────────────────────────────────────────
const treePoseJoints = {
  11: { x: -0.25, y: -0.90 },
  12: { x:  0.25, y: -0.90 },
  13: { x: -0.30, y: -1.30 },  // elbows angled up
  14: { x:  0.30, y: -1.30 },
  15: { x:  0.00, y: -1.65 },  // wrists touching above head
  16: { x:  0.00, y: -1.65 },
  23: { x: -0.14, y:  0.02 },
  24: { x:  0.14, y:  0.02 },
  25: { x: -0.15, y:  0.60 },  // left leg straight
  26: { x:  0.50, y:  0.40 },  // right knee bent out
  27: { x: -0.15, y:  1.15 },  // left foot
  28: { x: -0.10, y:  0.50 },  // right foot resting on left knee
}

/** All built-in pose templates */
export const PRESET_TEMPLATES = [
  {
    id:          'standing_natural',
    name:        'Standing Natural',
    emoji:       '🧍',
    description: 'Relaxed standing with arms at sides.',
    difficulty:  'Easy',
    scene:       ['indoor', 'city', 'cafe'],
    joints:      standingNaturalJoints,
    vector:      jointsToVector(standingNaturalJoints),
    source:      'preset',
  },
  {
    id:          't_pose',
    name:        'T-Pose',
    emoji:       '✈️',
    description: 'Arms stretched horizontally at shoulder height.',
    difficulty:  'Easy',
    scene:       ['beach', 'mountain', 'nature'],
    joints:      tPoseJoints,
    vector:      jointsToVector(tPoseJoints),
    source:      'preset',
  },
  {
    id:          'victory_v',
    name:        'Victory V',
    emoji:       '✌️',
    description: 'Both arms raised in a V shape. Great for celebrations.',
    difficulty:  'Easy',
    scene:       ['beach', 'mountain', 'city'],
    joints:      victoryVJoints,
    vector:      jointsToVector(victoryVJoints),
    source:      'preset',
  },
  {
    id:          'hands_on_hips',
    name:        'Hands on Hips',
    emoji:       '💪',
    description: 'Confident pose with hands resting on hips.',
    difficulty:  'Easy',
    scene:       ['city', 'indoor', 'cafe'],
    joints:      handsOnHipsJoints,
    vector:      jointsToVector(handsOnHipsJoints),
    source:      'preset',
  },
  {
    id:          'left_arm_raised',
    name:        'Left Arm Raised',
    emoji:       '🙋',
    description: 'Left arm raised high, right arm relaxed.',
    difficulty:  'Medium',
    scene:       ['beach', 'nature', 'city'],
    joints:      leftArmRaisedJoints,
    vector:      jointsToVector(leftArmRaisedJoints),
    source:      'preset',
  },
  {
    id:          'crossed_arms',
    name:        'Crossed Arms',
    emoji:       '🙅‍♂️',
    description: 'Confident posture with arms crossed.',
    difficulty:  'Easy',
    scene:       ['city', 'indoor'],
    joints:      crossedArmsJoints,
    vector:      jointsToVector(crossedArmsJoints),
    source:      'preset',
  },
  {
    id:          'double_biceps',
    name:        'Double Biceps',
    emoji:       '🏋️',
    description: 'Flex those muscles!',
    difficulty:  'Medium',
    scene:       ['beach', 'mountain'],
    joints:      doubleBicepsJoints,
    vector:      jointsToVector(doubleBicepsJoints),
    source:      'preset',
  },
  {
    id:          'tree_pose',
    name:        'Yoga Tree',
    emoji:       '🧘',
    description: 'Balance on one leg with hands together above head.',
    difficulty:  'Hard',
    scene:       ['nature', 'beach'],
    joints:      treePoseJoints,
    vector:      jointsToVector(treePoseJoints),
    source:      'preset',
  },
]

// ── LocalStorage persistence for captured templates ─────────────────────

const STORAGE_KEY = 'ai_pose_guide_templates'

/** Load captured (user-recorded) templates from localStorage */
export function loadCapturedTemplates() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

/** Save a new captured template to localStorage */
export function saveCapturedTemplate(template) {
  try {
    const existing = loadCapturedTemplates()
    const updated  = [template, ...existing].slice(0, 10) // keep last 10
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    return updated
  } catch {
    return []
  }
}

/** Delete a captured template by id */
export function deleteCapturedTemplate(id) {
  try {
    const existing = loadCapturedTemplates()
    const updated  = existing.filter((t) => t.id !== id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    return updated
  } catch {
    return []
  }
}

/** Get all templates (presets + captured) */
export function getAllTemplates() {
  return [...PRESET_TEMPLATES, ...loadCapturedTemplates()]
}
