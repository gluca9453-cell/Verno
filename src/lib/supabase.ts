import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Profile {
  id: string;
  email: string;
  role?: string;
  plan?: string;
  smart_calls_this_month?: number;
  monthly_spend_eur?: number;
  spend_cap_eur?: number;
}

export interface MemoryItem {
  id: string;
  user_id: string;
  content: string;
  category?: string;
  is_active?: boolean;
  updated_at?: string;
}
