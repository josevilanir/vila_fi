'use client'

import { useEffect, useState } from 'react'
import type { CheckoutStatus } from '@/hooks/useCheckoutReturn'
import { cn } from '@/lib/utils'

const ANNOUNCE_DELAY_MS = 100

const MESSAGES: Record<CheckoutStatus, string> = {
  confirming: 'Confirmando seu pagamento…',
  confirmed: 'Pagamento confirmado. Seu Premium está ativo, bom foco!',
  delayed:
    'A confirmação está demorando e pode levar alguns minutos. Se você concluiu o pagamento, não precisa pagar de novo. Recarregue a página daqui a pouco.',
  signedOut: 'Entre na sua conta para conferir a assinatura. Se você concluiu o pagamento, não precisa pagar de novo.',
  canceled: 'Pagamento cancelado. Nada foi cobrado, pode continuar por aqui.',
}

interface Props {
  status: CheckoutStatus | null
  onDismiss: () => void
}

export function CheckoutNotice({ status, onDismiss }: Props) {
  const [isRegionReady, setIsRegionReady] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setIsRegionReady(true), ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  const visibleStatus = isRegionReady ? status : null

  return (
    <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
      <div
        className={cn(
          'flex items-start gap-3',
          visibleStatus &&
            'pointer-events-auto w-full max-w-sm rounded-2xl border border-white/10 bg-black/70 py-2 pl-4 pr-2 shadow-xl backdrop-blur-xl',
        )}
      >
        {visibleStatus === 'confirming' && (
          <span
            aria-hidden="true"
            className="mt-2.5 h-3 w-3 shrink-0 rounded-full border-2 border-white/20 border-t-violet-300 motion-safe:animate-spin"
          />
        )}
        <p role="status" aria-atomic="true" className="flex-1 py-1.5 text-sm text-white/80">
          {visibleStatus && MESSAGES[visibleStatus]}
        </p>
        {visibleStatus && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar aviso"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/40 transition-colors hover:bg-white/5 hover:text-white/70"
          >
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
