import 'server-only'
import { headers } from 'next/headers'

export async function getAppUrl(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/+$/, '')
  const headerList = await headers()
  const proto = headerList.get('x-forwarded-proto') ?? 'https'
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host') ?? 'localhost:3000'
  return `${proto}://${host}`
}
