'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuthStore } from '@/store/authStore'
import { isPremium } from '@/lib/planFeatures'

export type CheckoutStatus = 'confirming' | 'confirmed' | 'delayed' | 'signedOut' | 'canceled'

const CHECKOUT_PARAM = 'checkout'
const POLL_INTERVAL_MS = 2000
const MAX_ATTEMPTS = 15

function readReturnStatus(): CheckoutStatus | null {
  const value = new URLSearchParams(window.location.search).get(CHECKOUT_PARAM)
  if (value === 'success') return 'confirming'
  if (value === 'canceled') return 'canceled'
  return null
}

function removeReturnParam() {
  const url = new URL(window.location.href)
  url.searchParams.delete(CHECKOUT_PARAM)
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
}

export function useCheckoutReturn() {
  const [status, setStatus] = useState(readReturnStatus)
  const restoreSession = useAuthStore((s) => s.restoreSession)

  useEffect(() => {
    if (readReturnStatus()) removeReturnParam()
  }, [])

  useEffect(() => {
    if (status !== 'confirming') return

    let isStopped = false
    let attempts = 0

    async function checkSubscription() {
      attempts += 1
      await restoreSession()
      if (isStopped) return

      if (isPremium(useAuthStore.getState().subscription)) {
        setStatus('confirmed')
      } else if (attempts >= MAX_ATTEMPTS) {
        setStatus(useAuthStore.getState().user ? 'delayed' : 'signedOut')
      } else {
        timer = setTimeout(checkSubscription, POLL_INTERVAL_MS)
      }
    }

    let timer = setTimeout(checkSubscription, 0)

    return () => {
      isStopped = true
      clearTimeout(timer)
    }
  }, [status, restoreSession])

  const dismiss = useCallback(() => setStatus(null), [])

  return { status, dismiss }
}
