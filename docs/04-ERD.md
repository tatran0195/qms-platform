# 04 — Entity Relationship Diagram (ERD)

## 4.1 High-Level ERD (Mermaid)

```mermaid
erDiagram
    TENANTS ||--o{ USERS : "has"
    TENANTS ||--o{ DOCUMENTS : "owns"
    TENANTS ||--o{ PROJECTS : "owns"
    TENANTS ||--o{ TASKS : "owns"
    TENANTS ||--o{ CAPAS : "owns"
    TENANTS ||--o{ NON_CONFORMANCES : "owns"
    TENANTS ||--o{ AUDITS : "owns"
    TENANTS ||--o{ ARTICLES : "owns"
    TENANTS ||--o{ WORKFLOW_INSTANCES : "owns"
    TENANTS ||--o{ AUDIT_LOG : "records"
    TENANTS ||--o{ NOTIFICATIONS : "sends"
    TENANTS ||--o{ DOCUMENT_CATEGORIES : "defines"
    TENANTS ||--o{ ROLES : "defines"
    TENANTS ||--o{ COMPETENCIES : "defines"
    TENANTS ||--o{ TRAINING_PROGRAMS : "defines"
    TENANTS ||--o{ KB_CATEGORIES : "defines"

    USERS ||--o{ USER_TENANT_MAPPINGS : "belongs to"
    USERS ||--o{ DOCUMENTS : "creates"
    USERS ||--o{ PROJECTS : "manages"
    USERS ||--o{ TASKS : "assigned"
    USERS ||--o{ CAPAS : "owns"
    USERS ||--o{ AUDITS : "leads"
    USERS ||--o{ TRAINING_RECORDS : "completes"
    USERS ||--o{ USER_COMPETENCIES : "holds"
    USERS ||--o{ NOTIFICATIONS : "receives"

    ROLES ||--o{ ROLE_PERMISSIONS : "has"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "granted by"

    DOCUMENTS ||--o{ DOCUMENT_VERSIONS : "has"
    DOCUMENTS ||--o{ DOCUMENT_APPROVALS : "requires"
    DOCUMENTS ||--o{ DOCUMENT_REVIEWS : "scheduled"
    DOCUMENTS ||--o{ DOCUMENT_ATTACHMENTS : "has"
    DOCUMENT_CATEGORIES ||--o{ DOCUMENTS : "classifies"

    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    PROJECTS ||--o{ MILESTONES : "has"
    PROJECTS ||--o{ TASKS : "contains"
    PROJECTS ||--o{ CAPAS : "relates to"
    PROJECTS ||--o{ NON_CONFORMANCES : "relates to"
    PROJECTS ||--o{ AUDITS : "relates to"
    PROJECT_TYPES ||--o{ PROJECTS : "types"

    TASKS ||--o{ TASK_COMMENTS : "has"
    TASKS ||--o{ TASK_TIME_ENTRIES : "tracks"
    TASKS }o--o{ TASKS : "parent of"
    MILESTONES ||--o{ TASKS : "groups"

    CAPAS ||--o{ CAPA_ACTIONS : "has"
    NON_CONFORMANCES }o--|| DOCUMENTS : "relates to"

    AUDITS ||--o{ AUDIT_TEAM_MEMBERS : "has"
    AUDITS ||--o{ AUDIT_CHECKLISTS : "has"
    AUDITS ||--o{ AUDIT_FINDINGS : "produces"
    AUDIT_FINDINGS }o--|| CAPAS : "triggers"

    TRAINING_PROGRAMS ||--o{ TRAINING_MODULES : "contains"
    TRAINING_PROGRAMS ||--o{ TRAINING_RECORDS : "assigned to"
    COMPETENCIES }o--o{ TRAINING_PROGRAMS : "required for"
    USER_COMPETENCIES }o--|| COMPETENCIES : "validates"

    KB_CATEGORIES ||--o{ ARTICLES : "organizes"
    ARTICLES ||--o{ ARTICLE_VERSIONS : "has"
    ARTICLES ||--o{ ARTICLE_COMMENTS : "receives"

    WORKFLOW_DEFINITIONS ||--o{ WORKFLOW_INSTANCES : "instantiates"
    WORKFLOW_INSTANCES ||--o{ WORKFLOW_TRANSITIONS : "records"
    WORKFLOW_INSTANCES ||--o{ WORKFLOW_ASSIGNMENTS : "creates"

    WORKFLOW_INSTANCES }o..|| DOCUMENTS : "controls"
    WORKFLOW_INSTANCES }o..|| CAPAS : "controls"
    WORKFLOW_INSTANCES }o..|| TASKS : "controls"
    WORKFLOW_INSTANCES }o..|| AUDITS : "controls"
    WORKFLOW_INSTANCES }o..|| NON_CONFORMANCES : "controls"

    AUDIT_LOG }o..|| DOCUMENTS : "tracks"
    AUDIT_LOG }o..|| PROJECTS : "tracks"
    AUDIT_LOG }o..|| CAPAS : "tracks"
    AUDIT_LOG }o..|| USERS : "tracks"
```

