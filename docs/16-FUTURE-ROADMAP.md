# 16 — Future Roadmap

## 16.1 Overview

This roadmap defines the evolution of the QMS Platform beyond MVP, prioritized by business value and ISO 9001 compliance requirements. Each phase builds on the foundation established in the MVP.

---

## 16.2 Phase 7: Audit & Training (Months 7-8)

### 7.1 Audit Management Module

| Feature | Priority | ISO 9001 Clause | Description |
|---------|----------|-----------------|-------------|
| **Audit CRUD** | P0 | 9.2 | Create, schedule, and manage internal/external audits |
| **Audit Types** | P0 | 9.2 | Internal, external, supplier, certification, process audits |
| **Audit Team** | P0 | 9.2 | Assign lead auditor, auditors, observers |
| **Audit Checklists** | P0 | 9.2 | Pre-built checklists mapped to ISO 9001 clauses |
| **Audit Findings** | P0 | 9.2 | Record conformities, non-conformities, observations, OFIs |
| **Finding → CAPA Link** | P0 | 10.2 | Automatically create CAPA from audit finding |
| **Audit Report Generation** | P1 | 9.2 | PDF report with findings, statistics, recommendations |
| **Audit Calendar** | P1 | 9.2 | Visual calendar showing scheduled and past audits |
| **Audit Evidence Upload** | P1 | 9.2 | Attach files, photos, screenshots to findings |
| **Audit Schedule Templates** | P2 | 9.2 | Reusable audit schedules by type |
| **Supplier Audit Tracking** | P2 | 8.4 | Track supplier audit history and scores |

### 7.2 Training & Competency Module

| Feature | Priority | ISO 9001 Clause | Description |
|---------|----------|-----------------|-------------|
| **Training Programs** | P0 | 7.2 | Create and manage training curricula |
| **Training Modules** | P0 | 7.2 | Individual training units (document, video, quiz, workshop) |
| **Training Assignment** | P0 | 7.2 | Assign training to users or roles |
| **Training Records** | P0 | 7.2 | Track completion, scores, certificates |
| **Competency Framework** | P0 | 7.2 | Define competencies with required levels |
| **Competency Matrix** | P0 | 7.2 | Map roles to required competencies |
| **User Competency Profile** | P0 | 7.2 | Track individual competencies and validation |
| **Training Expiry Alerts** | P1 | 7.2 | Notifications for upcoming competency expirations |
| **Quiz/Assessment Engine** | P1 | 7.2 | Built-in quizzes with scoring |
| **Training Calendar** | P2 | 7.3 | Visual calendar for scheduled training sessions |
| **Training Reports** | P2 | 7.2 | Compliance reports, completion rates |
| **External Training Records** | P2 | 7.2 | Track certifications and external training |

### 7.3 Workflow Designer

| Feature | Priority | Description |
|---------|----------|-------------|
| **Visual Workflow Designer** | P1 | Node-based editor for creating workflows (drag-and-drop) |
| **Workflow Templates** | P1 | Pre-built templates for common processes |
| **Conditional Branching** | P1 | IF-THEN logic in workflows |
| **Parallel Approvals** | P1 | Multiple reviewers in parallel |
| **Escalation Rules** | P1 | Auto-escalate if not acted upon within SLA |
| **Custom Actions** | P2 | Webhook triggers, email actions, custom scripts |
| **Workflow Analytics** | P2 | Bottleneck analysis, cycle time tracking |

---

## 16.3 Phase 8: Advanced Features (Months 9-12)

### 8.1 Advanced Reporting & Analytics

| Feature | Priority | Description |
|---------|----------|-------------|
| **Dashboard Builder** | P1 | Customizable dashboards with drag-and-drop widgets |
| **Quality Metrics** | P1 | DPMO, first-pass yield, defect rate, CAPA closure rate |
| **Trend Analysis** | P1 | Time-series charts for quality trends |
| **Export Reports** | P1 | PDF, Excel, CSV export |
| **Scheduled Reports** | P2 | Auto-generate and email reports on schedule |
| **Custom SQL Queries** | P2 | Power users can write custom queries |
| **KPI Tracking** | P2 | Define and track key performance indicators |

### 8.2 External Integrations

| Feature | Priority | Description |
|---------|----------|-------------|
| **SSO / SAML** | P0 | Single sign-on with HQ identity provider |
| **LDAP / AD Sync** | P1 | Sync users from Active Directory |
| **Email Integration** | P1 | Send notifications via company email |
| **Webhook System** | P1 | Outbound webhooks for third-party integration |
| **API Gateway** | P1 | Rate-limited, authenticated API access |
| **ERP Integration** | P2 | SAP, Oracle, or other ERP system connectivity |
| **PLM Integration** | P2 | Product lifecycle management system connectivity |
| **Document Storage Sync** | P2 | Sync with SharePoint, Google Drive, or OneDrive |

