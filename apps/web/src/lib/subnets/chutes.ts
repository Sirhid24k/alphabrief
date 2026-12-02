/**
 * SN64 Chutes: the reasoning engine.
 *
 * OpenAI-compatible inference at https://llm.chutes.ai/v1. Agent planning, claim
 * extraction, verdicts, summaries and sentiment classification all run here.
 * Session 05 implements this module; every call goes through `registry.track`.
 */

import type { z } from "zod";

import { NotImplementedError } from "./registry";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  /** Model id. Defaults to the primary model, falling back down the chain. */
  model?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface ChatResult {
  content: string;
  model: string;
  usage: { promptTokens: number; completionTokens: number };
}

export async function chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResult> {
  void messages;
  void options;
  throw new NotImplementedError("chutes.chat");
}

/** Stream a completion as text deltas. */
export function streamChat(messages: ChatMessage[], options?: ChatOptions): AsyncIterable<string> {
  void messages;
  void options;
  throw new NotImplementedError("chutes.streamChat");
}

/** Ask for JSON, validate it against `schema`, and repair once if it fails. */
export async function json<T>(
  schema: z.ZodType<T>,
  messages: ChatMessage[],
  options?: ChatOptions,
): Promise<T> {
  void schema;
  void messages;
  void options;
  throw new NotImplementedError("chutes.json");
}
