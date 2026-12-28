import type { Kysely } from "kysely";

export function databaseUrl(): string | undefined;
export function isPublished(): boolean;
export function getDb(): Promise<Kysely<Record<string, never>>>;
export function closeDb(): Promise<void>;
export function getAuthSecret(): Promise<string>;
