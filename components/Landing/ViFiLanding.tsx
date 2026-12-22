'use client'

import { useState, useEffect, useCallback, useSyncExternalStore } from 'react'
import { LandingNav } from './LandingNav'
import { HeroSection } from './HeroSection'
import { FeaturesSection } from './FeaturesSection'
import { SoundsSection } from './SoundsSection'
import { PlansSection } from './PlansSection'
import { LandingFooter } from './LandingFooter'
import { AboutSection } from './AboutSection'

export type ViewId = 'view-inicio' | 'view-recursos' | 'view-sons' | 'view-planos' | 'view-sobre'

export const VIEWS: ViewId[] = ['view-inicio', 'view-recursos', 'view-sons', 'view-planos', 'view-sobre']

const NIGHT_STORAGE_KEY = 'vf-night'
const ENTRY_ANIMATION_MS = 650

const subscribeToNothing = () => () => {}

function readStoredNight() {
  return localStorage.getItem(NIGHT_STORAGE_KEY) === '1'
}

function readHashView(): ViewId {
  const hash = window.location.hash.replace('#', '') as ViewId
  return VIEWS.includes(hash) ? hash : 'view-inicio'
}

function readOnce<T>(read: () => T) {
  let cached: { value: T } | null = null
  return () => {
    cached ??= { value: read() }
    return cached.value
  }
}

export function ViFiLanding() {
  const [readInitialView] = useState(() => readOnce(readHashView))
  const [readInitialNight] = useState(() => readOnce(readStoredNight))
  const initialView = useSyncExternalStore<ViewId>(subscribeToNothing, readInitialView, () => 'view-inicio')
  const initialNight = useSyncExternalStore(subscribeToNothing, readInitialNight, () => false)
  const [chosenView, setChosenView] = useState<ViewId | null>(null)
  const [chosenNight, setChosenNight] = useState<boolean | null>(null)
  const [incomingView, setIncomingView] = useState<ViewId | null>(null)
  const [eqOn, setEqOn] = useState(false)
  const currentView = chosenView ?? initialView
  const isNight = chosenNight ?? initialNight

  const navigateTo = useCallback((viewId: ViewId) => {
    setIncomingView(viewId)
    setChosenView(viewId)
    window.scrollTo({ top: 0, behavior: 'auto' })
    window.history.replaceState(null, '', '#' + viewId)
    setTimeout(() => setIncomingView(null), ENTRY_ANIMATION_MS)
  }, [])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const cur = VIEWS.indexOf(currentView)
      if (e.key === 'ArrowRight' && cur < VIEWS.length - 1) navigateTo(VIEWS[cur + 1])
      if (e.key === 'ArrowLeft' && cur > 0) navigateTo(VIEWS[cur - 1])
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [currentView, navigateTo])

  const toggleNight = () => {
    const next = !isNight
    setChosenNight(next)
    localStorage.setItem(NIGHT_STORAGE_KEY, next ? '1' : '0')
  }

  const idx = VIEWS.indexOf(currentView)
  const counter = `${String(idx + 1).padStart(2, '0')} / ${String(VIEWS.length).padStart(2, '0')}`

  const viewClass = (id: ViewId) =>
    `lp-view${currentView === id ? ' active' : ''}${incomingView === id ? ' anim' : ''}`

  return (
    <div className={`landing-root${isNight ? ' night' : ''}`}>
      <div className="lp-wrap">
        <div className="lp-panel">

          {/* TOPBAR */}
          <LandingNav
            currentView={currentView}
            navigateTo={navigateTo}
            isNight={isNight}
            toggleNight={toggleNight}
            counter={counter}
          />

          {/* VIEWS */}
          <main className="lp-views">

            {/* ===== INÍCIO / HERO ===== */}
            <section className={viewClass('view-inicio')} id="view-inicio">
              <HeroSection navigateTo={navigateTo} eqOn={eqOn} setEqOn={setEqOn} />
            </section>

            {/* ===== RECURSOS ===== */}
            <section className={`${viewClass('view-recursos')} lp-block`} id="view-recursos">
              <FeaturesSection />
            </section>

            {/* ===== SONS ===== */}
            <section className={`${viewClass('view-sons')} lp-block`} id="view-sons">
              <SoundsSection />
            </section>

            {/* ===== PLANOS ===== */}
            <section className={`${viewClass('view-planos')} lp-block`} id="view-planos">
              <PlansSection />
            </section>

            {/* ===== SOBRE / FOOTER ===== */}
            <section className={`${viewClass('view-sobre')} lp-block`} id="view-sobre">
              <AboutSection />
              <LandingFooter navigateTo={navigateTo} />
            </section>

          </main>
        </div>
      </div>
    </div>
  )
}
