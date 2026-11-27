import type { APIRoute } from 'astro';

import { isSupabaseConfigured } from '../../../lib/auth';

/** POST /api/auth/logout — encerra a sessao do Supabase. */
export const POST: APIRoute = async ({ cookies, locals, redirect }) => {
  if (isSupabaseConfigured(locals)) {
    await locals.supabase!.auth.signOut();
  }

  // Cookie do antigo modo demonstracao: apaga se ainda existir num navegador.
  cookies.delete('onioaquense_demo', { path: '/' });

  return redirect('/admin/login', 302);
};
