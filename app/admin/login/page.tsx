import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/LoginForm'
import { isAdminSessionValid } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Masuk Admin — Project Undi',
}

export default async function LoginPage() {
  if (await isAdminSessionValid()) redirect('/admin')

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-10">
      <div className="w-full max-w-sm">
        <h1 className="mb-1 text-2xl font-semibold text-white">Project Undi — Admin</h1>
        <p className="mb-6 text-sm text-zinc-400">Masuk untuk mengelola event dan undian.</p>
        <LoginForm />
      </div>
    </main>
  )
}
