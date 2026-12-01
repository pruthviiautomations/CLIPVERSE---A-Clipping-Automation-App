import { createDecipheriv, createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export function decryptVaultSecret(ciphertextB64: string, masterKey: string): string {
  const key = createHash('sha256').update(masterKey, 'utf8').digest();
  const raw = Buffer.from(ciphertextB64, 'base64');
  const iv = raw.subarray(0, 12);
  const authTag = raw.subarray(raw.length - 16);
  const encrypted = raw.subarray(12, raw.length - 16);

  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

export async function getDecryptedCredential(
  supabase: SupabaseClient,
  keyName: string,
  encryptionKey: string
): Promise<string | undefined> {
  if (!encryptionKey) return undefined;
  const { data } = await supabase
    .from('service_credentials')
    .select('encrypted_value, is_connected')
    .eq('key_name', keyName)
    .single();

  if (!data?.encrypted_value || !data.is_connected) return undefined;
  return decryptVaultSecret(data.encrypted_value as string, encryptionKey);
}
