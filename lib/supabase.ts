import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
/** null until Supabase is set up. The publishable key is meant to be public: the database rules decide who sees what. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;
