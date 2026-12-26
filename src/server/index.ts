// Entry point of the "api" Edge Function. `npm run build:api` bundles it into supabase/functions/api/index.ts.
import { serve } from './api'
import { brevo } from './mail'
import { supabaseBackend } from './supabase'

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void }

const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const backend = supabaseBackend(Deno.env.get('SUPABASE_URL')!, key)
// Both are added under Edge Functions → Secrets. Without them the app sends no emails.
const mailKey = Deno.env.get('BREVO_API_KEY')?.trim(), mailFrom = Deno.env.get('EMAIL_FROM')?.trim()
if (mailKey && mailFrom) backend.sendMails = brevo(mailKey, mailFrom)
Deno.serve((request) => serve(backend, request))
