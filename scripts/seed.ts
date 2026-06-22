// Seed script — creates initial tenant, admin user, system roles, and permissions
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const DATABASE_URL = process.env.DATABASE_URL || 'postgres://qms_user:qms_password@localhost:5432/qms';

async function seed() {
  const pool = new Pool({ connectionString: DATABASE_URL });

  console.log('🌱 Seeding database...');

  // 1. Create default tenant
  const tenantResult = await pool.query(`
    INSERT INTO qms.tenants (name, slug, code, status, settings)
    VALUES ($1, $2, $3, 'active', $4)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
  `, ['CAE Engineering', 'cae-eng', 'CAE', JSON.stringify({ documentNumberFormat: '{prefix}-{year}-{seq}' })]);

  const tenantId = tenantResult.rows[0]?.id;
  if (!tenantId) {
    console.log('Tenant already exists, fetching...');
    const existing = await pool.query("SELECT id FROM qms.tenants WHERE slug = 'cae-eng'");
    if (!existing.rows[0]) throw new Error('Failed to get tenant ID');
  }
  const tenantIdFinal = tenantId || (await pool.query("SELECT id FROM qms.tenants WHERE slug = 'cae-eng'")).rows[0].id;

  // 2. Create admin user
  const passwordHash = await bcrypt.hash('Admin@2026', 12);
  const userResult = await pool.query(`
    INSERT INTO qms.users (email, username, password_hash, display_name, status)
    VALUES ($1, $2, $3, $4, 'active')
    ON CONFLICT (email) DO NOTHING
    RETURNING id
  `, ['admin@cae-eng.com', 'admin', passwordHash, 'System Administrator']);

  const userId = userResult.rows[0]?.id || (await pool.query("SELECT id FROM qms.users WHERE email = 'admin@cae-eng.com'")).rows[0].id;

  // 3. Create system roles
  const roles = [
    { name: 'super_admin', slug: 'super-admin', desc: 'System-level administrator' },
    { name: 'tenant_admin', slug: 'tenant-admin', desc: 'Tenant-level administrator' },
    { name: 'qa_manager', slug: 'qa-manager', desc: 'Quality assurance manager' },
    { name: 'qa_auditor', slug: 'qa-auditor', desc: 'Quality auditor' },
    { name: 'project_manager', slug: 'project-manager', desc: 'Project lead' },
    { name: 'engineer', slug: 'engineer', desc: 'CAE engineer' },
    { name: 'developer', slug: 'developer', desc: 'Software developer' },
    { name: 'viewer', slug: 'viewer', desc: 'Read-only access' },
  ];

  for (const role of roles) {
    await pool.query(`
      INSERT INTO qms.roles (tenant_id, name, slug, description, is_system)
      VALUES ($1, $2, $3, $4, true)
      ON CONFLICT (tenant_id, name) DO NOTHING
    `, [tenantIdFinal, role.name, role.slug, role.desc]);
  }

  // 4. Create system permissions
  const permissions = [
    ['users', 'create'], ['users', 'read'], ['users', 'update'], ['users', 'delete'], ['users', 'export'],
    ['roles', 'create'], ['roles', 'read'], ['roles', 'update'], ['roles', 'delete'],
    ['documents', 'create'], ['documents', 'read'], ['documents', 'update'], ['documents', 'delete'],
    ['documents', 'approve'], ['documents', 'reject'], ['documents', 'export'], ['documents', 'publish'], ['documents', 'archive'],
    ['projects', 'create'], ['projects', 'read'], ['projects', 'update'], ['projects', 'delete'], ['projects', 'export'],
    ['tasks', 'create'], ['tasks', 'read'], ['tasks', 'update'], ['tasks', 'delete'], ['tasks', 'assign'], ['tasks', 'export'],
    ['capas', 'create'], ['capas', 'read'], ['capas', 'update'], ['capas', 'approve'], ['capas', 'reject'], ['capas', 'close'],
    ['ncrs', 'create'], ['ncrs', 'read'], ['ncrs', 'update'], ['ncrs', 'escalate'], ['ncrs', 'resolve'],
    ['workflows', 'create'], ['workflows', 'read'], ['workflows', 'update'], ['workflows', 'delete'],
    ['audit_log', 'read'], ['audit_log', 'export'],
    ['training', 'create'], ['training', 'read'], ['training', 'update'], ['training', 'delete'],
    ['knowledge', 'create'], ['knowledge', 'read'], ['knowledge', 'update'], ['knowledge', 'delete'], ['knowledge', 'publish'],
  ];

  for (const [resource, action] of permissions) {
    await pool.query(`
      INSERT INTO qms.permissions (resource, action, description)
      VALUES ($1, $2, $3)
      ON CONFLICT (resource, action) DO NOTHING
    `, [resource, action, `${action} ${resource}`]);
  }

  // 5. Assign tenant_admin role to admin user
  const roleResult = await pool.query("SELECT id FROM qms.roles WHERE tenant_id = $1 AND slug = 'tenant-admin'", [tenantIdFinal]);
  if (roleResult.rows[0]) {
    await pool.query(`
      INSERT INTO qms.user_tenant_mappings (user_id, tenant_id, role_id, is_default)
      VALUES ($1, $2, $3, true)
      ON CONFLICT (user_id, tenant_id) DO NOTHING
    `, [userId, tenantIdFinal, roleResult.rows[0].id]);
  }

  // 6. Assign all permissions to tenant_admin role
  const tenantAdminRole = await pool.query("SELECT id FROM qms.roles WHERE slug = 'tenant-admin' AND tenant_id = $1", [tenantIdFinal]);
  if (tenantAdminRole.rows[0]) {
    const allPerms = await pool.query('SELECT id FROM qms.permissions');
    for (const perm of allPerms.rows) {
      await pool.query(`
        INSERT INTO qms.role_permissions (role_id, permission_id)
        VALUES ($1, $2)
        ON CONFLICT (role_id, permission_id) DO NOTHING
      `, [tenantAdminRole.rows[0].id, perm.id]);
    }
  }

  // ─── 7. Workflow Definitions ─────────────────────────────────────────
  console.log('   Creating workflow definitions...');

  // Document Approval Workflow
  await pool.query(`
    INSERT INTO qms.workflow_definitions (tenant_id, name, description, entity_type, definition, is_active, created_by)
    VALUES ($1, $2, $3, $4, $5, true, $6)
    ON CONFLICT DO NOTHING
  `, [
    tenantIdFinal,
    'Document Approval Workflow',
    'Standard ISO 9001 document review and approval lifecycle: Draft → In Review → Approved → Published. Supports rejection with resubmission.',
    'document',
    JSON.stringify({
      states: [
        { name: 'draft', label: 'Draft', isInitial: true, isFinal: false },
        { name: 'in_review', label: 'In Review', isInitial: false, isFinal: false, assignees: { roleId: 'qa_manager' } },
        { name: 'approved', label: 'Approved', isInitial: false, isFinal: false, assignees: { roleId: 'qa_manager' } },
        { name: 'published', label: 'Published', isInitial: false, isFinal: true },
        { name: 'rejected', label: 'Rejected', isInitial: false, isFinal: false },
        { name: 'archived', label: 'Archived', isInitial: false, isFinal: true },
      ],
      transitions: [
        { name: 'submit', label: 'Submit for Review', from: ['draft', 'rejected'], to: 'in_review', requireAssignee: false },
        { name: 'approve', label: 'Approve', from: ['in_review'], to: 'approved', requireAssignee: true, guard: 'isReviewer' },
        { name: 'reject', label: 'Reject', from: ['in_review'], to: 'rejected', requireAssignee: true, guard: 'isReviewer' },
        { name: 'publish', label: 'Publish', from: ['approved'], to: 'published', requireAssignee: true, guard: 'isApprover' },
        { name: 'archive', label: 'Archive', from: ['published'], to: 'archived', requireAssignee: true, guard: 'isAdmin' },
        { name: 'revise', label: 'Revise', from: ['rejected'], to: 'draft', requireAssignee: false },
      ],
    }),
    userId,
  ]);

  // CAPA Lifecycle Workflow
  await pool.query(`
    INSERT INTO qms.workflow_definitions (tenant_id, name, description, entity_type, definition, is_active, created_by)
    VALUES ($1, $2, $3, $4, $5, true, $6)
    ON CONFLICT DO NOTHING
  `, [
    tenantIdFinal,
    'CAPA Lifecycle Workflow',
    'Corrective and Preventive Action lifecycle per ISO 9001 Clause 10.2: Open → Investigation → Action Planned → Implementation → Verification → Effectiveness Check → Closed.',
    'capa',
    JSON.stringify({
      states: [
        { name: 'open', label: 'Open', isInitial: true, isFinal: false },
        { name: 'investigating', label: 'Investigating', isInitial: false, isFinal: false },
        { name: 'action_planned', label: 'Action Planned', isInitial: false, isFinal: false },
        { name: 'in_progress', label: 'In Progress', isInitial: false, isFinal: false },
        { name: 'pending_verification', label: 'Pending Verification', isInitial: false, isFinal: false },
        { name: 'effectiveness_check', label: 'Effectiveness Check', isInitial: false, isFinal: false },
        { name: 'closed', label: 'Closed', isInitial: false, isFinal: true },
        { name: 'rejected', label: 'Rejected', isInitial: false, isFinal: true },
      ],
      transitions: [
        { name: 'start_investigation', label: 'Start Investigation', from: ['open'], to: 'investigating' },
        { name: 'plan_action', label: 'Plan Action', from: ['investigating'], to: 'action_planned', guard: 'isQAManager' },
        { name: 'start_implementation', label: 'Start Implementation', from: ['action_planned'], to: 'in_progress' },
        { name: 'submit_for_verification', label: 'Submit for Verification', from: ['in_progress'], to: 'pending_verification' },
        { name: 'verify', label: 'Verify', from: ['pending_verification'], to: 'effectiveness_check', guard: 'isQAManager' },
        { name: 'verify_failed', label: 'Verification Failed', from: ['pending_verification'], to: 'in_progress' },
        { name: 'confirm_effective', label: 'Confirm Effective', from: ['effectiveness_check'], to: 'closed', guard: 'isQAManager' },
        { name: 'not_effective', label: 'Not Effective — Reopen', from: ['effectiveness_check'], to: 'investigating' },
        { name: 'reject_capa', label: 'Reject CAPA', from: ['open'], to: 'rejected', guard: 'isQAManager' },
      ],
    }),
    userId,
  ]);

  // NCR Workflow
  await pool.query(`
    INSERT INTO qms.workflow_definitions (tenant_id, name, description, entity_type, definition, is_active, created_by)
    VALUES ($1, $2, $3, $4, $5, true, $6)
    ON CONFLICT DO NOTHING
  `, [
    tenantIdFinal,
    'NCR Resolution Workflow',
    'Non-Conformance Report lifecycle: Identified → Investigation → Action Required → Action In Progress → Verification → Closed.',
    'non_conformance',
    JSON.stringify({
      states: [
        { name: 'identified', label: 'Identified', isInitial: true, isFinal: false },
        { name: 'under_investigation', label: 'Under Investigation', isInitial: false, isFinal: false },
        { name: 'action_required', label: 'Action Required', isInitial: false, isFinal: false },
        { name: 'action_in_progress', label: 'Action In Progress', isInitial: false, isFinal: false },
        { name: 'verification_pending', label: 'Verification Pending', isInitial: false, isFinal: false },
        { name: 'closed', label: 'Closed', isInitial: false, isFinal: true },
        { name: 'escalated', label: 'Escalated', isInitial: false, isFinal: false },
      ],
      transitions: [
        { name: 'investigate', label: 'Start Investigation', from: ['identified'], to: 'under_investigation' },
        { name: 'require_action', label: 'Require Action', from: ['under_investigation'], to: 'action_required', guard: 'isQAManager' },
        { name: 'start_action', label: 'Start Action', from: ['action_required'], to: 'action_in_progress' },
        { name: 'submit_verification', label: 'Submit for Verification', from: ['action_in_progress'], to: 'verification_pending' },
        { name: 'verify_close', label: 'Verify & Close', from: ['verification_pending'], to: 'closed', guard: 'isQAManager' },
        { name: 'verify_reopen', label: 'Verification Failed', from: ['verification_pending'], to: 'action_required' },
        { name: 'escalate', label: 'Escalate', from: ['identified', 'under_investigation'], to: 'escalated', guard: 'isEngineer' },
        { name: 'de_escalate', label: 'De-escalate', from: ['escalated'], to: 'under_investigation', guard: 'isQAManager' },
      ],
    }),
    userId,
  ]);

  // Training Compliance Workflow
  await pool.query(`
    INSERT INTO qms.workflow_definitions (tenant_id, name, description, entity_type, definition, is_active, created_by)
    VALUES ($1, $2, $3, $4, $5, true, $6)
    ON CONFLICT DO NOTHING
  `, [
    tenantIdFinal,
    'Training Compliance Workflow',
    'Training program lifecycle for ISO 9001 competency requirements: Draft → Active → In Progress → Completed → Expired.',
    'training_record',
    JSON.stringify({
      states: [
        { name: 'draft', label: 'Draft', isInitial: true, isFinal: false },
        { name: 'active', label: 'Active', isInitial: false, isFinal: false },
        { name: 'in_progress', label: 'In Progress', isInitial: false, isFinal: false },
        { name: 'completed', label: 'Completed', isInitial: false, isFinal: true },
        { name: 'expired', label: 'Expired', isInitial: false, isFinal: true },
      ],
      transitions: [
        { name: 'activate', label: 'Activate', from: ['draft'], to: 'active', guard: 'isQAManager' },
        { name: 'start', label: 'Start Training', from: ['active'], to: 'in_progress' },
        { name: 'complete', label: 'Complete', from: ['in_progress'], to: 'completed' },
        { name: 'expire', label: 'Mark Expired', from: ['active', 'in_progress'], to: 'expired', guard: 'isSystem' },
        { name: 'renew', label: 'Renew', from: ['expired'], to: 'draft', guard: 'isQAManager' },
      ],
    }),
    userId,
  ]);

  // ─── 8. Document Categories ──────────────────────────────────────────
  console.log('   Creating document categories...');

  const categories = [
    { name: 'Quality Manual', code: 'QM', desc: 'ISO 9001 quality management system documentation' },
    { name: 'Procedures', code: 'PR', desc: 'Standard operating procedures' },
    { name: 'Work Instructions', code: 'WI', desc: 'Detailed work instructions for specific tasks' },
    { name: 'Forms & Templates', code: 'FM', desc: 'Blank forms and templates' },
    { name: 'CAE Methods', code: 'CAE', desc: 'CAE simulation methodology documents' },
    { name: 'Software Standards', code: 'SW', desc: 'Software development standards and guidelines' },
    { name: 'Audit Reports', code: 'AR', desc: 'Internal and external audit reports' },
    { name: 'Training Materials', code: 'TR', desc: 'Training programs and competency records' },
  ];

  for (const cat of categories) {
    await pool.query(`
      INSERT INTO qms.document_categories (tenant_id, name, code_prefix, description)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (tenant_id, code_prefix) DO NOTHING
    `, [tenantIdFinal, cat.name, cat.code, cat.desc]);
  }

  await pool.end();
  console.log('✅ Seed completed successfully!');
  console.log(`   Tenant: CAE Engineering (cae-eng)`);
  console.log(`   Admin:  admin@cae-eng.com / Admin@2026`);
  console.log(`   Workflows: Document Approval, CAPA Lifecycle, NCR Resolution, Training Compliance`);
  console.log(`   Categories: ${categories.length} document categories`);
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
