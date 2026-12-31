'use client'

import { useActionState, useState } from 'react'
import { loginAction, type LoginState } from '@/app/actions/auth'

const initialState: LoginState = {}

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState)
  const [showPassword, setShowPassword] = useState(false)

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-2xl border border-zinc-800/90 bg-zinc-900/80 p-6 shadow-2xl backdrop-blur-sm"
    >
      <div>
        <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-zinc-300">
          Username
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          required
          placeholder="Masukkan username"
          className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 px-3.5 py-2.5 text-white placeholder:text-zinc-600 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-zinc-300">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 px-3.5 py-2.5 pr-16 text-white placeholder:text-zinc-600 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-zinc-400 transition hover:text-zinc-200"
          >
            {showPassword ? 'Sembunyi' : 'Lihat'}
          </button>
        </div>
      </div>
      {state.error ? (
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-amber-400 px-4 py-2.5 font-semibold text-zinc-950 shadow-sm transition hover:bg-amber-300 active:scale-[0.99] disabled:opacity-60"
      >
        {pending ? 'Memeriksa...' : 'Masuk'}
      </button>
    </form>
  )
}