## 4.2 Detailed ERD by Context

### IAM Context

```mermaid
erDiagram
    TENANTS ||--o{ USER_TENANT_MAPPINGS : "has"
    USERS ||--o{ USER_TENANT_MAPPINGS : "has"
    ROLES ||--o{ USER_TENANT_MAPPINGS : "assigned via"
    ROLES ||--o{ ROLE_PERMISSIONS : "has"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "granted by"
    
    TENANTS {
        uuid id PK
        varchar name
        varchar slug UK
        varchar code UK
        varchar status
        jsonb settings
    }
    
    USERS {
        uuid id PK
        varchar email UK
        varchar username UK
        varchar password_hash
        varchar display_name
        varchar department
        varchar job_title
        varchar status
    }
    
    ROLES {
        uuid id PK
        uuid tenant_id FK
        varchar name
        varchar slug
        boolean is_system
    }
    
    PERMISSIONS {
        uuid id PK
        varchar resource
        varchar action
    }
    
    USER_TENANT_MAPPINGS {
        uuid id PK
        uuid user_id FK
        uuid tenant_id FK
        uuid role_id FK
        boolean is_default
    }
    
    ROLE_PERMISSIONS {
        uuid id PK
        uuid role_id FK
        uuid permission_id FK
    }
```

### Document Management Context

```mermaid
erDiagram
    DOCUMENTS ||--o{ DOCUMENT_VERSIONS : "has"
    DOCUMENTS ||--o{ DOCUMENT_APPROVALS : "requires"
    DOCUMENTS ||--o{ DOCUMENT_REVIEWS : "scheduled"
    DOCUMENTS ||--o{ DOCUMENT_ATTACHMENTS : "has"
    DOCUMENT_CATEGORIES ||--o{ DOCUMENTS : "classifies"
    
    DOCUMENTS {
        uuid id PK
        uuid tenant_id FK
        uuid category_id FK
        varchar document_number UK
        varchar title
        varchar status
        int current_version
        uuid current_version_id FK
        uuid owner_id FK
        date effective_date
        date review_due_date
        text[] tags
    }
    
    DOCUMENT_VERSIONS {
        uuid id PK
        uuid document_id FK
        int version_number
        varchar version_label
        jsonb content
        varchar content_format
        varchar file_path
        text change_description
    }
    
    DOCUMENT_APPROVALS {
        uuid id PK
        uuid document_id FK
        uuid document_version_id FK
        uuid reviewer_id FK
        uuid approver_id FK
        varchar review_status
        varchar approval_status
        timestamptz reviewed_at
        timestamptz approved_at
    }
    
    DOCUMENT_CATEGORIES {
        uuid id PK
        uuid tenant_id FK
        uuid parent_id FK
        varchar name
        varchar code_prefix
    }
```

### Project & Task Context

```mermaid
erDiagram
    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    PROJECTS ||--o{ MILESTONES : "has"
    PROJECTS ||--o{ TASKS : "contains"
    MILESTONES ||--o{ TASKS : "groups"
    TASKS ||--o{ TASK_COMMENTS : "has"
    TASKS ||--o{ TASK_TIME_ENTRIES : "tracks"
    TASKS }o--o{ TASKS : "parent of"
    
    PROJECTS {
        uuid id PK
        uuid tenant_id FK
        uuid project_type_id FK
        varchar project_number UK
        varchar name
        varchar status
        varchar priority
        uuid project_manager_id FK
        date start_date
        date end_date
        boolean is_hq_project
    }
    
    TASKS {
        uuid id PK
        uuid tenant_id FK
        uuid project_id FK
        uuid milestone_id FK
        uuid parent_task_id FK
        varchar task_number UK
        varchar title
        varchar status
        varchar priority
        varchar task_type
        uuid assignee_id FK
        decimal estimated_hours
        date due_date
    }
```

### Quality Management Context

