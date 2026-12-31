'use server'

import { redirect } from 'next/navigation'
import { clearAdminSessionCookie, setAdminSessionCookie, verifyAdminCredentials } from '@/lib/auth'

export type LoginState = { error?: string }

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get('username') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!verifyAdminCredentials(username, password)) {
    return { error: 'Username atau password salah.' }
  }

  await setAdminSessionCookie()
  redirect('/admin')
}

export async function logoutAction(): Promise<void> {
  await clearAdminSessionCookie()
  redirect('/admin/login')
}
