import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { CheckoutNotice } from './CheckoutNotice'

function settle() {
  act(() => vi.runAllTimers())
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('CheckoutNotice', () => {
  it('keeps an empty live region and no button without a status', () => {
    render(<CheckoutNotice status={null} onDismiss={() => {}} />)
    settle()

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('fills the live region only after mounting, so the first message is announced', () => {
    render(<CheckoutNotice status="canceled" onDismiss={() => {}} />)
    const region = screen.getByRole('status')
    expect(region).toBeEmptyDOMElement()

    settle()

    expect(screen.getByRole('status')).toBe(region)
    expect(region).toHaveTextContent('Nada foi cobrado')
  })

  it.each([
    ['confirming', ['Confirmando seu pagamento']],
    ['confirmed', ['Pagamento confirmado']],
    ['delayed', ['alguns minutos', 'não precisa pagar de novo', 'Recarregue a página']],
    ['signedOut', ['Entre na sua conta', 'não precisa pagar de novo']],
    ['canceled', ['Pagamento cancelado', 'Nada foi cobrado']],
  ] as const)('shows the %s message', (status, texts) => {
    render(<CheckoutNotice status={status} onDismiss={() => {}} />)
    settle()

    for (const text of texts) {
      expect(screen.getByRole('status')).toHaveTextContent(text)
    }
  })

  it('changes the text inside the same live region', () => {
    const { rerender } = render(<CheckoutNotice status="confirming" onDismiss={() => {}} />)
    settle()
    const region = screen.getByRole('status')

    rerender(<CheckoutNotice status="confirmed" onDismiss={() => {}} />)

    expect(screen.getByRole('status')).toBe(region)
    expect(region).toHaveTextContent('Pagamento confirmado')
  })

  it('dismisses through a named button outside the live region', () => {
    const onDismiss = vi.fn()
    render(<CheckoutNotice status="delayed" onDismiss={onDismiss} />)
    settle()
    const button = screen.getByRole('button', { name: 'Fechar aviso' })

    fireEvent.click(button)

    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).not.toContainElement(button)
  })
})
