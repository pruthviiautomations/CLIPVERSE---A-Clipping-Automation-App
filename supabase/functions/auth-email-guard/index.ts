import { corsHeaders, createAdminClient } from '../_shared/auth.ts';

/**
 * Auth Email Guard Edge Function
 *
 * Enforces a rate limit of 10 authentication emails per recipient per rolling
 * 24-hour period. Supported email types:
 *   - password_reset
 *   - email_confirmation
 *   - email_confirmation_resend
 *
 * The raw email address is NEVER stored or logged. Only a SHA-256 hash of
 * lowercase(trim(email)) is stored.
 *
 * Called by the client before Supabase's built-in email delivery (signup
 * confirmation, password reset, resend confirmation). Returns the remaining
 * count and a retry time when the limit is reached.
 *
 * Important limitation: Supabase's built-in confirmation email is sent
 * internally. This guard protects CLIPVERSE-initiated requests, but a person
 * could still call the Supabase Auth API directly. A strict provider-wide
 * limit would require replacing Supabase's built-in email delivery with a
 * custom SMTP/Resend Edge Function — not implemented unless explicitly requested.
 */

const EMAIL_LIMIT = 10;
const VALID_TYPES = new Set([
  'password_reset',
  'email_confirmation',
  'email_confirmation_resend',
]);

function sha256Buffer(data: Uint8Array): Promise<Buffer> {
  return crypto.subtle.digest('SHA-256', data) as Promise<Buffer>;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createAdminClient();

  try {
    const body = await req.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const emailType: string = typeof body?.email_type === 'string' ? body.email_type : '';

    // Validate email format
    if (!email || !isValidEmail(email)) {
      return new Response(JSON.stringify({ error: 'Valid email address is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validate email type
    if (!VALID_TYPES.has(emailType)) {
      return new Response(JSON.stringify({ error: 'Invalid email type' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Hash the email: SHA-256(lowercase(trim(email))). Never log raw email.
    const encoder = new TextEncoder();
    const hashBuffer = await sha256Buffer(encoder.encode(email));
    const recipientHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    // Atomically check and increment the rate-limit counter
    const { data, error } = await adminClient
      .rpc('auth_email_rate_limit_check_and_increment', {
        p_recipient_hash: recipientHash,
        p_email_type: emailType,
      })
      .single();

    if (error) {
      // Never expose raw database errors to the client
      return new Response(JSON.stringify({ error: 'Could not process request' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { allowed, request_count, remaining, retry_after_seconds } = data as {
      allowed: boolean;
      request_count: number;
      remaining: number;
      retry_after_seconds: number;
    };

    if (!allowed) {
      return new Response(
        JSON.stringify({
          error: 'You have reached the daily authentication email limit. Try again tomorrow.',
          allowed: false,
          request_count,
          remaining: 0,
          retry_after_seconds,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify({
        allowed: true,
        request_count,
        remaining,
        retry_after_seconds: 0,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    // Never log raw email or tokens
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});