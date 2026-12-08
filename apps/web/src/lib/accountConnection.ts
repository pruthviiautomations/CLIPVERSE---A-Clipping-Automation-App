import { getSupabaseConfig, supabase } from './supabase';

export type ConnectionSaveResult = 'account' | 'device' | 'unconfigured';

export interface SavedConnection {
  url: string;
  anonKey: string;
  savedAt: string;
}

const localKey = (userId: string) => `cv_account_connection_${userId}`;

/** `https://abcd.supabase.co` → `abcd`. */
export function projectRef(url: string): string | null {
  try {
    const host = new URL(url).hostname;
    const first = host.split('.')[0];
    return first && first !== 'placeholder' ? first : null;
  } catch {
    return null;
  }
}

/** `eyJhbGciOi…9f2a` — enough to recognise a key without exposing it. */
export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 12) return '••••••';
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

/**
 * Ties the workspace the user just connected to their account.
 *
 * The anon key is a publishable key by design, so it is not a secret, but the
 * row is still owner-only through RLS. The local copy keeps the account usable
 * when the Edge/database side is unreachable (for example before migration
 * 0004 is applied).
 */
export async function saveConnectionForAccount(userId: string): Promise<ConnectionSaveResult> {
  const config = getSupabaseConfig();
  if (!config.isConfigured) return 'unconfigured';

  try {
    const payload: SavedConnection = {
      url: config.url,
      anonKey: config.anonKey,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(localKey(userId), JSON.stringify(payload));
  } catch {
    /* storage disabled */
  }

  try {
    const { error } = await supabase.from('user_connections').upsert(
      {
        user_id: userId,
        project_url: config.url,
        anon_key: config.anonKey,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    return error ? 'device' : 'account';
  } catch {
    return 'device';
  }
}

export function readLocalConnection(userId: string): SavedConnection | null {
  try {
    const raw = localStorage.getItem(localKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedConnection>;
    if (!parsed.url) return null;
    return {
      url: parsed.url,
      anonKey: parsed.anonKey ?? '',
      savedAt: parsed.savedAt ?? '',
    };
  } catch {
    return null;
  }
}