### 8.3 Multi-Language Support

| Feature | Priority | Description |
|---------|----------|-------------|
| **UI Localization** | P1 | Vietnamese and English UI translations |
| **Content Localization** | P2 | Multi-language document content |
| **RTL Support** | P3 | Right-to-left language support |
| **Locale-aware Dates/Numbers** | P1 | Date, time, and number formatting by locale |

---

## 16.4 Phase 9: Platform Maturity (Months 13-18)

### 9.1 Mobile App

| Feature | Priority | Description |
|---------|----------|-------------|
| **React Native App** | P1 | Cross-platform mobile application |
| **Offline Mode** | P2 | View and edit documents offline |
| **Push Notifications** | P1 | Real-time mobile notifications |
| **Mobile-Optimized Document Viewer** | P1 | Read documents on mobile |
| **Photo Capture for Evidence** | P2 | Take photos for audit findings directly |
| **Mobile Task Management** | P2 | View and update tasks on the go |
| **Barcode/QR Scanner** | P3 | Scan equipment labels, document IDs |

### 9.2 Advanced Security

| Feature | Priority | Description |
|---------|----------|-------------|
| **2FA / MFA** | P0 | Two-factor authentication |
| **Audit Log Immutability** | P0 | Cryptographic chaining of audit records |
| **Data Encryption at Rest** | P0 | Transparent data encryption for PostgreSQL |
| **Session Management** | P1 | Device management, concurrent session limits |
| **IP Whitelisting** | P2 | Restrict access by IP range |
| **Data Masking** | P2 | Mask sensitive data in logs and exports |
| **Compliance Export** | P1 | Export all data for regulatory compliance |

### 9.3 AI-Powered Features

| Feature | Priority | Description |
|---------|----------|-------------|
| **Document Summarization** | P2 | AI-generated summaries of long documents |
| **Smart Search** | P2 | Semantic search across all content |
| **Anomaly Detection** | P3 | AI detection of unusual quality patterns |
| **Predictive CAPA** | P3 | Suggest CAPA actions based on historical data |
| **Auto-Tagging** | P2 | AI-generated document and article tags |
| **Content Suggestions** | P3 | Suggest related articles during document editing |

---

## 9.4 Scalability & Performance

| Feature | Priority | Description |
|---------|----------|-------------|
| **Read Replicas** | P1 | PostgreSQL read replica support |
| **Redis Caching** | P1 | Cache frequently accessed data |
| **CDN Integration** | P2 | Serve static assets via CDN |
| **Horizontal Scaling** | P1 | Multi-instance API deployment |
| **Connection Pooling** | P1 | PgBouncer for PostgreSQL |
| **Database Partitioning** | P2 | Partition audit_log by month |
| **Background Job Queue** | P2 | BullMQ for async processing |
| **Rate Limiting** | P1 | API rate limiting and throttling |
| **Request Tracing** | P2 | OpenTelemetry distributed tracing |

---

## 16.5 Roadmap Timeline

```
Month  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18
       ├────────────┤  ├────┤  ├───────────┤  ├────────────┤
       │  MVP       │  │Ph7 │  │   Phase 8 │  │  Phase 9   │
       │  (Phase 1-6) │ │Audit│  │ Advanced  │  │ Platform   │
       │              │  │Train│  │ Features  │  │ Maturity   │
       │              │  │Workflow│          │  │            │
       └────────────┘  └────┘  └───────────┘  └────────────┘

Release Points:
  M1: MVP Release (end of Month 6)
  M2: Audit + Training Release (end of Month 8)
  M3: Advanced Features Release (end of Month 12)
  M4: Platform Maturity Release (end of Month 18)
```

---

## 16.6 ISO 9001:2015 Compliance Coverage

### MVP Coverage (Phase 1-6)

