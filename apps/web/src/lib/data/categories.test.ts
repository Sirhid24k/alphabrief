import { describe, expect, it } from "vitest";

import { CATEGORIES, categoryOf, deriveCategory } from "./categories";

/** Names and descriptions as the owners wrote them on chain, read from Taostats on Dec 10, 2026. */
const REAL: Array<[name: string, description: string, expected: string | null]> = [
  ["Chutes", "Breakthrough Serverless Compute for AI, At Scale.", "Compute"],
  ["Desearch", "Decentralized search engine", "Data"],
  ["Data Universe", "Scraping the world's social media data", "Data"],
  ["Hippius", "Blockchain-backed cloud: storage, VMs, and apps with unmatched transparency, trust, and power.", "Compute"],
  ["Targon", "Incentivized Compute Marketplace powered by the Targon Virtual Machine (TVM).", "Compute"],
  ["lium.io", "Agent-first GPU cloud. Rent NVIDIA GPUs via web, CLI, SDK, or API.", "Compute"],
  ["Ridges", "Software Engineering Agents", "Agents"],
  ["Gradients", "Best AutoML plaftorm in the world", "Training"],
  ["Instant", "Lighning Fast Uncensored Inference", "Inference"],
  ["Vanta", "The first decentralized & trustless liquidity and execution engine for prop firms and traders", "Finance"],
  ["Synth", "Predictive intelligence for financial markets and beyond", "Finance"],
  ["Zeus", "Pushing weather forecasts beyond state-of-the-art", "Forecasting"],
  ["Vidaio", "Next-Generation Video Processing Powered By AI", "Media"],
  ["NOVA", "Accelerating drug discovery.", "Science"],
  ["Nepher Robotics", "Pioneering Simulation-First Robotics Development", "Science"],
  ["Aurelius", "Decentralized Alignment of Artificial Intelligence", "Security"],
  ["Bitsec.ai", "find and fix exploits in codebases", "Security"],
  ["Apex", "The general intelligence platform", null],
  ["Enigma", "Breaking today to build tomorrow", null],
];

describe("deriveCategory", () => {
  it.each(REAL)("%s: %s", (name, description, expected) => {
    expect(deriveCategory(name, description)).toBe(expected);
  });

  it("tests a narrow subject before a broad one", () => {
    // "datasets" alone would be Data, and "privacy" alone would be Security.
    expect(deriveCategory("Unidroid", "Real and synthetic robotics datasets")).toBe("Science");
    expect(deriveCategory("NIOME", "privacy-safe genomic intelligence")).toBe("Science");
    // An agent product that rents GPUs is a compute subnet.
    expect(deriveCategory(null, "Agent-first GPU cloud")).toBe("Compute");
    // A RAG service that mentions agents is a data subnet.
    expect(deriveCategory("rec4ll", "a decentralized RAG and memory API for agents")).toBe("Data");
  });

  it("matches whole words only", () => {
    expect(deriveCategory("Storage", null)).toBe("Compute");
    expect(deriveCategory("Dragnet", "A drag race")).toBeNull();
    expect(deriveCategory("Framework", "Trains of thought")).toBeNull();
  });

  it("ignores case and line breaks", () => {
    expect(deriveCategory("X", "DECENTRALIZED\n  SEARCH\tENGINE")).toBe("Data");
  });

  it("uses the name when there is no description", () => {
    expect(deriveCategory("Terza Inference", null)).toBe("Inference");
    expect(deriveCategory("Quantum Compute", "")).toBe("Science");
  });

  it("gives no category when there is nothing to read or nothing matches", () => {
    expect(deriveCategory(null, null)).toBeNull();
    expect(deriveCategory("", "   ")).toBeNull();
    expect(deriveCategory("OnSale", "Reach out on Telegram for subnet sale.")).toBeNull();
  });

  it("only ever returns a listed category", () => {
    for (const [name, description] of REAL) {
      const category = deriveCategory(name, description);
      if (category !== null) expect(CATEGORIES).toContain(category);
    }
  });
});

describe("categoryOf", () => {
  it("prefers a stored category over the keyword match", () => {
    expect(categoryOf({ category: "Storage", name: "Hippius", description: "Blockchain-backed cloud" })).toBe("Storage");
  });

  it("falls back to the keyword match when nothing is stored", () => {
    expect(categoryOf({ category: null, name: "Desearch", description: "Decentralized search engine" })).toBe("Data");
    expect(categoryOf({ category: "  ", name: "Desearch", description: "Decentralized search engine" })).toBe("Data");
  });

  it("is null when neither gives one", () => {
    expect(categoryOf({ category: null, name: null, description: null })).toBeNull();
  });
});
