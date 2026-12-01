// Database row types (matching Supabase schema)

export type UserRole = 'citizen' | 'officer' | 'dept_admin' | 'admin';

export type IssueStatus =
  | 'reported'
  | 'assigned'
  | 'in_progress'
  | 'pending_verification'
  | 'resolved'
  | 'reopened';

export interface Profile {
  id: string;
  role: UserRole;
  name: string | null;
  avatar_url: string | null;
  points: number;
  language: string;
  department_id: string | null;
  approval_status?: 'pending' | 'approved' | 'rejected';
  badge_id?: string | null;
  designation?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  name: string;
  categories: string[];
  center: unknown; // PostGIS geography
  radius_m: number;
  contact_email: string | null;
  created_at: string;
}

export interface CategorySla {
  category: string;
  sla_hours: number;
}

export interface Issue {
  id: string;
  reporter_id: string | null;
  department_id: string | null;
  category: string | null;
  severity: number;
  description: string;
  photo_url: string | null;
  location: unknown; // PostGIS geography (hex string over the API, use lat/lng from issues_ranked)
  address: string | null;
  status: IssueStatus;
  upvotes: number;
  downvotes: number;
  created_at: string;
  assigned_at: string | null;
  due_at: string | null;
  escalated_at: string | null;
  resolved_at: string | null;
  verify_deadline: string | null;
  reopened_count: number;
  notified_at: string | null;
  expected_timeframe?: string | null;
  secondary_department_ids?: string[] | null;
  ai_analysis?: AIAnalysis | null;
  ai_model?: string | null;
  ai_confidence?: number | null;
  report_count?: number | null;
}

// Row from the issues_ranked view
export type PriorityBand = 'P1' | 'P2' | 'P3' | 'P4';

export interface IssueRanked extends Issue {
  priority_score: number;
  priority_band?: PriorityBand;
  is_overdue: boolean;
  verification_expired: boolean;
  lat: number;
  lng: number;
}

export interface Vote {
  issue_id: string;
  user_id: string;
  value: -1 | 1;
  created_at: string;
}

export interface Confirmation {
  issue_id: string;
  user_id: string;
  fixed: boolean;
  created_at: string;
}

export interface StatusHistoryEntry {
  id: string;
  issue_id: string;
  status: IssueStatus;
  note: string | null;
  after_photo_url: string | null;
  ai_verification?: AIVerification | null;
  changed_by: string | null;
  created_at: string;
}

export interface Badge {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  points_required: number;
}

export interface UserBadge {
  user_id: string;
  badge_id: string;
  awarded_at: string;
}

export interface AppConfig {
  key: string;
  value: string;
}

// API response types
export interface QuickSendResponse {
  is_valid: boolean;
  confidence: number;
  category: string;
  severity: number;
  description: string;
  expected_timeframe?: string;
  analysis?: AIAnalysis;
  model?: string;
}

// Full AI triage result stored in issues.ai_analysis
export interface AIAnalysis {
  is_valid: boolean;
  confidence: number;
  rejection_reason: string;
  category: string;
  secondary_category: string | null;
  severity: number;
  title: string;
  description: string;
  hazards: string[];
  affected: string[];
  detected_objects: string[];
  suggested_action: string;
  expected_timeframe: string;
  image_quality: string;
  people_or_plates_visible: boolean;
}

// AI before/after check stored in status_history.ai_verification
export interface AIVerification {
  same_location: boolean;
  resolved: boolean;
  confidence: number;
  verdict: 'fixed' | 'partially_fixed' | 'not_fixed' | 'unclear';
  summary: string;
  remaining_issues: string[];
  model: string;
  checked_at: string;
}

export interface OfflineDraft {
  id: string;
  photo_blob: Blob | null;
  latitude: number;
  longitude: number;
  description: string;
  created_at: string;
  synced: boolean;
}

// Geo helpers
export interface LatLng {
  lat: number;
  lng: number;
}
