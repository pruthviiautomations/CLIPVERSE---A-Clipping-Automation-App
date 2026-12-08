import { createClient } from '@supabase/supabase-js';

export function getSupabaseConfig() {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const storedUrl = typeof window !== 'undefined' ? localStorage.getItem('cv_supabase_url') : null;
  const storedKey = typeof window !== 'undefined' ? localStorage.getItem('cv_supabase_key') : null;

  const url = (storedUrl || envUrl || '').trim();
  const anonKey = (storedKey || envKey || '').trim();
  const isConfigured = Boolean(
    url &&
    anonKey &&
    url.startsWith('https://') &&
    !url.includes('placeholder') &&
    !anonKey.includes('placeholder')
  );

  return { url, anonKey, isConfigured };
}

const { url: supabaseUrl, anonKey: supabaseAnonKey, isConfigured } = getSupabaseConfig();

if (!isConfigured) {
  console.warn(
    '[CLIPVERSE] Supabase credentials not configured. ' +
    'Please add your Supabase Project URL and Anon Key in Setup or Connections.'
  );
}

export const supabase = createClient(
  isConfigured ? supabaseUrl : 'https://placeholder.supabase.co',
  isConfigured ? supabaseAnonKey : 'placeholder_key',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      // OAuth returns with a one-time code (PKCE); supabase-js exchanges it on
      // load for the web build and via the deep link on Android.
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  }
);

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string | null;
          role: 'admin' | 'creator';
          avatar_url: string | null;
          is_active: boolean;
          invited_by: string | null;
          suspended_at: string | null;
          suspended_reason: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      video_sources: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          url: string;
          source_type: 'youtube_channel' | 'twitch_channel' | 'direct_url';
          category: string | null;
          is_active: boolean;
          auto_discover: boolean;
          discovery_frequency_hours: number;
          last_discovered_at: string | null;
          created_at: string;
        };
      };
      processing_jobs: {
        Row: {
          id: string;
          owner_id: string;
          source_id: string | null;
          source_video_url: string;
          source_title: string | null;
          engine: string;
          content_mode: 'general' | 'gaming';
          game_title: string | null;
          status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
          progress: number;
          clips_generated: number;
          error_message: string | null;
          started_at: string | null;
          completed_at: string | null;
          created_at: string;
        };
      };
      clips: {
        Row: {
          id: string;
          job_id: string;
          owner_id: string;
          title: string;
          description: string | null;
          storage_url: string;
          thumbnail_url: string | null;
          duration_seconds: number;
          hook_score: number;
          virality_score: number;
          performance_score: number;
          performance_scored_at: string | null;
          has_captions: boolean;
          aspect_ratio: string;
          resolution: string;
          file_size_bytes: number | null;
          storage_path: string | null;
          thumbnail_storage_path: string | null;
          media_purged_at: string | null;
          status: 'ready' | 'publishing' | 'published' | 'rejected';
          created_at: string;
        };
      };
      publishing_jobs: {
        Row: {
          id: string;
          clip_id: string;
          owner_id: string;
          platform: 'youtube_shorts' | 'tiktok' | 'instagram_reels' | 'facebook_reels';
          social_account_id: string;
          status: 'scheduled' | 'publishing' | 'published' | 'failed';
          scheduled_at: string | null;
          published_at: string | null;
          platform_post_id: string | null;
          caption: string | null;
          hashtags: string[] | null;
          error_message: string | null;
          retry_count: number;
          created_at: string;
        };
      };
      social_accounts: {
        Row: {
          id: string;
          owner_id: string;
          platform: string;
          account_name: string;
          account_id: string;
          access_token_encrypted: string;
          refresh_token_encrypted: string | null;
          expires_at: string | null;
          is_active: boolean;
          permissions_granted: string[] | null;
          created_at: string;
        };
      };
      user_connections: {
        Row: {
          user_id: string;
          project_url: string;
          anon_key: string;
          updated_at: string;
        };
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          message: string;
          is_read: boolean;
          metadata: Record<string, unknown> | null;
          created_at: string;
        };
      };
    };
  };
};
