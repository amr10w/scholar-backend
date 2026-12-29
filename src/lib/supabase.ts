import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { BaseError } from "./error/BaseError.js";

export class StorageConfigError extends BaseError {
	statusCode = 503;
	constructor(
		public message: string = "File storage is not configured. Set SUPABASE_URL and SUPABASE_KEY.",
	) {
		super(message);
	}
}

let cachedClient: SupabaseClient | null = null;

/**
 * Lazily initializes and returns the shared Supabase client using service-role credentials.
 * Deferring initialization ensures the backend boots and unit tests run when env vars are unset.
 */
export function getSupabaseClient(): SupabaseClient {
	if (cachedClient) return cachedClient;

	// Prefer dedicated CV storage credentials if set (e.g. temporary personal Supabase project),
	// otherwise fall back to the shared SUPABASE_URL / SUPABASE_KEY.
	const url = (
		process.env.SUPABASE_CV_URL ?? process.env.SUPABASE_URL
	)?.trim();
	const key = (
		process.env.SUPABASE_CV_KEY ?? process.env.SUPABASE_KEY
	)?.trim();

	if (!url || !key) {
		throw new StorageConfigError(
			"CV storage is unavailable because SUPABASE_URL or SUPABASE_KEY is not configured.",
		);
	}

	cachedClient = createClient(url, key, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
		},
		// Node 20 lacks a global WebSocket; we only use Storage (not Realtime),
		// so provide a no-op transport fallback when native WebSocket is absent.
		...(typeof globalThis.WebSocket === "undefined"
			? {
					realtime: {
						transport: class NoopWebSocket {} as unknown as typeof WebSocket,
					},
				}
			: {}),
	});
	return cachedClient;
}

export function resetSupabaseClientForTests(): void {
	cachedClient = null;
}
