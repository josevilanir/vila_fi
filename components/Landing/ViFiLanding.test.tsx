import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, fireEvent } from '@testing-library/react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { ViFiLanding } from './ViFiLanding'

let root: Root | null = null

async function hydrateLanding(browserState: { night?: boolean; hash?: string } = {}) {
  const container = document.createElement('div')
  container.innerHTML = renderToString(<ViFiLanding />)
  document.body.appendChild(container)
  if (browserState.night) localStorage.setItem('vf-night', '1')
  if (browserState.hash) window.history.replaceState(null, '', browserState.hash)
  const onRecoverableError = vi.fn()
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  await act(async () => {
    root = hydrateRoot(container, <ViFiLanding />, { onRecoverableError })
  })
  return { container, onRecoverableError, consoleError }
}

function isNight(container: HTMLElement) {
  return container.querySelector('.landing-root')?.classList.contains('night')
}

function themeSwitch(container: HTMLElement) {
  return container.querySelector<HTMLInputElement>('.lp-topbar input[type="checkbox"]')!
}

function activeViewId(container: HTMLElement) {
  return container.querySelector('.lp-view.active')?.id
}

afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('ViFiLanding', () => {
  it('restores the saved night theme and the hash view after hydration without mismatch', async () => {
    const { container, onRecoverableError, consoleError } = await hydrateLanding({ night: true, hash: '#view-planos' })

    expect(isNight(container)).toBe(true)
    expect(activeViewId(container)).toBe('view-planos')
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('moves between views with the arrow keys and keeps the hash in sync', async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    const { container } = await hydrateLanding()

    fireEvent.keyDown(document, { key: 'ArrowRight' })

    expect(activeViewId(container)).toBe('view-recursos')
    expect(window.location.hash).toBe('#view-recursos')
  })

  it('animates the view opened from the menu only while it enters', async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    const { container } = await hydrateLanding()
    vi.useFakeTimers()

    fireEvent.click(container.querySelector('.lp-notch a[href="#view-sons"]')!)
    const view = container.querySelector('#view-sons')!
    expect(activeViewId(container)).toBe('view-sons')
    expect(view.classList.contains('anim')).toBe(true)

    act(() => vi.advanceTimersByTime(650))
    expect(view.classList.contains('anim')).toBe(false)
  })

  it('stays on the current view when an empty footer link clears the hash', async () => {
    const { container } = await hydrateLanding({ hash: '#view-sobre' })

    await act(async () => {
      window.location.hash = ''
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    fireEvent.click(themeSwitch(container))

    expect(isNight(container)).toBe(true)
    expect(activeViewId(container)).toBe('view-sobre')
  })

  it('toggles the night theme and saves each choice', async () => {
    const { container } = await hydrateLanding()

    fireEvent.click(themeSwitch(container))
    expect(isNight(container)).toBe(true)
    expect(localStorage.getItem('vf-night')).toBe('1')

    fireEvent.click(themeSwitch(container))
    expect(isNight(container)).toBe(false)
    expect(localStorage.getItem('vf-night')).toBe('0')
  })
})
