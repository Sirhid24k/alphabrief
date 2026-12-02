/**
 * SN75 Hippius: tamper-evident receipts.
 *
 * S3-compatible decentralized storage at https://s3.hippius.com. Every report
 * and every evidence snapshot is stored content-addressed (sha256), so anyone
 * can check a brief was not edited after the fact.
 * Session 08 implements this module; every call goes through `registry.track`.
 */

import { NotImplementedError } from "./registry";

export interface StoredObject {
  key: string;
  bytes: number;
}

export interface ObjectHead extends StoredObject {
  contentType?: string;
  lastModified?: string;
}

export async function putObject(
  key: string,
  body: string | Uint8Array,
  contentType: string,
): Promise<StoredObject> {
  void key;
  void body;
  void contentType;
  throw new NotImplementedError("hippius.putObject");
}

export async function getObject(key: string): Promise<Uint8Array> {
  void key;
  throw new NotImplementedError("hippius.getObject");
}

/** A time-limited download URL for `key`. */
export async function presign(key: string, ttlSeconds: number): Promise<string> {
  void key;
  void ttlSeconds;
  throw new NotImplementedError("hippius.presign");
}

/** Metadata for `key`, or `null` when the object does not exist. */
export async function headObject(key: string): Promise<ObjectHead | null> {
  void key;
  throw new NotImplementedError("hippius.headObject");
}
