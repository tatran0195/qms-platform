# 09 — Workflow Engine Design

## 9.1 Overview

The Workflow Engine is a **configurable state machine** that drives the lifecycle of entities (documents, CAPAs, NCRs, tasks, audits). It supports:

- **Visual workflow design** (JSON-based definition)
- **Conditional transitions** (guards based on entity state or user role)
- **Parallel and serial approvals**
- **Timeouts and escalations**
- **Audit trail integration**
- **Real-time state updates** via Socket.IO

---

## 9.2 Workflow Definition Model

### Schema

A workflow definition is a JSON document stored in `workflow_definitions.definition`:

```json
{
  "version": 1,
  "name": "Document Approval Workflow",
  "entityType": "document",
  "states": {
    "draft": {
      "label": "Draft",
      "type": "initial",
      "allowedActions": ["submit_for_review", "delete"]
    },
    "in_review": {
      "label": "In Review",
      "type": "active",
      "allowedActions": ["request_changes", "approve_for_approval"],
      "assignments": [
        {
          "role": "reviewer",
          "action": "submit_review",
          "dueDays": 5
        }
      ],
      "onTimeout": {
        "afterDays": 7,
        "action": "escalate",
        "notify": ["qa_manager"]
      }
    },
    "pending_approval": {
      "label": "Pending Approval",
      "type": "active",
      "allowedActions": ["approve", "reject", "request_changes"],
      "assignments": [
        {
          "role": "approver",
          "action": "approve",
          "dueDays": 3,
          "type": "serial"
        }
      ]
    },
    "changes_requested": {
      "label": "Changes Requested",
      "type": "active",
      "allowedActions": ["resubmit", "withdraw"],
      "transitionsTo": "in_review"
    },
    "approved": {
      "label": "Approved",
      "type": "final",
      "allowedActions": ["publish"]
    },
    "rejected": {
      "label": "Rejected",
      "type": "final",
      "allowedActions": []
    },
    "published": {
      "label": "Published",
      "type": "terminal",
      "allowedActions": ["archive"]
    },
    "archived": {
      "label": "Archived",
      "type": "terminal",
      "allowedActions": ["restore"]
    }
  },
  "transitions": [
    {
      "id": "submit_for_review",
      "from": "draft",
      "to": "in_review",
      "label": "Submit for Review",
      "guard": {
        "type": "permission",
        "required": ["documents:create"]
      },
      "onEnter": ["notify_reviewer", "set_review_deadline"]
    },
    {
      "id": "request_changes",
      "from": "in_review",
      "to": "changes_requested",
      "label": "Request Changes",
      "guard": {
        "type": "role",
        "required": ["qa_manager", "reviewer"]
      },
      "requiresComment": true
    },
    {
      "id": "approve_for_approval",
      "from": "in_review",
      "to": "pending_approval",
      "label": "Approve for Approval",
      "guard": {
        "type": "role",
        "required": ["qa_manager", "reviewer"]
      }
    },
    {
      "id": "approve",
      "from": "pending_approval",
      "to": "approved",
      "label": "Approve",
      "guard": {
        "type": "role",
        "required": ["approver", "qa_manager"]
      },
      "onEnter": ["notify_owner", "log_approval"]
    },
    {
      "id": "reject",
      "from": "pending_approval",
      "to": "rejected",
      "label": "Reject",
      "guard": {
        "type": "role",
        "required": ["approver", "qa_manager"]
      },
      "requiresComment": true,
      "onEnter": ["notify_owner", "log_rejection"]
    },
    {
      "id": "resubmit",
      "from": "changes_requested",
      "to": "in_review",
      "label": "Resubmit",
      "guard": {
        "type": "permission",
        "required": ["documents:update"]
      }
    },
    {
      "id": "publish",
      "from": "approved",
      "to": "published",
      "label": "Publish",
      "guard": {
        "type": "role",
        "required": ["qa_manager"]
      },
      "onEnter": ["set_effective_date", "notify_all"]
    },
    {
      "id": "archive",
      "from": "published",
      "to": "archived",
      "label": "Archive",
      "guard": {
        "type": "role",
        "required": ["qa_manager"]
      }
    },
    {
      "id": "restore",
      "from": "archived",
      "to": "draft",
      "label": "Restore to Draft",
      "guard": {
        "type": "role",
        "required": ["qa_manager", "tenant_admin"]
      }
    }
  ]
}
```

