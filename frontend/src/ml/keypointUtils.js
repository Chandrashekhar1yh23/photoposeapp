/**
 * POSE_LANDMARK_NAMES — MediaPipe Pose outputs 33 landmarks
 *
 * Index mapping (matches COCO format):
 *   0  = nose
 *   1  = left_eye_inner     2  = left_eye       3  = left_eye_outer
 *   4  = right_eye_inner    5  = right_eye      6  = right_eye_outer
 *   7  = left_ear           8  = right_ear
 *   9  = mouth_left        10  = mouth_right
 *  11  = left_shoulder     12  = right_shoulder
 *  13  = left_elbow        14  = right_elbow
 *  15  = left_wrist        16  = right_wrist
 *  17  = left_pinky        18  = right_pinky
 *  19  = left_index        20  = right_index
 *  21  = left_thumb        22  = right_thumb
 *  23  = left_hip          24  = right_hip
 *  25  = left_knee         26  = right_knee
 *  27  = left_ankle        28  = right_ankle
 *  29  = left_heel         30  = right_heel
 *  31  = left_foot_index   32  = right_foot_index
 *
 * Note: MediaPipe coordinates are NORMALIZED to [0,1].
 * Multiply by canvas.width / canvas.height to get pixels.
 *
 * Visibility: float [0,1]. Above 0.5 = reliably visible in frame.
 */
export const LANDMARK_NAMES = [
  'nose',
  'left_eye_inner', 'left_eye', 'left_eye_outer',
  'right_eye_inner', 'right_eye', 'right_eye_outer',
  'left_ear', 'right_ear',
  'mouth_left', 'mouth_right',
  'left_shoulder', 'right_shoulder',
  'left_elbow', 'right_elbow',
  'left_wrist', 'right_wrist',
  'left_pinky', 'right_pinky',
  'left_index', 'right_index',
  'left_thumb', 'right_thumb',
  'left_hip', 'right_hip',
  'left_knee', 'right_knee',
  'left_ankle', 'right_ankle',
  'left_heel', 'right_heel',
  'left_foot_index', 'right_foot_index',
]

/** Human-readable labels for UI display */
export const LANDMARK_DISPLAY = [
  'Nose',
  'L Eye Inner', 'L Eye', 'L Eye Outer',
  'R Eye Inner', 'R Eye', 'R Eye Outer',
  'L Ear', 'R Ear',
  'Mouth L', 'Mouth R',
  'L Shoulder', 'R Shoulder',
  'L Elbow', 'R Elbow',
  'L Wrist', 'R Wrist',
  'L Pinky', 'R Pinky',
  'L Index', 'R Index',
  'L Thumb', 'R Thumb',
  'L Hip', 'R Hip',
  'L Knee', 'R Knee',
  'L Ankle', 'R Ankle',
  'L Heel', 'R Heel',
  'L Foot', 'R Foot',
]

/** Key body joint indices we care about for pose matching (Phase 2) */
export const KEY_JOINTS = {
  NOSE:            0,
  LEFT_SHOULDER:  11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW:     13,
  RIGHT_ELBOW:    14,
  LEFT_WRIST:     15,
  RIGHT_WRIST:    16,
  LEFT_HIP:       23,
  RIGHT_HIP:      24,
  LEFT_KNEE:      25,
  RIGHT_KNEE:     26,
  LEFT_ANKLE:     27,
  RIGHT_ANKLE:    28,
}

/**
 * extractKeypoints — Step 3 of Phase 1
 *
 * Converts raw MediaPipe poseLandmarks array into a structured,
 * named format ready for logging, storage, and matching.
 *
 * @param {Array} poseLandmarks - raw MediaPipe landmarks
 * @returns {Array<{name, displayName, x, y, z, visibility, index}>}
 *
 * Common mistake: MediaPipe x/y are NORMALIZED [0,1].
 * Don't use them directly as pixel coords without multiplying by
 * canvas width/height. We keep them normalized here for portability.
 */
export function extractKeypoints(poseLandmarks) {
  if (!poseLandmarks || poseLandmarks.length === 0) return []

  return poseLandmarks.map((lm, i) => ({
    index:       i,
    name:        LANDMARK_NAMES[i]   ?? `landmark_${i}`,
    displayName: LANDMARK_DISPLAY[i] ?? `Point ${i}`,
    x:           parseFloat(lm.x.toFixed(4)),
    y:           parseFloat(lm.y.toFixed(4)),
    z:           parseFloat(lm.z.toFixed(4)),  // depth (relative)
    visibility:  parseFloat(lm.visibility.toFixed(3)),
  }))
}

/**
 * getVisibleKeypoints — returns only landmarks above visibility threshold
 * Useful for filtering out occluded joints before matching.
 */
export function getVisibleKeypoints(keypoints, threshold = 0.5) {
  return keypoints.filter((kp) => kp.visibility >= threshold)
}

/**
 * keypointsToVector — flattens x,y pairs into a simple number array
 * Format: [x0, y0, x1, y1, ..., xN, yN]
 * Used as input to the cosine similarity matching in Phase 2.
 */
export function keypointsToVector(keypoints) {
  return keypoints.flatMap((kp) => [kp.x, kp.y])
}
