// Entry point of the "api" Edge Function. `npm run build:api` bundles it into supabase/functions/api/index.ts.
import { serve } from './api'
import { supabaseBackend } from './supabase'

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void }

const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const backend = supabaseBackend(Deno.env.get('SUPABASE_URL')!, key)
Deno.serve((request) => serve(backend, request))
