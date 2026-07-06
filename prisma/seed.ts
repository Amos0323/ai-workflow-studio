import { PrismaClient } from "@prisma/client";
import type { WorkflowEdge, WorkflowNode } from "../src/shared/types";

const prisma = new PrismaClient();

const node = (
  id: string,
  type: WorkflowNode["type"],
  label: string,
  x: number,
  y: number,
  config: WorkflowNode["data"]["config"] = {}
): WorkflowNode => ({ id, type, position: { x, y }, data: { label, config } });

const edge = (
  source: string,
  target: string,
  sourceHandle?: string,
  label?: string
): WorkflowEdge => ({
  id: `e-${source}-${target}-${sourceHandle ?? "default"}`,
  source,
  target,
  sourceHandle,
  label,
  type: "smoothstep"
});

const onboardingNodes = [
  node("on-trigger", "trigger", "New employee added", 60, 180),
  node(
    "on-ai",
    "aiClassification",
    "Classify onboarding needs",
    340,
    180,
    {
      categories: ["Standard", "Contractor", "Executive", "Other"],
      instructions: "Classify the employee onboarding request and flag sensitive or executive access.",
      fallback: "keywordClassification"
    }
  ),
  node("on-condition", "condition", "Sensitive access?", 640, 180, {
    field: "classification.needsApproval",
    operator: "equals",
    value: true
  }),
  node("on-approval", "humanApproval", "IT access approval", 930, 80),
  node("on-action", "action", "Send welcome pack", 930, 280, {
    integration: "gmail",
    action: "send_welcome_pack"
  }),
  node("on-end", "end", "Onboarding started", 1220, 280)
];

const oracleNodes = [
  node("or-trigger", "trigger", "Learning request received", 260, 40),
  node("or-ai", "aiClassification", "Classify request", 260, 170, {
    categories: ["Access", "Content", "Assignment", "Other"],
    instructions:
      "Analyze the Oracle Fusion learning request. Classify it and require human approval for access, paid courses, or manager-sensitive requests.",
    fallback: "humanApproval"
  }),
  node("or-condition", "condition", "Needs manager review?", 260, 300, {
    field: "classification.needsApproval",
    operator: "equals",
    value: true
  }),
  node("or-approval", "humanApproval", "Manager approval", 40, 450),
  node("or-action", "action", "Create Oracle learning assignment", 420, 560, {
    integration: "oracle",
    action: "create_learning_assignment"
  }),
  node("or-end", "end", "Request complete", 420, 700)
];

const supportNodes = [
  node("su-trigger", "trigger", "Support message received", 60, 180),
  node("su-ai", "aiClassification", "Assess urgency", 340, 180, {
    categories: ["Billing", "Technical", "Escalation", "Other"],
    instructions: "Classify the customer message and identify urgent escalation risk.",
    fallback: "keywordClassification"
  }),
  node("su-condition", "condition", "High priority?", 640, 180, {
    field: "classification.priority",
    operator: "contains",
    value: "High"
  }),
  node("su-action", "action", "Alert support lead", 930, 80, {
    integration: "slack",
    action: "notify_support_lead"
  }),
  node("su-whatsapp", "action", "Acknowledge customer", 930, 280, {
    integration: "whatsapp",
    action: "send_acknowledgement"
  }),
  node("su-end", "end", "Escalation routed", 1220, 180)
];

const templates = [
  {
    name: "Employee onboarding",
    description: "Classifies a new starter, checks sensitive access, and prepares a Gmail welcome pack.",
    nodes: onboardingNodes,
    edges: [
      edge("on-trigger", "on-ai"),
      edge("on-ai", "on-condition"),
      edge("on-condition", "on-approval", "yes", "Yes"),
      edge("on-condition", "on-action", "no", "No"),
      edge("on-approval", "on-action"),
      edge("on-action", "on-end")
    ],
    sampleInput: {
      employee: "Lerato Mokoena",
      email: "lerato@example.com",
      role: "Business analyst",
      department: "Finance",
      access: "Standard"
    }
  },
  {
    name: "Oracle Fusion learning request triage",
    description: "Classifies learning requests, pauses for approval, and mocks an Oracle assignment.",
    nodes: oracleNodes,
    edges: [
      edge("or-trigger", "or-ai"),
      edge("or-ai", "or-condition"),
      edge("or-condition", "or-approval", "yes", "Yes"),
      edge("or-condition", "or-action", "no", "No"),
      edge("or-approval", "or-action"),
      edge("or-action", "or-end")
    ],
    sampleInput: {
      requester: "Priya Nair",
      email: "priya.nair@example.com",
      course: "Oracle Financials Cloud: Payables",
      businessUnit: "Finance",
      request: "I need access to a paid Oracle Learning Cloud course. Manager approval is required."
    }
  },
  {
    name: "Customer support escalation",
    description: "Assesses customer urgency and sends mock Slack and WhatsApp notifications.",
    nodes: supportNodes,
    edges: [
      edge("su-trigger", "su-ai"),
      edge("su-ai", "su-condition"),
      edge("su-condition", "su-action", "yes", "Yes"),
      edge("su-condition", "su-whatsapp", "no", "No"),
      edge("su-action", "su-whatsapp"),
      edge("su-whatsapp", "su-end")
    ],
    sampleInput: {
      customer: "Nandi Dube",
      phone: "+27 82 000 0000",
      subject: "Payment captured twice",
      message: "Urgent: I was billed twice and need this escalated today."
    }
  }
];

