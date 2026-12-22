'use client'

import { useEffect, useState } from 'react'
import type { ApiResponse } from '@/lib/types'

const CHECKOUT_ERROR = 'Erro ao iniciar checkout'

async function postJson<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> {
  const res = await fetch(path, { method: 'POST', ...init })
  return res.json()
}

async function openPortal(fallbackMessage: string): Promise<string> {
  const json = await postJson<{ portalUrl: string }>('/api/v1/stripe/portal').catch(() => null)
  if (!json?.data?.portalUrl) throw new Error(fallbackMessage)
  return json.data.portalUrl
}

async function resolveRedirectUrl(): Promise<string> {
  const json = await postJson<{ checkoutUrl: string }>('/api/v1/stripe/create-checkout', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan: 'monthly' }),
  }).catch(() => null)

  if (json?.data?.checkoutUrl) return json.data.checkoutUrl
  if (json?.error?.code === 'SUBSCRIPTION_EXISTS') return openPortal(json.error.message)
  throw new Error(json?.error?.message ?? CHECKOUT_ERROR)
}

export function useCheckout() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function releaseButtonOnBack(e: PageTransitionEvent) {
      if (e.persisted) setLoading(false)
    }
    window.addEventListener('pageshow', releaseButtonOnBack)
    return () => window.removeEventListener('pageshow', releaseButtonOnBack)
  }, [])

  async function startCheckout() {
    setLoading(true)
    setError(null)
    try {
      window.location.href = await resolveRedirectUrl()
    } catch (e) {
      setError(e instanceof Error ? e.message : CHECKOUT_ERROR)
      setLoading(false)
    }
  }

  return { loading, error, startCheckout }
}
