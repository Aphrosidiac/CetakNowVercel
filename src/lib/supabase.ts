import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing Supabase environment variables. Please check your .env.local file.");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storage: localStorage,
    storageKey: "cetaknow-auth",
    flowType: "pkce",
  },
  global: {
    fetch: async (url, options) => {
      try {
        const response = await fetch(url, options);
        
        // If we get a 401/403, the session is invalid - redirect to login
        // But only for non-auth endpoints (don't redirect during login/refresh attempts)
        const urlStr = url.toString();
        const isAuthEndpoint = urlStr.includes('/auth/') || urlStr.includes('/token');
        
        if (!isAuthEndpoint && (response.status === 401 || response.status === 403)) {
          console.error("Session expired or invalid (HTTP " + response.status + ")");
          // Clear stored session
          localStorage.removeItem("cetaknow-auth");
          // Redirect to login
          window.location.href = "/login";
        }
        
        return response;
      } catch (err) {
        // Re-throw abort errors without logging (these are expected)
        if (err instanceof Error && err.name === 'AbortError') {
          throw err;
        }
        // Log and re-throw other errors
        console.error("Fetch error:", err);
        throw err;
      }
    },
  },
});

// Helper to check if error is auth-related and redirect to login
export function handleSupabaseError(error: { message?: string; code?: string; status?: number } | null): boolean {
  if (!error) return false;
  
  const errorMessage = error.message?.toLowerCase() || "";
  const isAuthError = 
    errorMessage.includes("jwt") || 
    errorMessage.includes("token") ||
    errorMessage.includes("session") ||
    errorMessage.includes("refresh_token") ||
    errorMessage.includes("not authenticated") ||
    errorMessage.includes("invalid claim") ||
    error.code === "PGRST301" ||
    error.code === "401" ||
    error.status === 401 ||
    error.status === 403;
  
  if (isAuthError) {
    console.log("Auth error detected:", error.message);
    // Clear any cached session data
    localStorage.removeItem("cetaknow-auth");
    window.location.href = "/login";
    return true;
  }
  
  return false;
}
