// Shared test fixtures and data factories
import { v4 as uuidv4 } from 'uuid';

export const TENANT_ID = '00000000-0000-0000-0000-000000000001';
export const USER_ID = '00000000-0000-0000-0000-000000000002';
export const CORRELATION_ID = '00000000-0000-0000-0000-000000000099';

export function createTestDocument(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    category_id: '00000000-0000-0000-0000-000000000010',
    document_number: 'QM-2026-0001',
    title: 'Test Document',
    description: 'A test document',
    status: 'draft',
    current_version_id: null,
    current_version: 0,
    owner_id: USER_ID,
    reviewer_id: null,
    approver_id: null,
    effective_date: null,
    review_due_date: null,
    next_review_date: null,
    retention_until: null,
    tags: [],
    workflow_instance_id: null,
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
    created_by: USER_ID,
    updated_by: USER_ID,
    ...overrides,
  };
}

export function createTestProject(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    project_type_id: null,
    project_number: 'PRJ-2026-0001',
    name: 'Test Project',
    description: 'A test project',
    customer_name: null,
    customer_project_ref: null,
    status: 'planning',
    priority: 'medium',
    project_manager_id: USER_ID,
    start_date: null,
    end_date: null,
    actual_start_date: null,
    actual_end_date: null,
    budget: null,
    currency: 'USD',
    is_hq_project: false,
    tags: [],
    metadata: {},
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
    created_by: USER_ID,
    updated_by: USER_ID,
    ...overrides,
  };
}

export function createTestTask(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    project_id: null,
    milestone_id: null,
    parent_task_id: null,
    task_number: 'TSK-2026-0001',
    title: 'Test Task',
    description: 'A test task',
    status: 'todo',
    priority: 'medium',
    task_type: null,
    assignee_id: null,
    reporter_id: USER_ID,
    estimated_hours: null,
    actual_hours: null,
    start_date: null,
    due_date: null,
    completed_date: null,
    tags: [],
    metadata: {},
    workflow_instance_id: null,
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
    created_by: USER_ID,
    updated_by: USER_ID,
    ...overrides,
  };
}

export function createTestCAPA(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    capa_number: 'CAPA-2026-0001',
    title: 'Test CAPA',
    description: 'A test corrective action',
    capa_type: 'corrective',
    source: 'internal_review',
    status: 'open',
    severity: 'minor',
    priority: 'medium',
    project_id: null,
    owner_id: USER_ID,
    target_date: null,
    actual_close_date: null,
    root_cause: null,
    containment_action: null,
    corrective_action: null,
    preventive_action: null,
    effectiveness_result: null,
    tags: [],
    workflow_instance_id: null,
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
    created_by: USER_ID,
    updated_by: USER_ID,
    ...overrides,
  };
}

export function createTestNCR(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    ncr_number: 'NCR-2026-0001',
    title: 'Test NCR',
    description: 'A test non-conformance',
    ncr_type: 'process',
    status: 'identified',
    severity: 'minor',
    project_id: null,
    document_id: null,
    detected_by: USER_ID,
    owner_id: USER_ID,
    detection_date: '2026-06-21',
    target_resolution: null,
    actual_resolution: null,
    disposition: null,
    tags: [],
    workflow_instance_id: null,
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
    created_by: USER_ID,
    updated_by: USER_ID,
    ...overrides,
  };
}

export function createTestArticle(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    category_id: null,
    slug: 'test-article',
    title: 'Test Article',
    summary: 'A test KB article',
    status: 'draft',
    current_version_id: null,
    current_version: 0,
    author_id: USER_ID,
    reviewer_id: null,
    tags: [],
    view_count: 0,
    helpful_count: 0,
    not_helpful_count: 0,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

export function createTestWorkflowDefinition(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    name: 'Document Approval',
    description: 'Standard document approval workflow',
    entity_type: 'document',
    is_active: true,
    is_system: false,
    definition: {
      states: [
        { name: 'draft', label: 'Draft', isInitial: true, isFinal: false },
        { name: 'in_review', label: 'In Review', isInitial: false, isFinal: false, assignees: { roleId: 'reviewer-role-id' } },
        { name: 'approved', label: 'Approved', isInitial: false, isFinal: true },
        { name: 'rejected', label: 'Rejected', isInitial: false, isFinal: true },
      ],
      transitions: [
        { name: 'submit', label: 'Submit for Review', from: ['draft'], to: 'in_review', requireAssignee: false },
        { name: 'approve', label: 'Approve', from: ['in_review'], to: 'approved', requireAssignee: true },
        { name: 'reject', label: 'Reject', from: ['in_review'], to: 'rejected', requireAssignee: true },
      ],
    },
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
    created_by: USER_ID,
    updated_by: USER_ID,
    ...overrides,
  };
}

export function createTestWorkflowInstance(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    definition_id: '00000000-0000-0000-0000-000000000050',
    entity_type: 'document',
    entity_id: '00000000-0000-0000-0000-000000000060',
    current_state: 'draft',
    status: 'running',
    context_data: {},
    started_at: new Date(),
    completed_at: null,
    completed_by: null,
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

export function createTestNotification(overrides: Record<string, any> = {}) {
  return {
    id: uuidv4(),
    tenant_id: TENANT_ID,
    user_id: USER_ID,
    type: 'info',
    title: 'Test Notification',
    message: 'A test notification message',
    entity_type: null,
    entity_id: null,
    action_url: null,
    is_read: false,
    read_at: null,
    priority: 'normal',
    channel: 'in_app',
    created_at: new Date(),
    ...overrides,
  };
}
