import OpenAI from "openai";
import { z } from "zod";

const classificationSchema = z.object({
  category: z.string(),
  confidence: z.number().min(0).max(1),
  priority: z.enum(["Low", "Normal", "High", "Urgent"]),
  needsApproval: z.boolean(),
  reason: z.string()
});

export type Classification = z.infer<typeof classificationSchema> & {
  source: "openai" | "fallback";
};

type ResponsesClient = {
  responses: {
    create: (input: Record<string, unknown>) => Promise<{ output_text: string }>;
  };
};

function keywordFallback(input: Record<string, unknown>, categories: string[]): Classification {
  const text = JSON.stringify(input).toLowerCase();
  const category =
    categories.find((candidate) => text.includes(candidate.toLowerCase())) ??
    (/(access|login|permission|role)/.test(text) ? "Access" : undefined) ??
    (/(urgent|outage|escalat|angry)/.test(text) ? "Escalation" : undefined) ??
    categories.at(-1) ??
    "Other";
  const urgent = /(urgent|outage|critical|angry|executive)/.test(text);
  return {
    category,
    confidence: 0.62,
    priority: urgent ? "High" : "Normal",
    needsApproval: /(access|permission|manager|paid|sensitive)/.test(text),
    reason: "Deterministic keyword fallback was used because the AI service was unavailable.",
    source: "fallback"
  };
}

export async function classifyInput(
  input: Record<string, unknown>,
  options: { instructions?: string; categories?: string[] },
  client?: ResponsesClient
): Promise<Classification> {
  const categories = options.categories?.length ? options.categories : ["General", "Other"];
  try {
    const openai = client ?? new OpenAI();
    const response = await openai.responses.create({
      model: process.env.OPENAI_MODEL ?? "gpt-5.4-mini",
      instructions:
        options.instructions ??
        "Classify the business request. Be conservative when deciding whether human approval is required.",
      input: JSON.stringify({ request: input, allowedCategories: categories }),
      text: {
        format: {
          type: "json_schema",
          name: "workflow_classification",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["category", "confidence", "priority", "needsApproval", "reason"],
            properties: {
              category: { type: "string", enum: categories },
              confidence: { type: "number", minimum: 0, maximum: 1 },
              priority: { type: "string", enum: ["Low", "Normal", "High", "Urgent"] },
              needsApproval: { type: "boolean" },
              reason: { type: "string" }
            }
          }
        }
      }
    });
    return { ...classificationSchema.parse(JSON.parse(response.output_text)), source: "openai" };
  } catch (error) {
    console.warn("OpenAI classification failed; using deterministic fallback.", error instanceof Error ? error.message : error);
    return keywordFallback(input, categories);
  }
}

export function evaluateCondition(
  context: Record<string, unknown>,
  config: { field?: string; operator?: string; value?: unknown }
): boolean {
  const field = config.field ?? "needsApproval";
  const actual = field.split(".").reduce<unknown>((value, key) => {
    if (value && typeof value === "object") return (value as Record<string, unknown>)[key];
    return undefined;
  }, context);
  if (config.operator === "contains") return String(actual).toLowerCase().includes(String(config.value).toLowerCase());
  if (config.operator === "greaterThan") return Number(actual) > Number(config.value);
  return actual === (config.value ?? true);
}
