// Kysely database types — auto-generated from schema or hand-written
// This is the single source of truth for column types at the query builder level.

export interface Database {
  tenants: TenantsTable;
  users: UsersTable;
  user_tenant_mappings: UserTenantMappingsTable;
  roles: RolesTable;
  permissions: PermissionsTable;
  role_permissions: RolePermissionsTable;
  document_categories: DocumentCategoriesTable;
  documents: DocumentsTable;
  document_versions: DocumentVersionsTable;
  document_approvals: DocumentApprovalsTable;
  document_reviews: DocumentReviewsTable;
  document_attachments: DocumentAttachmentsTable;
  project_types: ProjectTypesTable;
  projects: ProjectsTable;
  project_members: ProjectMembersTable;
  milestones: MilestonesTable;
  deliverables: DeliverablesTable;
  tasks: TasksTable;
  task_comments: TaskCommentsTable;
  task_time_entries: TaskTimeEntriesTable;
  capas: CapasTable;
  capa_actions: CapaActionsTable;
  non_conformances: NonConformancesTable;
  audits: AuditsTable;
  audit_team_members: AuditTeamMembersTable;
  audit_checklists: AuditChecklistsTable;
  audit_findings: AuditFindingsTable;
  competencies: CompetenciesTable;
  competency_matrix: CompetencyMatrixTable;
  role_competencies: RoleCompetenciesTable;
  training_programs: TrainingProgramsTable;
  training_modules: TrainingModulesTable;
  training_records: TrainingRecordsTable;
  user_competencies: UserCompetenciesTable;
  kb_categories: KbCategoriesTable;
  articles: ArticlesTable;
  article_versions: ArticleVersionsTable;
  article_comments: ArticleCommentsTable;
  workflow_definitions: WorkflowDefinitionsTable;
  workflow_instances: WorkflowInstancesTable;
  workflow_transitions: WorkflowTransitionsTable;
  workflow_assignments: WorkflowAssignmentsTable;
  audit_log: AuditLogTable;
  domain_events: DomainEventsTable;
  notifications: NotificationsTable;
  number_sequences: NumberSequencesTable;
}

// ─── Column helper types ─────────────────────────────────────────────

type Nullable<T> = T | null;
type Timestamp = Date;
type Json = Record<string, unknown>;
type Int = number;
type Bool = boolean;

// ─── IAM ─────────────────────────────────────────────────────────────

