# 15 — MVP Scope

## 15.1 Overview

The Minimum Viable Product (MVP) focuses on delivering the core quality management capabilities needed for day-to-day operations. Non-essential features are deferred to later phases.

### MVP Guiding Principles

1. **ISO 9001 Foundation**: Cover minimum clauses for basic certification readiness.
2. **Engineering-First**: Optimize for CAE engineering and software development workflows.
3. **Lightweight**: Minimal overhead; easy to adopt for teams.
4. **Multi-Tenant Ready**: Built from day one with proper tenant isolation.

---

## 15.2 MVP Feature Set

### Phase 1: Foundation (Weeks 1-4)

| Feature | Priority | Description |
|---------|----------|-------------|
| **IAM Setup** | P0 | Login, registration, password reset, JWT auth, RBAC basics |
| **Tenant Management** | P0 | Single tenant setup, tenant isolation (RLS) |
| **User Management** | P0 | CRUD users, assign roles, manage permissions |
| **Role Management** | P0 | Pre-built roles (admin, qa_manager, engineer, developer, viewer) |
| **Dashboard** | P1 | Overview with key metrics: open documents, active projects, pending CAPAs |
| **Audit Trail** | P0 | Immutable logging for all user actions |

**Deliverables**:
- PostgreSQL schema (core tables only)
- Auth flows (login, logout, refresh)
- RBAC middleware
- Basic dashboard
- Audit logging middleware
- Docker Compose setup for development

---

### Phase 2: Document Management (Weeks 5-8)

| Feature | Priority | Description |
|---------|----------|-------------|
| **Document CRUD** | P0 | Create, read, update, delete documents |
| **Document Categories** | P0 | Pre-built categories (Quality Manual, SOP, WI, Forms, Templates) |
| **Document Versioning** | P0 | Version creation, history, revert capability |
| **Document Numbering** | P0 | Auto-generate document numbers by category |
| **Document Status Flow** | P0 | Draft → In Review → Approved → Published → Archived |
| **Document Search** | P1 | Filter by status, category, owner, tags |
| **Markdown Editor** | P1 | Rich text editing for document content |
| **File Attachments** | P1 | Upload and download attachments |
| **Basic Approval** | P0 | Single-step approval workflow |

**Deliverables**:
- Document management module (frontend + backend)
- Version history UI (timeline view)
- Markdown editor with preview
- File upload/download
- Document list with filters
- Approval dialog

---

### Phase 3: Project & Task Management (Weeks 9-12)

| Feature | Priority | Description |
|---------|----------|-------------|
| **Project CRUD** | P0 | Create, read, update projects |
| **Project Types** | P0 | CAE Engineering, Software Development |
| **Project Status** | P0 | Planning → Active → On Hold → Completed |
| **HQ/Independent Flag** | P0 | Distinguish HQ-support vs independent projects |
| **Task CRUD** | P0 | Create, read, update, delete tasks |
| **Task Assignment** | P0 | Assign tasks to users |
| **Task Status** | P0 | Todo → In Progress → Done → Cancelled |
| **Task Board View** | P1 | Kanban-style task board |
| **Task Comments** | P1 | Discussion on tasks |
| **Time Logging** | P2 | Log hours against tasks |
| **My Tasks View** | P1 | Personal task dashboard |
| **Project Members** | P1 | Add/remove project members with roles |

**Deliverables**:
- Project list and detail views
- Task management module
- Kanban board (drag-and-drop)
- Task comments
- Time entry logging
- My Tasks page

---

### Phase 4: Knowledge Base (Weeks 13-15)

| Feature | Priority | Description |
|---------|----------|-------------|
| **KB Categories** | P0 | Hierarchical category structure |
| **Article CRUD** | P0 | Create, read, update, delete articles |
| **Article Publishing** | P0 | Draft → Published → Archived |
| **Article Versioning** | P1 | Version history for articles |
| **Full-Text Search** | P1 | Search across articles |
| **Comments** | P2 | Discussion on articles |
| **Tags** | P1 | Folksonomy tagging |
| **Helpful Feedback** | P2 | "Was this helpful?" tracking |

**Deliverables**:
- Knowledge base homepage
- Article editor (Markdown)
- Category navigation
- Search functionality
- Tag management

---

### Phase 5: Quality Management (Weeks 16-20)

| Feature | Priority | Description |
|---------|----------|-------------|
| **CAPA CRUD** | P0 | Create, read, update CAPAs |
| **CAPA Workflow** | P0 | Open → Investigating → Action Planned → In Progress → Closed |
| **CAPA Actions** | P0 | Action items linked to CAPA |
| **NCR CRUD** | P0 | Create, read, update Non-Conformance Reports |
| **NCR Workflow** | P0 | Identified → Under Investigation → Action Required → Resolved → Closed |
| **NCR → CAPA Link** | P0 | Create CAPA from NCR |
| **CAPA Dashboard** | P1 | Overview of open/in-progress/closed CAPAs |
| **NCR Dashboard** | P1 | Overview of open/resolved NCRs |
| **Severity Classification** | P0 | Minor, Major, Critical |

