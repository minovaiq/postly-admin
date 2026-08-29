import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const SUPABASE_URL = "https://zclnecntchbieiyitswj.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjbG5lY250Y2hiaWVpeWl0c3dqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc5MDQzNTEsImV4cCI6MjEwMzQ4MDM1MX0.2pAGEiyPM6nBsgVVrM-xLxtK5GfZixd8ak5nKzF4osE";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);
