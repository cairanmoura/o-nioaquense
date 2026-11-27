import type { APIRoute } from 'astro';

import { isSupabaseConfigured } from '../../../lib/auth';

/**
 * POST /api/auth/login
 * -----------------------------------------------------------------------------
 * Autenticacao do painel /admin: e-mail + senha, validados pelo Supabase Auth.
 * Sem Supabase configurado nao ha login (o modo demonstracao foi removido).
 */
export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  const next = String(form.get('next') ?? '/admin');

  const safeNext = next.startsWith('/admin') ? next : '/admin';

  /** Volta para o login preservando o destino e o motivo da falha. */
  const backToLogin = (code: string) =>
    redirect(
      `/admin/login?next=${encodeURIComponent(safeNext)}&erro=${encodeURIComponent(code)}`,
      302,
    );

  if (!isSupabaseConfigured(locals)) {
    return backToLogin('config');
  }

  if (!email || !password) {
    return backToLogin('campos');
  }

  const { error } = await locals.supabase!.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return backToLogin('credenciais');
  }

  return redirect(safeNext, 302);
};
