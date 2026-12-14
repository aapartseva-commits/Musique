import { createClient } from '@supabase/supabase-js'

export const testUser = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'diary@example.test',
}

let clientCount = 0

export function testClient(fetch) {
  return createClient('https://musique.invalid', 'sb_publishable_test', {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: `musique-test-${++clientCount}`,
    },
    global: { fetch },
  })
}