---

## 9.3 Workflow Instance Lifecycle

```
┌─────────────────────────────────────────────────────────────────┐
│                    WORKFLOW INSTANCE LIFECYCLE                   │
│                                                                 │
│  Created → Running ──► Completed                                │
│              │            ▲                                     │
│              │            │                                     │
│              ├────► Cancelled                                   │
│              │                                                   │
│              └────► Error ──► (manual intervention needed)      │
│                                                                 │
│  States within Running:                                         │
│  ┌─────┐  action   ┌──────────┐  action   ┌──────────────┐     │
│  │Draft │ ────────► │In Review │ ────────► │Pending       │     │
│  │      │           │          │           │Approval      │     │
│  └─────┘           └──────────┘           └──────────────┘     │
│                            │                       │            │
│                     changes                 approve/reject       │
│                      requested                    │              │
│                            │                ┌─────┴─────┐        │
│                            ▼                │           │        │
│                     ┌──────────┐        ┌───▼──┐   ┌───▼───┐    │
│                     │Changes   │        │Approved│ │Rejected│   │
│                     │Requested │        └───┬───┘   └────────┘    │
│                     └──────────┘           │                      │
│                           │            publish                     │
│                           │               │                       │
│                           │          ┌────▼────┐                  │
│                           └──────────►Published│                  │
│                                      └────┬────┘                  │
│                                           │                       │
│                                      archive                      │
│                                           │                       │
│                                           ▼                       │
│                                      ┌─────────┐                  │
│                                      │Archived │                  │
│                                      └─────────┘                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 9.4 Workflow Engine Implementation

### Core Engine Service

```typescript
// modules/workflows/workflow-engine.ts
import { db } from '../../infrastructure/database/db';
import { WorkflowDefinition } from './types';
import { AppError } from '../../shared/utils/app-error';

export class WorkflowEngine {
  
  /**
   * Start a new workflow instance for an entity
   */
  async startInstance(
    tx: PoolClient,
    params: {
      definitionId: string;
      entityType: string;
      entityId: string;
      contextData?: Record<string, any>;
      startedBy?: string;
    }
  ): Promise<WorkflowInstance> {
    // 1. Load workflow definition
    const definition = await this.loadDefinition(tx, params.definitionId);
    
    // 2. Find initial state
    const initialState = this.findInitialState(definition);
    if (!initialState) {
      throw new AppError('Workflow definition has no initial state', 400);
    }
    
    // 3. Create workflow instance
    const instance = await tx.query(
      `INSERT INTO qms.workflow_instances 
       (tenant_id, definition_id, entity_type, entity_id, current_state, status, context_data, started_by, started_at)
       VALUES (current_setting('app.current_tenant_id')::UUID, $1, $2, $3, $4, 'running', $5, $6, NOW())
       RETURNING *`,
      [params.definitionId, params.entityType, params.entityId, initialState.id, 
       JSON.stringify(params.contextData || {}), params.startedBy]
    );
    
    // 4. Create initial assignments
    await this.createAssignments(tx, instance.rows[0], initialState);
    
    // 5. Log audit event
    await this.logTransition(tx, {
      instanceId: instance.rows[0].id,
      fromState: null,
      toState: initialState.id,
      transitionName: 'start',
      performedBy: params.startedBy,
      comments: 'Workflow started'
    });
    
    return instance.rows[0];
  }

