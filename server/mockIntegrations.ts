export type IntegrationName = "gmail" | "slack" | "whatsapp" | "oracle";

export type IntegrationResult = {
  integration: IntegrationName;
  action: string;
  simulated: true;
  reference: string;
  message: string;
};

export async function runMockIntegration(
  integration: IntegrationName,
  action: string,
  payload: Record<string, unknown>
): Promise<IntegrationResult> {
  await new Promise((resolve) => setTimeout(resolve, 90));
  const recipient = String(payload.email ?? payload.requester ?? payload.customer ?? "workflow recipient");
  const messages: Record<IntegrationName, string> = {
    gmail: `Draft email prepared for ${recipient}`,
    slack: `Slack notification queued for #operations`,
    whatsapp: `WhatsApp template message queued for ${recipient}`,
    oracle: `Oracle Fusion mock action “${action}” accepted`
  };
  return {
    integration,
    action,
    simulated: true,
    reference: `mock_${integration}_${Date.now().toString(36)}`,
    message: messages[integration]
  };
}
