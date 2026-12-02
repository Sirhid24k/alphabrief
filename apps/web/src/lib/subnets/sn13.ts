/**
 * SN13 Data Universe (Macrocosmos): quantitative social signal.
 *
 * How much, and how positively, people talk about a subnet over time on Reddit
 * and X. This is a number series for the Social Momentum score, not citations;
 * claim-level evidence is Desearch's job.
 * Session 07 implements this module; every call goes through `registry.track`.
 */

import { NotImplementedError } from "./registry";

export type SocialPlatform = "x" | "reddit";

export interface FetchPostsParams {
  platform: SocialPlatform;
  keywords: string[];
  usernames?: string[];
  since: Date;
  until: Date;
  limit: number;
}

export interface SocialPost {
  id: string;
  platform: SocialPlatform;
  url: string;
  author: string;
  text: string;
  postedAt: string;
}

export async function fetchPosts(params: FetchPostsParams): Promise<SocialPost[]> {
  void params;
  throw new NotImplementedError("sn13.fetchPosts");
}