  /**
   * Perform a workflow transition
   */
  async transition(
    tx: PoolClient,
    params: {
      instanceId: string;
      transitionId: string;
      performedBy: string;
      comments?: string;
      actionData?: Record<string, any>;
    }
  ): Promise<{ instance: WorkflowInstance; transition: WorkflowTransition }> {
    // 1. Load instance
    const instance = await this.loadInstance(tx, params.instanceId);
    if (!instance) throw new AppError('Workflow instance not found', 404);
    if (instance.status !== 'running') throw new AppError('Workflow is not running', 400);
    
    // 2. Load definition
    const definition = await this.loadDefinition(tx, instance.definition_id);
    
    // 3. Find matching transition
    const transition = definition.transitions.find(
      t => t.id === params.transitionId
    );
    if (!transition) throw new AppError('Invalid transition', 400);
    
    // 4. Validate current state matches transition.from
    if (transition.from !== instance.current_state) {
      throw new AppError(
        `Cannot transition from ${instance.current_state} using ${transition.id}`,
        400
      );
    }
    
    // 5. Evaluate guards
    const guardResult = await this.evaluateGuard(tx, transition, params.performedBy, instance);
    if (!guardResult.allowed) {
      throw new AppError(guardResult.reason || 'Guard evaluation failed', 403);
    }
    
    // 6. Check required comment
    if (transition.requiresComment && !params.comments) {
      throw new AppError('Comments are required for this transition', 400);
    }
    
    // 7. Execute transition
    const updatedInstance = await tx.query(
      `UPDATE qms.workflow_instances 
       SET current_state = $1, updated_at = NOW()
       WHERE id = $2 RETURNING *`,
      [transition.to, params.instanceId]
    );
    
    // 8. Record transition history
    await this.logTransition(tx, {
      instanceId: params.instanceId,
      fromState: instance.current_state,
      toState: transition.to,
      transitionName: transition.id,
      performedBy: params.performedBy,
      comments: params.comments,
      metadata: params.actionData
    });
    
    // 9. Complete existing assignments
    await this.completeAssignments(tx, params.instanceId);
    
    // 10. Create new assignments for target state
    const targetState = definition.states[transition.to];
    if (targetState && targetState.assignments) {
      await this.createAssignments(tx, updatedInstance.rows[0], targetState);
    }
    
    // 11. Execute onEnter actions
    if (transition.onEnter) {
      await this.executeActions(tx, transition.onEnter, updatedInstance.rows[0], params);
    }
    
    // 12. Check if terminal state
    if (targetState && (targetState.type === 'terminal' || targetState.type === 'final')) {
      await tx.query(
        `UPDATE qms.workflow_instances 
         SET status = 'completed', completed_at = NOW(), completed_by = $1
         WHERE id = $2`,
        [params.performedBy, params.instanceId]
      );
    }
    
    return {
      instance: updatedInstance.rows[0],
      transition
    };
  }

  /**
   * Evaluate guard conditions
   */
  private async evaluateGuard(
    tx: PoolClient,
    transition: any,
    userId: string,
    instance: any
  ): Promise<{ allowed: boolean; reason?: string }> {
    if (!transition.guard) return { allowed: true };
    
    switch (transition.guard.type) {
      case 'permission':
        return this.checkPermissionGuard(tx, transition.guard, userId);
      
      case 'role':
        return this.checkRoleGuard(tx, transition.guard, userId, instance);
      
      case 'expression':
        return this.checkExpressionGuard(transition.guard, instance);
      
      case 'custom':
        return this.checkCustomGuard(transition.guard, instance);
      
      default:
        return { allowed: true };
    }
  }

  /**
   * Execute workflow actions (notifications, updates, etc.)
   */
  private async executeActions(
    tx: PoolClient,
    actionNames: string[],
    instance: any,
    context: any
  ): Promise<void> {
    for (const actionName of actionNames) {
      switch (actionName) {
        case 'notify_reviewer':
          await this.notifyAssignees(tx, instance, 'reviewer');
          break;
        case 'notify_owner':
          await this.notifyEntityOwner(tx, instance);
          break;
        case 'notify_all':
          await this.notifyAllStakeholders(tx, instance);
          break;
        case 'set_effective_date':
          await this.setEffectiveDate(tx, instance);
          break;
        case 'log_approval':
          await this.logApprovalAction(tx, instance, context);
          break;
        case 'log_rejection':
          await this.logRejectionAction(tx, instance, context);
          break;
        case 'set_review_deadline':
          await this.setReviewDeadline(tx, instance);
          break;
      }
    }
  }
}
```

---

## 9.5 Guard Types

| Guard Type | Description | Example |
|-----------|-------------|---------|
| `permission` | Checks if user has a specific permission | `documents:approve` |
| `role` | Checks if user has a specific role in context | `qa_manager` |
| `expression` | Evaluates a condition against instance data | `context.severity === 'critical'` |
| `custom` | Calls a custom validation function | `isDocumentOwner(userId, instance.entityId)` |

---

## 9.6 Assignment Types

| Type | Description | Use Case |
|------|-------------|----------|
| `single` | One person can complete the action | Document approval |
| `any` | Any assignee can complete | Peer review |
| `all` | All assignees must complete | Multi-department approval |
| `serial` | Sequential completion required | Hierarchical approval chain |
| `parallel` | Concurrent completion allowed | Parallel reviews |

---

## 9.7 Pre-built Workflow Templates

### Document Approval Workflow
```
draft → in_review → pending_approval → approved → published → archived
                ↘ changes_requested ↗        ↘ rejected
