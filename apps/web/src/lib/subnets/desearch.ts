/**
 * SN22 Desearch: targeted evidence retrieval.
 *
 * Finds what a subnet team claims in public and fetches the pages that confirm
 * or contradict it. Quantitative social volume is SN13's job, not this module's.
 * Session 06 implements this module; every call goes through `registry.track`.
 */

import { NotImplementedError } from "./registry";

export interface WebResult {
  url: string;
  title: string;
  snippet: string;
  publishedAt?: string;
}

export interface XPost {
  id: string;
  url: string;
  author: string;
  text: string;
  postedAt: string;
}

export interface ExtractedPage {
  url: string;
  title: string;
  text: string;
}

export interface SearchWebOptions {
  limit?: number;
}

export interface SearchXOptions {
  sinceDays?: number;
  limit?: number;
}

export async function searchWeb(query: string, options?: SearchWebOptions): Promise<WebResult[]> {
  void query;
  void options;
  throw new NotImplementedError("desearch.searchWeb");
}

export async function searchX(query: string, options?: SearchXOptions): Promise<XPost[]> {
  void query;
  void options;
  throw new NotImplementedError("desearch.searchX");
}

/** Fetch a page and return its clean text. */
export async function extract(url: string): Promise<ExtractedPage> {
  void url;
  throw new NotImplementedError("desearch.extract");
}