```mermaid
erDiagram
    CAPAS ||--o{ CAPA_ACTIONS : "has"
    AUDITS ||--o{ AUDIT_TEAM_MEMBERS : "has"
    AUDITS ||--o{ AUDIT_CHECKLISTS : "has"
    AUDITS ||--o{ AUDIT_FINDINGS : "produces"
    NON_CONFORMANCES }o..|| CAPAS : "triggers"
    AUDIT_FINDINGS }o..|| CAPAS : "may trigger"
    
    CAPAS {
        uuid id PK
        uuid tenant_id FK
        varchar capa_number UK
        varchar title
        varchar capa_type
        varchar status
        varchar severity
        uuid owner_id FK
        text root_cause
        text corrective_action
        text preventive_action
    }
    
    CAPA_ACTIONS {
        uuid id PK
        uuid capa_id FK
        varchar action_type
        text description
        uuid assigned_to FK
        varchar status
        boolean effectiveness_verified
    }
    
    AUDITS {
        uuid id PK
        uuid tenant_id FK
        varchar audit_number UK
        varchar title
        varchar audit_type
        varchar status
        uuid lead_auditor_id FK
        date planned_start_date
        date planned_end_date
    }
```

### Training & Competency Context

```mermaid
erDiagram
    TRAINING_PROGRAMS ||--o{ TRAINING_MODULES : "contains"
    TRAINING_PROGRAMS ||--o{ TRAINING_RECORDS : "assigned to"
    USERS ||--o{ TRAINING_RECORDS : "completes"
    USERS ||--o{ USER_COMPETENCIES : "holds"
    COMPETENCIES ||--o{ USER_COMPETENCIES : "defines"
    COMPETENCIES ||--o{ ROLE_COMPETENCIES : "mapped in"
    
    TRAINING_PROGRAMS {
        uuid id PK
        uuid tenant_id FK
        varchar name
        varchar code UK
        varchar category
        boolean is_mandatory
        int recurrence_months
        varchar status
    }
    
    TRAINING_RECORDS {
        uuid id PK
        uuid tenant_id FK
        uuid user_id FK
        uuid program_id FK
        varchar status
        timestamptz started_at
        timestamptz completed_at
        timestamptz expires_at
        int score
        boolean passed
    }
    
    COMPETENCIES {
        uuid id PK
        uuid tenant_id FK
        varchar name
        varchar code UK
        boolean is_certifiable
        int expiry_months
    }
```

### Workflow Engine Context

```mermaid
erDiagram
    WORKFLOW_DEFINITIONS ||--o{ WORKFLOW_INSTANCES : "instantiates"
    WORKFLOW_INSTANCES ||--o{ WORKFLOW_TRANSITIONS : "records"
    WORKFLOW_INSTANCES ||--o{ WORKFLOW_ASSIGNMENTS : "creates"
    
    WORKFLOW_DEFINITIONS {
        uuid id PK
        uuid tenant_id FK
        varchar name
        varchar entity_type
        boolean is_active
        jsonb definition
    }
    
    WORKFLOW_INSTANCES {
        uuid id PK
        uuid tenant_id FK
        uuid definition_id FK
        varchar entity_type
        uuid entity_id
        varchar current_state
        varchar status
        jsonb context_data
    }
    
    WORKFLOW_TRANSITIONS {
        uuid id PK
        uuid instance_id FK
        varchar from_state
        varchar to_state
        varchar transition_name
        uuid performed_by FK
        timestamptz performed_at
    }
    
    WORKFLOW_ASSIGNMENTS {
        uuid id PK
        uuid instance_id FK
        uuid assignee_id FK
        varchar state
        varchar action
        varchar status
        timestamptz due_date
    }
```

---

## 4.3 Cross-Context Relationships

```
┌─────────────────────────────────────────────────────────────────────┐
│                     CROSS-CONTEXT DEPENDENCIES                       │
├───────────────────────┬─────────────────────────────────────────────┤
│ Source Context        │ Target Context & Dependency                 │
├───────────────────────┼─────────────────────────────────────────────┤
│ IAM                   │ → All contexts: tenant_id, user_id refs     │
│ Document Management   │ → Workflow Engine: workflow_instance_id     │
│                       │ → Non-Conformance: document_id (NCR source) │
│ Project Management    │ → Task Management: project_id               │
│                       │ → Quality: project_id (CAPA/NCR source)     │
│                       │ → Document: project metadata in tags        │
│ Task Management       │ → Workflow Engine: workflow_instance_id     │
│ Quality Management    │ → Workflow Engine: workflow_instance_id     │
│                       │ → CAPA ← NCR (trigger relationship)         │
│                       │ → CAPA ← Audit Finding (trigger relationship)│
│ Training & Competency │ → IAM: user_id, role refs                   │
│ Knowledge Base        │ → Workflow Engine: workflow_instance_id     │
│ Workflow Engine       │ → All contexts: orchestrates state changes  │
│ Audit Trail           │ → All contexts: records all mutations       │
│ Notification          │ → IAM: user_id (recipient)                  │
│                       │ → All contexts: entity_type + entity_id     │
└───────────────────────┴─────────────────────────────────────────────┘
```
