'use client'

import type { NotificationRow, Preferences } from '@/lib/notification-shared'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import useSWR from 'swr'

type PollResponse = {
  items: NotificationRow[]
  unread: number
  lastId: number
  preferences: Preferences
}

type Toast = { key: number; item: NotificationRow }

const TOAST_MS = 5500
const MAX_TOASTS = 3

const SEVERITY_DOT: Record<string, string> = {
  success: 'bg-chart-green',
  info: 'bg-primary',
  warning: 'bg-chart-amber',
  critical: 'bg-danger',
}

const SEVERITY_LABEL: Record<string, string> = {
  success: 'Success',
  info: 'Info',
  warning: 'Warning',
  critical: 'Critical',
}

type Tone = { frequencies: number[]; duration: number; type: OscillatorType }

const TONES: Record<string, Tone> = {
  ting: { frequencies: [1318, 1760], duration: 0.55, type: 'sine' },
  chime: { frequencies: [880, 1175, 1568], duration: 0.8, type: 'triangle' },
  soft: { frequencies: [660], duration: 0.4, type: 'sine' },
}

export function playNotificationSound(context: AudioContext, choice: string, volume: number) {
  const tone = TONES[choice] ?? TONES.ting
  const gainLevel = Math.min(1, Math.max(0, volume / 100)) * 0.35
  const start = context.currentTime
  tone.frequencies.forEach((frequency, index) => {
    const offset = index * 0.09
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = tone.type
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, start + offset)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainLevel), start + offset + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + tone.duration)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(start + offset)
    oscillator.stop(start + offset + tone.duration + 0.05)
  })
}

export function NotificationToaster() {
  const lastIdRef = useRef(-1)
  const seenRef = useRef(new Set<number>())
  const audioRef = useRef<AudioContext | null>(null)
  const keyRef = useRef(0)
  const [toasts, setToasts] = useState<Toast[]>([])

  // Browsers block audio until the user has interacted with the page, so the audio context is created lazily.
  useEffect(() => {
    function unlock() {
      if (!audioRef.current) {
        const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (Context) audioRef.current = new Context()
      }
      if (audioRef.current?.state === 'suspended') void audioRef.current.resume()
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  const dismiss = useCallback((key: number) => {
    setToasts((current) => current.filter((toast) => toast.key !== key))
  }, [])

  const handleResult = useCallback(
    (data: PollResponse) => {
      const fresh = data.items.filter((item) => !seenRef.current.has(item.id))
      lastIdRef.current = Math.max(lastIdRef.current, data.lastId)
      if (fresh.length === 0) return
      fresh.forEach((item) => seenRef.current.add(item.id))

      const prefs = data.preferences
      const audible = fresh.filter((item) => !prefs.mutedCategories.includes(item.category))
      if (audible.length === 0) return

      if (prefs.toastEnabled) {
        const added = audible.slice(-MAX_TOASTS).map((item) => ({ key: ++keyRef.current, item }))
        setToasts((current) => [...current, ...added].slice(-MAX_TOASTS))
        added.forEach((toast) => window.setTimeout(() => dismiss(toast.key), TOAST_MS))
      }

      // One sound per batch, however many notifications arrived together.
      const context = audioRef.current
      if (prefs.soundEnabled && prefs.volume > 0 && context && context.state === 'running') {
        playNotificationSound(context, prefs.soundChoice, prefs.volume)
      }
    },
    [dismiss],
  )

  useSWR<PollResponse>(
    'notification-poll',
    async () => {
      const response = await fetch(`/api/notifications/poll?after=${lastIdRef.current}`, { cache: 'no-store' })
      if (!response.ok) throw new Error('poll failed')
      return (await response.json()) as PollResponse
    },
    {
      refreshInterval: 5000,
      revalidateOnFocus: true,
      dedupingInterval: 2000,
      onSuccess: handleResult,
    },
  )

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:items-end print:hidden"
    >
      {toasts.map(({ key, item }) => {
        const content = (
          <>
            <span className="mt-1.5 flex shrink-0 items-center" aria-hidden="true">
              <span className={`size-2.5 rounded-full ${SEVERITY_DOT[item.severity] ?? SEVERITY_DOT.info}`} />
            </span>
            <span className="flex min-w-0 flex-col text-left">
              <span className="text-sm font-medium text-foreground text-pretty">
                <span className="sr-only">{SEVERITY_LABEL[item.severity] ?? 'Info'}: </span>
                {item.title}
              </span>
              {item.actorName ? <span className="text-xs text-muted-foreground">by {item.actorName}</span> : null}
            </span>
          </>
        )
        return (
          <div
            key={key}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-border bg-surface p-3 shadow-lg"
          >
            {item.href ? (
              <Link href={item.href} onClick={() => dismiss(key)} className="flex min-w-0 flex-1 items-start gap-3">
                {content}
              </Link>
            ) : (
              <div className="flex min-w-0 flex-1 items-start gap-3">{content}</div>
            )}
            <button
              type="button"
              onClick={() => dismiss(key)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded px-1.5 text-lg leading-none text-muted-foreground hover:text-foreground"
            >
              &times;
            </button>
          </div>
        )
      })}
    </div>
  )
}