**Deliverables**:
- CAPA management module
- NCR management module
- CAPA action item tracking
- NCR → CAPA linking
- Quality dashboard

---

### Phase 6: Notifications & Real-time (Weeks 21-23)

| Feature | Priority | Description |
|---------|----------|-------------|
| **In-App Notifications** | P0 | Notification bell, list, mark as read |
| **Socket.IO Integration** | P0 | Real-time updates for documents, tasks, CAPAs |
| **Typing Indicators** | P2 | Show when others are editing documents |
| **Online Status** | P1 | Show user online/offline status |
| **Email Notifications** | P1 | Email for important events |

**Deliverables**:
- Notification center UI
- Socket.IO server setup
- Real-time event broadcasting
- Email notification service (SMTP)

---

## 15.3 MVP Scope Boundaries

### In Scope ✅
- Single tenant (multi-tenant architecture ready)
- Core document management with versioning
- Basic project and task management
- Knowledge base with search
- CAPA and NCR management
- In-app notifications
- Real-time updates via Socket.IO
- Audit trail (immutable)
- RBAC with pre-built roles
- Responsive UI (desktop + mobile)

### Out of Scope ❌
- Audit management module (Phase 7)
- Training & competency module (Phase 7)
- Advanced workflow designer (Phase 7)
- External system integrations (Phase 8)
- SSO/SAML integration (Phase 8)
- Advanced reporting & analytics (Phase 8)
- Mobile app (Phase 9)
- API rate limiting & throttling (Phase 7)
- Multi-language support (Phase 8)
- Automated document review reminders (Phase 7)

---

## 15.4 MVP Timeline

```
Week  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24
      ├─────┤  ├───────────┤  ├───────────┤  ├────┤  ├───────────┤  ├────┤  │
      │Phase│  │  Phase 2  │  │  Phase 3  │  │Ph4 │  │  Phase 5  │  │Ph6 │  │
      │  1  │  │ Documents │  │  Projects │  │ KB │  │  Quality  │  │Notif│  │
      │Foundation         │  │  & Tasks   │  │Knowledge        │  │& Real-time│
      └─────┘  └───────────┘  └───────────┘  └────┘  └───────────┘  └────┘  │
                                                                            │
      Milestone: Alpha Release ──────────────────────────────────────────────┘
      Milestone: Beta Release ────────────────────────────────────────────────┘
      Milestone: MVP Release ─────────────────────────────────────────────────┘
```

### Key Milestones

| Milestone | Target Date | Deliverables |
|-----------|-------------|--------------|
| **Alpha** | Week 12 | Auth, IAM, Documents (basic), Projects (basic), Audit Trail |
| **Beta** | Week 18 | Documents (full), Projects (full), Tasks, KB (basic), CAPA/NCR (basic) |
| **MVP** | Week 24 | All Phase 1-6 features complete, production-ready |

---

## 15.5 MVP Team Requirements

| Role | Count | Responsibilities |
|------|-------|-----------------|
| Frontend Developer | 2 | React components, Mantine UI, routing, state management |
| Backend Developer | 2 | HonoJS APIs, PostgreSQL, RBAC, audit logging |
| Full-Stack Developer | 1 | Integration, Socket.IO, deployment, testing |
| QA Engineer | 1 | Testing (manual + automated), ISO compliance checks |
| DevOps Engineer | 0.5 | CI/CD, Docker, infrastructure, monitoring |
| UX/UI Designer | 0.5 | Wireframes, prototypes, design system |

**Total**: ~6 FTE for 24 weeks

---

## 15.6 MVP Acceptance Criteria

### Must Have (P0)
- [ ] Users can log in and authenticate
- [ ] Documents can be created, versioned, and approved
- [ ] Projects can be created with tasks
- [ ] Tasks can be assigned and tracked
- [ ] CAPAs and NCRs can be created and managed
- [ ] All actions are logged in the audit trail
- [ ] RBAC restricts access based on user role
- [ ] Data is isolated per tenant (RLS)
- [ ] System is responsive on desktop and mobile

### Should Have (P1)
- [ ] Document search and filtering
- [ ] Task board (Kanban view)
- [ ] Knowledge base with search
- [ ] In-app notifications
- [ ] Real-time updates via Socket.IO
- [ ] Dashboard with key metrics

### Could Have (P2)
- [ ] Time logging on tasks
- [ ] Article comments
- [ ] Helpful feedback on articles
- [ ] Typing indicators
- [ ] User online status

---

## 15.7 MVP Technology Checklist

- [x] React 19 + Vite + TypeScript
- [x] Mantine v9 UI components
- [x] React Query for server state
- [x] React Router v7 for routing
- [x] HonoJS backend with TypeScript
- [x] PostgreSQL 16+ with RLS
- [x] Zod validation
- [x] JWT authentication
- [x] Socket.IO for real-time
- [x] Docker Compose for development
- [x] pnpm workspaces (monorepo)
- [x] ESLint + Prettier
- [x] Basic CI/CD pipeline
