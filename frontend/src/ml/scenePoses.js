/**
 * scenePoses.js — Scene category definitions + pose mappings
 *
 * DESIGN DECISION: Instead of letting MobileNet's raw predictions
 * drive pose selection directly, we create an ABSTRACTION LAYER:
 *
 *   Raw ImageNet label → scene category → recommended poses
 *
 * This decouples the ML model from business logic. If we swap
 * MobileNet for a Places365 model later, only the scene classifier
 * hook changes — this file stays the same.
 */
import { PRESET_TEMPLATES } from './poseTemplates'

// ── Scene metadata (label, color, emoji, description) ─────────────────────
export const SCENE_INFO = {
  beach: {
    label:       'Beach',
    emoji:       '🏖️',
    color:       '#F59E0B',
    bgGradient:  'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(245,158,11,0.05))',
    border:      'rgba(245,158,11,0.3)',
    description: 'Coastal, sandy environment with bright natural light',
  },
  mountain: {
    label:       'Mountain',
    emoji:       '⛰️',
    color:       '#6EE7B7',
    bgGradient:  'linear-gradient(135deg, rgba(110,231,183,0.12), rgba(110,231,183,0.04))',
    border:      'rgba(110,231,183,0.3)',
    description: 'High altitude, open sky, dramatic landscape',
  },
  city: {
    label:       'City',
    emoji:       '🏙️',
    color:       '#60A5FA',
    bgGradient:  'linear-gradient(135deg, rgba(96,165,250,0.12), rgba(96,165,250,0.04))',
    border:      'rgba(96,165,250,0.3)',
    description: 'Urban streets, buildings, architectural backdrops',
  },
  cafe: {
    label:       'Café',
    emoji:       '☕',
    color:       '#D97706',
    bgGradient:  'linear-gradient(135deg, rgba(217,119,6,0.12), rgba(217,119,6,0.04))',
    border:      'rgba(217,119,6,0.3)',
    description: 'Coffee shop, restaurant, cozy indoor setting',
  },
  nature: {
    label:       'Nature',
    emoji:       '🌿',
    color:       '#34D399',
    bgGradient:  'linear-gradient(135deg, rgba(52,211,153,0.12), rgba(52,211,153,0.04))',
    border:      'rgba(52,211,153,0.3)',
    description: 'Forest, gardens, parks, natural greenery',
  },
  indoor: {
    label:       'Indoor',
    emoji:       '🏠',
    color:       '#A78BFA',
    bgGradient:  'linear-gradient(135deg, rgba(167,139,250,0.12), rgba(167,139,250,0.04))',
    border:      'rgba(167,139,250,0.3)',
    description: 'Home, office, studio interior spaces',
  },
  gym: {
    label:       'Gym',
    emoji:       '🏋️',
    color:       '#F87171',
    bgGradient:  'linear-gradient(135deg, rgba(248,113,113,0.12), rgba(248,113,113,0.04))',
    border:      'rgba(248,113,113,0.3)',
    description: 'Fitness center, workout environment',
  },
  park: {
    label:       'Park',
    emoji:       '🏞️',
    color:       '#A3E635',
    bgGradient:  'linear-gradient(135deg, rgba(163,230,53,0.12), rgba(163,230,53,0.04))',
    border:      'rgba(163,230,53,0.3)',
    description: 'Outdoor park, public gardens',
  },
  car: {
    label:       'Car',
    emoji:       '🚗',
    color:       '#9CA3AF',
    bgGradient:  'linear-gradient(135deg, rgba(156,163,175,0.12), rgba(156,163,175,0.04))',
    border:      'rgba(156,163,175,0.3)',
    description: 'Interior of a vehicle',
  },
  library: {
    label:       'Library',
    emoji:       '📚',
    color:       '#B45309',
    bgGradient:  'linear-gradient(135deg, rgba(180,83,9,0.12), rgba(180,83,9,0.04))',
    border:      'rgba(180,83,9,0.3)',
    description: 'Quiet room with books',
  },
  restaurant: {
    label:       'Restaurant',
    emoji:       '🍽️',
    color:       '#FCD34D',
    bgGradient:  'linear-gradient(135deg, rgba(252,211,77,0.12), rgba(252,211,77,0.04))',
    border:      'rgba(252,211,77,0.3)',
    description: 'Dining area, eatery',
  },
  street: {
    label:       'Street',
    emoji:       '🛣️',
    color:       '#4B5563',
    bgGradient:  'linear-gradient(135deg, rgba(75,85,99,0.12), rgba(75,85,99,0.04))',
    border:      'rgba(75,85,99,0.3)',
    description: 'Roads, traffic, city paths',
  },
  snow: {
    label:       'Snow',
    emoji:       '❄️',
    color:       '#93C5FD',
    bgGradient:  'linear-gradient(135deg, rgba(147,197,253,0.12), rgba(147,197,253,0.04))',
    border:      'rgba(147,197,253,0.3)',
    description: 'Winter environment, skiing',
  },
  pool: {
    label:       'Pool',
    emoji:       '🏊',
    color:       '#2DD4BF',
    bgGradient:  'linear-gradient(135deg, rgba(45,212,191,0.12), rgba(45,212,191,0.04))',
    border:      'rgba(45,212,191,0.3)',
    description: 'Swimming pool, aquatic area',
  },
  stage: {
    label:       'Stage',
    emoji:       '🎤',
    color:       '#C084FC',
    bgGradient:  'linear-gradient(135deg, rgba(192,132,252,0.12), rgba(192,132,252,0.04))',
    border:      'rgba(192,132,252,0.3)',
    description: 'Theater, stage, concert',
  },
  unknown: {
    label:       'Detecting…',
    emoji:       '🔍',
    color:       '#6B7280',
    bgGradient:  'transparent',
    border:      'rgba(107,114,128,0.3)',
    description: 'Analyzing scene…',
  },
}

