import { describe, expect, it } from "vitest";
import { runMockIntegration } from "./mockIntegrations";

describe("mock integrations", () => {
  it("never performs an external side effect", async () => {
    const result = await runMockIntegration("oracle", "create_learning_assignment", {
      requester: "Priya Nair"
    });
    expect(result.simulated).toBe(true);
    expect(result.reference).toMatch(/^mock_oracle_/);
    expect(result.message).toContain("Oracle Fusion");
  });
});