| Clause | Title | Coverage | Status |
|--------|-------|----------|--------|
| 4.1 | Understanding the organization | Dashboard, project metadata | ⚠️ Partial |
| 4.2 | Interested parties | Project customer info | ⚠️ Partial |
| 4.3 | Scope | Project scope in metadata | ⚠️ Partial |
| 4.4 | QMS and processes | Workflow engine | ✅ Full |
| 5.1 | Leadership | Dashboard, reports | ⚠️ Partial |
| 5.2 | Policy | Document management | ✅ Full |
| 5.3 | Roles and responsibilities | RBAC system | ✅ Full |
| 6.1 | Risks and opportunities | CAPA system | ✅ Full |
| 7.1 | Resources | Project members | ⚠️ Partial |
| 7.2 | Competence | ❌ Deferred | ❌ Phase 7 |
| 7.3 | Awareness | Knowledge base | ⚠️ Partial |
| 7.5 | Documented information | Document management | ✅ Full |
| 8.1 | Operational planning | Project management | ✅ Full |
| 8.2 | Customer requirements | Project customer info | ⚠️ Partial |
| 8.3 | Design and development | Tasks, deliverables | ✅ Full |
| 8.4 | External providers | ❌ Deferred | ❌ Phase 8 |
| 8.5 | Production/service provision | Task execution | ✅ Full |
| 8.6 | Release of products | Document approval | ✅ Full |
| 8.7 | Nonconforming outputs | NCR management | ✅ Full |
| 9.1 | Monitoring and measurement | Dashboard, audit log | ⚠️ Partial |
| 9.2 | Internal audit | ❌ Deferred | ❌ Phase 7 |
| 9.3 | Management review | ❌ Deferred | ❌ Phase 8 |
| 10.1 | Improvement | CAPA system | ✅ Full |
| 10.2 | Nonconformity and corrective action | CAPA + NCR | ✅ Full |

### Full Coverage (Phase 7-8)

| Phase | New Clauses Covered |
|-------|-------------------|
| Phase 7 | 7.2 (Competence), 9.2 (Internal Audit), 8.4 (External Providers - partial) |
| Phase 8 | 9.3 (Management Review), 8.4 (External Providers - full), 6.1 (Risk - advanced) |

---

## 16.7 Technology Evolution

| Area | MVP | Phase 7 | Phase 8 | Phase 9 |
|------|-----|---------|---------|---------|
| **Frontend** | React 19 + Mantine | + Workflow Designer | + Advanced Charts | + React Native |
| **Backend** | HonoJS + TypeScript | + Webhook system | + API Gateway | + Rate limiting |
| **Database** | PostgreSQL + RLS | + Full-text search | + Read replicas | + Partitioning |
| **Cache** | In-memory only | Redis (optional) | Redis (required) | Redis Cluster |
| **Queue** | In-memory events | Background jobs | BullMQ | Distributed queue |
| **Search** | DB-based | + Full-text | + Semantic | + AI-powered |
| **Storage** | Local filesystem | + S3-compatible | + CDN | + Multi-region |
| **Monitoring** | Health checks | + Basic metrics | + OpenTelemetry | + APM |
| **CI/CD** | GitHub Actions | + Staging env | + Auto-deploy | + Blue-green |
| **Security** | JWT auth | + RBAC refinement | + SSO/SAML | + 2FA/MFA |
| **Testing** | Unit tests | + Integration tests | + E2E tests | + Load tests |

---

## 16.8 Business Value by Phase

| Phase | Primary Value | Secondary Value |
|-------|--------------|----------------|
| **MVP** | Document control, project tracking, basic quality management | Team collaboration, knowledge sharing |
| **Phase 7** | Audit management, training compliance, process automation | ISO 9001 certification readiness |
| **Phase 8** | Advanced analytics, external integrations, multi-language | Scalability, customer portal |
| **Phase 9** | Mobile access, AI features, enterprise-grade security | Market expansion, competitive advantage |

---

## 16.9 Success Metrics

| Metric | MVP Target | Phase 7 Target | Phase 9 Target |
|--------|-----------|---------------|---------------|
| **Document approval cycle time** | < 5 days | < 3 days | < 1 day |
| **CAPA closure rate (30 days)** | > 70% | > 85% | > 95% |
| **NCR resolution time** | < 15 days | < 10 days | < 5 days |
| **Training compliance rate** | N/A | > 90% | > 98% |
| **Audit finding closure rate** | N/A | > 80% | > 95% |
| **User adoption rate** | > 60% | > 80% | > 95% |
| **System uptime** | > 99% | > 99.5% | > 99.9% |
| **Average response time** | < 500ms | < 300ms | < 200ms |

---

## 16.10 Risk Mitigation

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| **User resistance to QMS processes** | High | Medium | Lightweight UI, minimal mandatory fields, training |
| **Complex workflow definitions** | Medium | Medium | Pre-built templates, visual designer, defaults |
| **Performance degradation with data growth** | High | Low | Indexing strategy, partitioning, caching |
| **Data integrity issues** | Critical | Low | RLS, audit trail, database constraints |
| **Integration complexity with HQ systems** | Medium | High | Anti-corruption layer, API contracts, mock services |
| **Security vulnerabilities** | Critical | Low | Regular audits, dependency scanning, least-privilege access |
| **Scope creep** | High | High | Strict MVP boundaries, phased delivery, change control |
| **Team knowledge gap** | Medium | Medium | Documentation, pair programming, knowledge sharing sessions |