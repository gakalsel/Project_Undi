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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-zinc-950 px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-amber-500/10 blur-3xl"
      />
      <div className="relative w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-600 shadow-lg ring-2 ring-white/15">
            <svg viewBox="0 0 100 100" aria-hidden="true" className="h-9 w-9">
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray="155 24 52 24"
                strokeDashoffset="-22"
              />
              <circle cx="49" cy="40" r="6.5" fill="#FFFFFF" />
              <path
                d="M36 22C34 36 42 46 49 52C58 51 69 47 79 38M48 51L37 78M51 52L61 77"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Project Undi — Admin</h1>
          <p className="text-sm text-zinc-400">Masuk untuk mengelola event dan undian.</p>
        </div>
        <LoginForm />
      </div>
    </main>
  )
}