```

### CAPA Workflow
```
open → investigating → action_planned → in_progress → pending_verification → effectiveness_check → closed
                                                                    ↘ rejected ↗
```

### NCR Workflow
```
identified → under_investigation → action_required → action_in_progress → verification_pending → closed
                                                                                        ↘ escalated
```

### Audit Workflow
```
planned → scheduled → in_progress → completed → closed
                              ↘ cancelled
```

### Task Workflow
```
todo → in_progress → in_review → done
              ↘ blocked ↗    ↘ cancelled
```

---

## 9.8 Workflow Designer UI

The frontend provides a **visual workflow designer** using a node-based editor:

```typescript
// components/workflow/WorkflowDesigner.tsx
import { useState } from 'react';
import { Node, Edge, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

interface WorkflowDesignerProps {
  definition: WorkflowDefinition | null;
  onSave: (definition: WorkflowDefinition) => void;
}

export function WorkflowDesigner({ definition, onSave }: WorkflowDesignerProps) {
  const [nodes, setNodes] = useState<Node[]>(definition ? buildNodes(definition) : []);
  const [edges, setEdges] = useState<Edge[]>(definition ? buildEdges(definition) : []);
  
  // Node types: state-node, transition-node, guard-node, action-node
  // Edge types: transition-edge
  
  return (
    <div>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodeChange}
        onEdgesChange={handleEdgeChange}
        nodeTypes={customNodeTypes}
      />
      <Button onClick={() => onSave(buildDefinition(nodes, edges))}>
        Save Workflow
      </Button>
    </div>
  );
}
```

---

## 9.9 Timeout & Escalation

```typescript
// infrastructure/workflow/timeout-checker.ts
import cron from 'node-cron';
import { db } from '../database/db';

// Run every hour
cron.schedule('0 * * * *', async () => {
  const overdueInstances = await db.query(
    `SELECT wi.*, wd.definition
     FROM qms.workflow_instances wi
     JOIN qms.workflow_definitions wd ON wi.definition_id = wd.id
     WHERE wi.status = 'running'
       AND wi.current_state IN (
         SELECT state->>'id'
         FROM jsonb_array_elements(wd.definition->'states') state
         WHERE state->'onTimeout' IS NOT NULL
       )
       AND wi.updated_at < NOW() - INTERVAL '7 days'`
  );
  
  for (const instance of overdueInstances.rows) {
    const state = instance.definition.states[instance.current_state];
    const timeout = state.onTimeout;
    
    // Execute escalation
    await escalateWorkflow(instance.id, timeout);
  }
});

async function escalateWorkflow(instanceId: string, timeout: any) {
  // 1. Create escalation notification
  await db.query(
    `INSERT INTO qms.notifications (tenant_id, user_id, type, title, message, priority)
     SELECT tenant_id, user_id, 'workflow_escalation', $2, $3, 'high'
     FROM UNNEST($4::text[]) AS user_id`,
    [instanceId, 'Workflow Escalation', `Workflow ${instanceId} has timed out`, timeout.notify]
  );
  
  // 2. Execute escalation action
  if (timeout.action === 'escalate') {
    // Auto-transition to escalation state or notify managers
  }
}
```