// ── Scene → recommended pose IDs ──────────────────────────────────────────
// Each scene recommends 3 poses from PRESET_TEMPLATES by their id.
// Order matters: first ID is the "primary" recommendation.
const SCENE_POSE_MAP = {
  beach:    ['t_pose', 'victory_v', 'double_biceps', 'tree_pose'],
  mountain: ['victory_v', 't_pose', 'double_biceps'],
  city:     ['hands_on_hips', 'standing_natural', 'crossed_arms'],
  cafe:     ['standing_natural', 'crossed_arms', 'hands_on_hips'],
  nature:   ['tree_pose', 't_pose', 'victory_v'],
  indoor:     ['crossed_arms', 'hands_on_hips', 'standing_natural'],
  gym:        ['double_biceps', 'hands_on_hips', 'victory_v'],
  park:       ['tree_pose', 't_pose', 'standing_natural'],
  car:        ['victory_v', 'standing_natural', 'left_arm_raised'],
  library:    ['standing_natural', 'crossed_arms', 'hands_on_hips'],
  restaurant: ['crossed_arms', 'standing_natural', 'victory_v'],
  street:     ['hands_on_hips', 'crossed_arms', 't_pose'],
  snow:       ['victory_v', 't_pose', 'double_biceps'],
  pool:       ['t_pose', 'double_biceps', 'victory_v'],
  stage:      ['left_arm_raised', 'victory_v', 't_pose'],
  unknown:  ['standing_natural', 't_pose', 'victory_v', 'crossed_arms'],
}

/**
 * getRecommendedPoses — returns pose template objects for a given scene
 * @param {string} scene - one of the SCENE_INFO keys
 * @returns {Array} array of pose template objects
 */
export function getRecommendedPoses(scene) {
  const ids  = SCENE_POSE_MAP[scene] ?? SCENE_POSE_MAP.unknown
  return ids
    .map((id) => PRESET_TEMPLATES.find((t) => t.id === id))
    .filter(Boolean)
}