interface TenantsTable {
  id: string;
  name: string;
  slug: string;
  code: string;
  status: 'active' | 'suspended' | 'inactive';
  settings: Json;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface UsersTable {
  id: string;
  email: string;
  username: string;
  password_hash: string;
  display_name: Nullable<string>;
  avatar_url: Nullable<string>;
  department: Nullable<string>;
  job_title: Nullable<string>;
  employee_id: Nullable<string>;
  phone: Nullable<string>;
  status: 'active' | 'inactive' | 'suspended';
  version: Int;
  last_login_at: Nullable<Timestamp>;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

interface UserTenantMappingsTable {
  id: string;
  user_id: string;
  tenant_id: string;
  role_id: Nullable<string>;
  is_default: Bool;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface RolesTable {
  id: string;
  tenant_id: Nullable<string>;
  name: string;
  slug: string;
  description: Nullable<string>;
  is_system: Bool;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface PermissionsTable {
  id: string;
  resource: string;
  action: string;
  description: Nullable<string>;
  is_system: Bool;
  created_at: Timestamp;
}

interface RolePermissionsTable {
  id: string;
  role_id: string;
  permission_id: string;
  created_at: Timestamp;
}

// ─── Documents ───────────────────────────────────────────────────────

interface DocumentCategoriesTable {
  id: string;
  tenant_id: string;
  parent_id: Nullable<string>;
  name: string;
  code_prefix: string;
  description: Nullable<string>;
  sort_order: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface DocumentsTable {
  id: string;
  tenant_id: string;
  category_id: Nullable<string>;
  document_number: string;
  title: string;
  description: Nullable<string>;
  status: string;
  current_version_id: Nullable<string>;
  current_version: Int;
  owner_id: Nullable<string>;
  reviewer_id: Nullable<string>;
  approver_id: Nullable<string>;
  effective_date: Nullable<Date>;
  review_due_date: Nullable<Date>;
  next_review_date: Nullable<Date>;
  retention_until: Nullable<Date>;
  tags: string[];
  workflow_instance_id: Nullable<string>;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

interface DocumentVersionsTable {
  id: string;
  document_id: string;
  version_number: Int;
  version_label: Nullable<string>;
  content: Nullable<Json>;
  content_format: string;
  file_path: Nullable<string>;
  file_size: Nullable<number>;
  file_mime_type: Nullable<string>;
  change_description: Nullable<string>;
  change_reason: Nullable<string>;
  created_by: string;
  created_at: Timestamp;
}

interface DocumentApprovalsTable {
  id: string;
  document_id: string;
  document_version_id: Nullable<string>;
  reviewer_id: Nullable<string>;
  approver_id: Nullable<string>;
  review_status: Nullable<string>;
  approval_status: Nullable<string>;
  review_comments: Nullable<string>;
  approval_comments: Nullable<string>;
  reviewed_at: Nullable<Timestamp>;
  approved_at: Nullable<Timestamp>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface DocumentReviewsTable {
  id: string;
  document_id: string;
  scheduled_date: Date;
  completed_date: Nullable<Date>;
  status: string;
  reviewer_id: Nullable<string>;
  review_notes: Nullable<string>;
  outcome: Nullable<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface DocumentAttachmentsTable {
  id: string;
  document_id: string;
  document_version_id: Nullable<string>;
  file_name: string;
  file_path: string;
  file_size: number;
  mime_type: Nullable<string>;
  uploaded_by: string;
  uploaded_at: Timestamp;
}

// ─── Projects ────────────────────────────────────────────────────────

interface ProjectTypesTable {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  project_category: string;
  workflow_template_id: Nullable<string>;
  settings: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface ProjectsTable {
  id: string;
  tenant_id: string;
  project_type_id: Nullable<string>;
  project_number: string;
  name: string;
  description: Nullable<string>;
  customer_name: Nullable<string>;
  customer_project_ref: Nullable<string>;
  status: string;
  priority: Nullable<string>;
  project_manager_id: Nullable<string>;
  start_date: Nullable<Date>;
  end_date: Nullable<Date>;
  actual_start_date: Nullable<Date>;
  actual_end_date: Nullable<Date>;
  budget: Nullable<number>;
  currency: Nullable<string>;
  is_hq_project: Bool;
  tags: string[];
  metadata: Json;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

interface ProjectMembersTable {
  id: string;
  project_id: string;
  user_id: string;
  role: string;
  allocation_pct: Nullable<Int>;
  joined_at: Timestamp;
  left_at: Nullable<Timestamp>;
  created_at: Timestamp;
}

interface MilestonesTable {
  id: string;
  project_id: string;
  name: string;
  description: Nullable<string>;
  target_date: Nullable<Date>;
  actual_date: Nullable<Date>;
  status: string;
  sort_order: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// ─── Deliverables ────────────────────────────────────────────────────

interface DeliverablesTable {
  id: string;
  tenant_id: string;
  project_id: string;
  milestone_id: Nullable<string>;
  title: string;
  description: Nullable<string>;
  deliverable_type: string;
  status: string;
  document_id: Nullable<string>;
  assignee_id: Nullable<string>;
  reviewer_id: Nullable<string>;
  due_date: Nullable<Date>;
  completed_date: Nullable<Date>;
  version: Int;
  file_path: Nullable<string>;
  file_size: Nullable<number>;
  file_mime_type: Nullable<string>;
  tags: string[];
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

// ─── Tasks ───────────────────────────────────────────────────────────

interface TasksTable {
  id: string;
  tenant_id: string;
  project_id: Nullable<string>;
  milestone_id: Nullable<string>;
  parent_task_id: Nullable<string>;
  task_number: string;
  title: string;
  description: Nullable<string>;
  status: string;
  priority: Nullable<string>;
  task_type: Nullable<string>;
  assignee_id: Nullable<string>;
  reporter_id: Nullable<string>;
  estimated_hours: Nullable<number>;
  actual_hours: Nullable<number>;
  start_date: Nullable<Date>;
  due_date: Nullable<Date>;
  completed_date: Nullable<Timestamp>;
  tags: string[];
  metadata: Json;
  workflow_instance_id: Nullable<string>;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

interface TaskCommentsTable {
  id: string;
  task_id: string;
  content: string;
  comment_type: Nullable<string>;
  created_by: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface TaskTimeEntriesTable {
  id: string;
  task_id: string;
  user_id: string;
  work_date: Date;
  hours: number;
  description: Nullable<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// ─── Quality ─────────────────────────────────────────────────────────

interface CapasTable {
  id: string;
  tenant_id: string;
  capa_number: string;
  title: string;
  description: string;
  capa_type: string;
  source: Nullable<string>;
  status: string;
  severity: Nullable<string>;
  priority: Nullable<string>;
  project_id: Nullable<string>;
  owner_id: Nullable<string>;
  target_date: Nullable<Date>;
  actual_close_date: Nullable<Date>;
  root_cause: Nullable<string>;
  containment_action: Nullable<string>;
  corrective_action: Nullable<string>;
  preventive_action: Nullable<string>;
  effectiveness_result: Nullable<string>;
  tags: string[];
  workflow_instance_id: Nullable<string>;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

interface CapaActionsTable {
  id: string;
  capa_id: string;
  action_type: string;
  description: string;
  assigned_to: Nullable<string>;
  due_date: Nullable<Date>;
  completed_date: Nullable<Timestamp>;
  status: string;
  effectiveness_verified: Bool;
  verification_date: Nullable<Timestamp>;
  verified_by: Nullable<string>;
  verification_notes: Nullable<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface NonConformancesTable {
  id: string;
  tenant_id: string;
  ncr_number: string;
  title: string;
  description: string;
  ncr_type: string;
  status: string;
  severity: Nullable<string>;
  project_id: Nullable<string>;
  document_id: Nullable<string>;
  detected_by: Nullable<string>;
  owner_id: Nullable<string>;
  detection_date: Date;
  target_resolution: Nullable<Date>;
  actual_resolution: Nullable<Date>;
  disposition: Nullable<string>;
  tags: string[];
  workflow_instance_id: Nullable<string>;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

// ─── Audits ──────────────────────────────────────────────────────────

interface AuditsTable {
  id: string;
  tenant_id: string;
  audit_number: string;
  title: string;
  audit_type: string;
  status: string;
  scope: Nullable<string>;
  criteria: Nullable<string>;
  planned_start_date: Nullable<Date>;
  planned_end_date: Nullable<Date>;
  actual_start_date: Nullable<Date>;
  actual_end_date: Nullable<Date>;
  lead_auditor_id: Nullable<string>;
  project_id: Nullable<string>;
  findings_count: Int;
  nc_count: Int;
  ofi_count: Int;
  report_path: Nullable<string>;
  tags: string[];
  workflow_instance_id: Nullable<string>;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

interface AuditTeamMembersTable {
  id: string;
  audit_id: string;
  user_id: string;
  role: string;
  created_at: Timestamp;
}

interface AuditChecklistsTable {
  id: string;
  audit_id: string;
  clause_number: Nullable<string>;
  clause_title: string;
  question: string;
  evidence: Nullable<string>;
  finding: Nullable<string>;
  finding_notes: Nullable<string>;
  severity: Nullable<string>;
  auditor_id: Nullable<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface AuditFindingsTable {
  id: string;
  audit_id: string;
  checklist_id: Nullable<string>;
  finding_type: string;
  title: string;
  description: string;
  iso_clause: Nullable<string>;
  severity: Nullable<string>;
  root_cause: Nullable<string>;
  corrective_action_required: Bool;
  corrective_deadline: Nullable<Date>;
  status: string;
  capa_id: Nullable<string>;
  reported_by: Nullable<string>;
  reported_at: Timestamp;
  closed_at: Nullable<Timestamp>;
  closed_by: Nullable<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// ─── Training ────────────────────────────────────────────────────────

interface CompetenciesTable {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  category: Nullable<string>;
  description: Nullable<string>;
  is_certifiable: Bool;
  expiry_months: Nullable<Int>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface CompetencyMatrixTable {
  id: string;
  tenant_id: string;
  name: string;
  description: Nullable<string>;
  is_active: Bool;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface RoleCompetenciesTable {
  id: string;
  competency_matrix_id: string;
  role_id: string;
  competency_id: string;
  required_level: Nullable<Int>;
  created_at: Timestamp;
}

interface TrainingProgramsTable {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  description: Nullable<string>;
  category: Nullable<string>;
  target_roles: Nullable<string[]>;
  competency_ids: string[];
  duration_hours: Nullable<number>;
  is_mandatory: Bool;
  recurrence_months: Nullable<Int>;
  status: string;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

interface TrainingModulesTable {
  id: string;
  program_id: string;
  name: string;
  description: Nullable<string>;
  content_type: Nullable<string>;
  content_path: Nullable<string>;
  order_index: Int;
  duration_minutes: Nullable<Int>;
  passing_score: Nullable<Int>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface TrainingRecordsTable {
  id: string;
  tenant_id: string;
  user_id: string;
  program_id: Nullable<string>;
  module_id: Nullable<string>;
  status: string;
  started_at: Nullable<Timestamp>;
  completed_at: Nullable<Timestamp>;
  expires_at: Nullable<Timestamp>;
  score: Nullable<Int>;
  passed: Nullable<Bool>;
  certificate_path: Nullable<string>;
  trainer_id: Nullable<string>;
  notes: Nullable<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface UserCompetenciesTable {
  id: string;
  tenant_id: string;
  user_id: string;
  competency_id: string;
  current_level: Nullable<Int>;
  validated_by: Nullable<string>;
  validated_at: Nullable<Timestamp>;
  expires_at: Nullable<Timestamp>;
  status: string;
  evidence_path: Nullable<string>;
  notes: Nullable<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// ─── Knowledge Base ──────────────────────────────────────────────────

interface KbCategoriesTable {
  id: string;
  tenant_id: string;
  parent_id: Nullable<string>;
  name: string;
  description: Nullable<string>;
  sort_order: Int;
  icon: Nullable<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface ArticlesTable {
  id: string;
  tenant_id: string;
  category_id: Nullable<string>;
  slug: string;
  title: string;
  summary: Nullable<string>;
  status: string;
  current_version_id: Nullable<string>;
  current_version: Int;
  author_id: Nullable<string>;
  reviewer_id: Nullable<string>;
  tags: string[];
  view_count: Int;
  helpful_count: Int;
  not_helpful_count: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface ArticleVersionsTable {
  id: string;
  article_id: string;
  version_number: Int;
  content: Json;
  change_summary: Nullable<string>;
  created_by: string;
  created_at: Timestamp;
}

interface ArticleCommentsTable {
  id: string;
  article_id: string;
  parent_id: Nullable<string>;
  content: string;
  created_by: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// ─── Workflows ───────────────────────────────────────────────────────

interface WorkflowDefinitionsTable {
  id: string;
  tenant_id: string;
  name: string;
  description: Nullable<string>;
  entity_type: string;
  is_active: Bool;
  is_system: Bool;
  definition: Json;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
  created_by: Nullable<string>;
  updated_by: Nullable<string>;
}

interface WorkflowInstancesTable {
  id: string;
  tenant_id: string;
  definition_id: string;
  entity_type: string;
  entity_id: string;
  current_state: string;
  status: string;
  context_data: Json;
  started_at: Timestamp;
  completed_at: Nullable<Timestamp>;
  completed_by: Nullable<string>;
  version: Int;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface WorkflowTransitionsTable {
  id: string;
  instance_id: string;
  from_state: Nullable<string>;
  to_state: string;
  transition_name: Nullable<string>;
  action_taken: Nullable<string>;
  comments: Nullable<string>;
  performed_by: Nullable<string>;
  performed_at: Timestamp;
  metadata: Json;
}

interface WorkflowAssignmentsTable {
  id: string;
  instance_id: string;
  assignee_id: Nullable<string>;
  assignee_role_id: Nullable<string>;
  state: string;
  action: string;
  status: string;
  due_date: Nullable<Timestamp>;
  assigned_at: Timestamp;
  responded_at: Nullable<Timestamp>;
  response_comments: Nullable<string>;
}

// ─── Audit Trail ─────────────────────────────────────────────────────

interface AuditLogTable {
  id: number; // BIGINT GENERATED ALWAYS AS IDENTITY
  tenant_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  user_id: Nullable<string>;
  user_ip: Nullable<string>;
  user_agent: Nullable<string>;
  previous_state: Nullable<Json>;
  current_state: Nullable<Json>;
  changed_fields: Nullable<string[]>;
  description: Nullable<string>;
  correlation_id: Nullable<string>;
  metadata: Json;
  signature: Nullable<string>;
  created_at: Timestamp;
}

// ─── Domain Events ───────────────────────────────────────────────────

interface DomainEventsTable {
  id: string;
  event_type: string;
  aggregate_type: string;
  aggregate_id: string;
  tenant_id: string;
  user_id: Nullable<string>;
  payload: Json;
  metadata: Json;
  correlation_id: Nullable<string>;
  causation_id: Nullable<string>;
  created_at: Timestamp;
}

// ─── Notifications ───────────────────────────────────────────────────

interface NotificationsTable {
  id: string;
  tenant_id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  entity_type: Nullable<string>;
  entity_id: Nullable<string>;
  action_url: Nullable<string>;
  is_read: Bool;
  read_at: Nullable<Timestamp>;
  priority: string;
  channel: string;
  created_at: Timestamp;
}

// ─── Number Sequences ────────────────────────────────────────────────

interface NumberSequencesTable {
  id: string;
  tenant_id: string;
  sequence_key: string;
  prefix: string;
  current_val: Int;
  created_at: Timestamp;
}
