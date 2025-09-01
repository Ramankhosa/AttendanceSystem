export const FACE_RECOGNITION = {
  CONSERVATIVE_THRESHOLD: 0.85,
  UNCERTAIN_THRESHOLD: 0.65,
  MIN_QUALITY_SCORE: 0.6,
  MAX_FILE_SIZE: 100 * 1024 * 1024, // 100MB
  SUPPORTED_IMAGE_TYPES: ['image/jpeg', 'image/png'],
  SUPPORTED_VIDEO_TYPES: ['video/mp4', 'video/mov'],
  MIN_PHOTOS_REQUIRED: 3,
  MAX_PHOTOS_ALLOWED: 5,
} as const;

export const PRIVACY = {
  MEDIA_RETENTION_DAYS: 30,
  EMBEDDING_RETENTION_POLICY: 'course_completion',
  AUDIT_LOG_RETENTION_DAYS: 365,
} as const;

export const PROCESSING = {
  TARGET_TIME_IMAGES: 60000, // 60 seconds for 6 images
  TARGET_TIME_VIDEO: 90000, // 90 seconds for 15-second 1080p video
  BATCH_SIZE: 10,
  MAX_CONCURRENT_JOBS: 3,
} as const;

export const SESSION_TYPES = [
  { value: 'lecture', label: 'Lecture' },
  { value: 'lab', label: 'Lab' },
  { value: 'tutorial', label: 'Tutorial' },
] as const;

export const QUALITY_FILTER_LEVELS = [
  { value: 'low', label: 'Low (Accept blurry images)', threshold: 0.4 },
  { value: 'medium', label: 'Medium (Recommended)', threshold: 0.6 },
  { value: 'high', label: 'High (Strict quality requirements)', threshold: 0.8 },
] as const;

export const ATTENDANCE_STATUS = {
  PRESENT: 'present',
  ABSENT: 'absent',
  UNCERTAIN: 'uncertain',
  UNKNOWN: 'unknown',
  FALSE_DETECTION: 'false_detection',
} as const;

export const REVIEW_STATUS = {
  PENDING: 'pending',
  REVIEWED: 'reviewed',
  CONFIRMED: 'confirmed',
} as const;

export const SESSION_STATUS = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  REQUIRES_REVIEW: 'requires_review',
  FAILED: 'failed',
} as const;

export const ROUTES = {
  LANDING: '/',
  DASHBOARD: '/dashboard',
  SESSION_CREATE: '/sessions/create',
  SESSION_UPLOAD: '/sessions/upload',
  SESSION_REVIEW: (sessionId: string) => `/sessions/${sessionId}/review`,
  STUDENT_PORTAL: '/student',
} as const;
