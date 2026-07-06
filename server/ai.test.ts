import { describe, expect, it } from "vitest";
import { classifyInput, evaluateCondition } from "./ai";

describe("AI classification fallback", () => {
  it("returns a deterministic classification when the Responses API fails", async () => {
    const client = {
      responses: {
        create: async () => {
          throw new Error("network unavailable");
        }
      }
    };
    const result = await classifyInput(
      { request: "Urgent access permission needed for the finance course" },
      { categories: ["Access", "Content", "Other"] },
      client
    );
    expect(result.source).toBe("fallback");
    expect(result.category).toBe("Access");
    expect(result.priority).toBe("High");
    expect(result.needsApproval).toBe(true);
  });
});

describe("condition evaluator", () => {
  it("reads nested workflow context fields", () => {
    expect(
      evaluateCondition(
        { classification: { needsApproval: true } },
        { field: "classification.needsApproval", operator: "equals", value: true }
      )
    ).toBe(true);
  });

  it("supports contains comparisons", () => {
    expect(
      evaluateCondition(
        { classification: { priority: "High" } },
        { field: "classification.priority", operator: "contains", value: "high" }
      )
    ).toBe(true);
  });
});
