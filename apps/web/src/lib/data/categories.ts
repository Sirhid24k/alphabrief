/**
 * A category for a subnet, matched by keyword from the subnet's own on-chain
 * name and description.
 *
 * Taostats has no categories (its `tags` field is always null), so until the
 * brief classifies a subnet with evidence, this gives the explorer something
 * to group and filter by. It is a label, not a judgement: the rules are short,
 * ordered, and listed here, and a subnet whose description matches none of
 * them has no category. `subnets.category`, once a later session fills it,
 * takes precedence over this.
 *
 * Pure: no network and no clock.
 */

export const CATEGORIES = [
  "Inference",
  "Compute",
  "Training",
  "Agents",
  "Data",
  "Finance",
  "Forecasting",
  "Media",
  "Science",
  "Security",
] as const;

export type Category = (typeof CATEGORIES)[number];

/**
 * First match wins, so the order is part of the rules. A narrow subject
 * (robotics, trading, video) is tested before a broad one, and Data and
 * Compute each appear twice: once early for their unmistakable words
 * ("scraping", "GPU"), once last for their general ones ("data", "cloud").
 */
const RULES: ReadonlyArray<readonly [Category, RegExp]> = [
  ["Science", /\b(robot\w*|genom\w*|drug discovery|quantum|conjectures?|scientific|simulations?|silicon|chips?|physical ai)\b/],
  ["Security", /\b(alignment|red ?team|cybersecurity|exploits?|privacy|ai detection|humanhood)\b/],
  ["Finance", /\b(trad\w+|traders?|liquidity|exchange|aum|prop firms?|prediction markets?|market intelligence|financial markets?|hyperliquid)\b/],
  ["Forecasting", /\b(forecast\w*|predictive|prediction|time series|weather)\b/],
  ["Media", /\b(video|visual|3d|audio|music|image\w*|camera|creators?|aigc|translation|frame)\b/],
  ["Data", /\b(scrap\w+|rag|search engine|tagging)\b/],
  ["Compute", /\b(gpus?|cpu|bandwidth|storage)\b/],
  ["Agents", /\b(agents?|agentic|software[- ]engineering|software development|coding|codebases?|mcp|software factories)\b/],
  ["Training", /\b(training|train|fine-?tun\w*|automl|compress\w*|pretraining|reinforcement learning|rl|gguf\w*|distill\w*|small models?)\b/],
  ["Inference", /\b(inference|llm routers?|language models?|drop-in access|decision models?)\b/],
  ["Data", /\b(datasets?|data|search|research)\b/],
  ["Compute", /\b(compute|computing|cloud|servers?|kubernetes|k8s|tee|computer)\b/],
];

/** The category the rules give this text, or null when none of them matches. */
export function deriveCategory(name: string | null | undefined, description: string | null | undefined): Category | null {
  const text = `${name ?? ""} ${description ?? ""}`.toLowerCase().replace(/\s+/g, " ").trim();
  if (!text) return null;
  for (const [category, pattern] of RULES) {
    if (pattern.test(text)) return category;
  }
  return null;
}

/**
 * The category to show: the stored one if a later session set it, else the
 * keyword match.
 */
export function categoryOf(subnet: {
  category?: string | null;
  name?: string | null;
  description?: string | null;
}): string | null {
  const stored = subnet.category?.trim();
  return stored ? stored : deriveCategory(subnet.name, subnet.description);
}