async function main() {
  await prisma.approval.deleteMany();
  await prisma.stepLog.deleteMany();
  await prisma.workflowRun.deleteMany();
  await prisma.workflow.deleteMany();

  const workflows = [];
  for (const template of templates) {
    workflows.push(
      await prisma.workflow.create({
        data: {
          name: template.name,
          description: template.description,
          nodesJson: JSON.stringify(template.nodes),
          edgesJson: JSON.stringify(template.edges),
          sampleInput: JSON.stringify(template.sampleInput)
        }
      })
    );
  }

  for (let index = 0; index < 26; index += 1) {
    const workflow = workflows[index % workflows.length];
    const failed = index >= 24;
    const startedAt = new Date(Date.now() - (index + 2) * 43 * 60 * 1000);
    const run = await prisma.workflowRun.create({
      data: {
        workflowId: workflow.id,
        status: failed ? "FAILED" : "SUCCEEDED",
        inputJson: workflow.sampleInput,
        outputJson: failed ? null : JSON.stringify({ completed: true }),
        fallbackUsed: index === 2,
        startedAt,
        completedAt: new Date(startedAt.getTime() + 2200 + index * 40)
      }
    });
    await prisma.stepLog.create({
      data: {
        runId: run.id,
        nodeId: "seed-step",
        nodeName: failed ? "Mock action" : "Workflow completed",
        nodeType: failed ? "action" : "end",
        status: failed ? "FAILED" : "COMPLETED",
        message: failed
          ? "Mock integration returned a simulated error."
          : index === 2
            ? "Workflow completed with deterministic AI fallback."
            : "Workflow completed successfully.",
        error: failed ? "Simulated integration failure" : null,
        durationMs: 2200 + index * 40
      }
    });
  }

  const oracle = workflows[1];
  const pendingRun = await prisma.workflowRun.create({
    data: {
      workflowId: oracle.id,
      status: "AWAITING_APPROVAL",
      inputJson: oracle.sampleInput,
      startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000)
    }
  });
  const recommendation = {
    summary: "Route to Oracle Learning Cloud administrator",
    confidence: 0.88,
    category: "Access",
    priority: "Normal",
    needsApproval: true,
    reason:
      "The request is for enrollment in an Oracle Learning Cloud course. Manager approval is required because the course is paid and outside the requester’s current role responsibilities.",
    request: templates[1].sampleInput,
    source: "openai"
  };
  const steps = [
    ["or-trigger", "Learning request received", "trigger", "COMPLETED", "Trigger payload received."],
    ["or-ai", "Classify request", "aiClassification", "COMPLETED", "Request classified with the OpenAI Responses API."],
    ["or-condition", "Needs manager review?", "condition", "COMPLETED", "Condition matched Yes."],
    ["or-approval", "Manager approval", "humanApproval", "WAITING_APPROVAL", "Workflow paused for a human decision."]
  ];
  for (const [nodeId, nodeName, nodeType, status, message] of steps) {
    await prisma.stepLog.create({
      data: {
        runId: pendingRun.id,
        nodeId,
        nodeName,
        nodeType,
        status,
        message,
        outputJson: nodeType === "aiClassification" ? JSON.stringify(recommendation) : null,
        durationMs: nodeType === "aiClassification" ? 820 : 12
      }
    });
  }
  await prisma.approval.create({
    data: {
      runId: pendingRun.id,
      nodeId: "or-approval",
      title: "Oracle Fusion access request",
      recommendationJson: JSON.stringify(recommendation)
    }
  });
}

main()
  .then(() => console.log("Seeded Relay with 3 workflows, 27 runs, and 1 pending approval."))
  .finally(async () => prisma.$disconnect());
