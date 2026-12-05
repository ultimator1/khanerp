'use client'

import { savePreferences, type NotificationActionResult } from '@/app/actions/notifications'
import { playNotificationSound } from '@/components/notification-toaster'
import { NOTIFICATION_CATEGORIES, type Preferences } from '@/lib/notification-shared'
import { useRef, useState, useTransition } from 'react'
import { mutate } from 'swr'

const SOUNDS = [
  { key: 'ting', label: 'Ting (default)' },
  { key: 'chime', label: 'Chime' },
  { key: 'soft', label: 'Soft tone' },
]

export function NotificationPreferences({ initial }: { initial: Preferences }) {
  const [prefs, setPrefs] = useState(initial)
  const [result, setResult] = useState<NotificationActionResult | null>(null)
  const [pending, startTransition] = useTransition()
  const audioRef = useRef<AudioContext | null>(null)

  function preview() {
    if (!audioRef.current) audioRef.current = new AudioContext()
    void audioRef.current.resume().then(() => {
      if (audioRef.current) playNotificationSound(audioRef.current, prefs.soundChoice, prefs.volume)
    })
  }

  function toggleCategory(key: string, enabled: boolean) {
    setPrefs((current) => ({
      ...current,
      mutedCategories: enabled
        ? current.mutedCategories.filter((value) => value !== key)
        : [...current.mutedCategories, key],
    }))
  }

  function save() {
    setResult(null)
    startTransition(async () => {
      setResult(await savePreferences(prefs))
      await mutate('notification-poll')
    })
  }

  return (
    <section aria-labelledby="prefs-heading" className="flex flex-col gap-4 rounded-md border border-border bg-surface p-4">
      <h2 id="prefs-heading" className="text-lg text-foreground">
        Notification preferences
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={prefs.toastEnabled}
            onChange={(event) => setPrefs({ ...prefs, toastEnabled: event.target.checked })}
            className="size-4"
          />
          Show pop-up notifications
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={prefs.soundEnabled}
            onChange={(event) => setPrefs({ ...prefs, soundEnabled: event.target.checked })}
            className="size-4"
          />
          Play a sound for new notifications
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Sound
          <select
            value={prefs.soundChoice}
            onChange={(event) => setPrefs({ ...prefs, soundChoice: event.target.value })}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {SOUNDS.map((sound) => (
              <option key={sound.key} value={sound.key}>
                {sound.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Volume: {prefs.volume}%
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={prefs.volume}
            onChange={(event) => setPrefs({ ...prefs, volume: Number(event.target.value) })}
          />
        </label>
      </div>

      <button type="button" onClick={preview} className="w-fit rounded-md border border-border px-3 py-1.5 text-sm text-foreground">
        Play test sound
      </button>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Notify me about</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {NOTIFICATION_CATEGORIES.map((category) => (
            <label key={category.key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!prefs.mutedCategories.includes(category.key)}
                onChange={(event) => toggleCategory(category.key, event.target.checked)}
                className="size-4"
              />
              {category.label}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Unchecked categories stay in your list but never pop up or play a sound.
        </p>
      </fieldset>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {pending ? 'Saving...' : 'Save preferences'}
        </button>
        {result ? (
          <p role={result.ok ? 'status' : 'alert'} className={`text-sm ${result.ok ? 'text-foreground' : 'text-danger'}`}>
            {result.ok ? result.message : result.error}
          </p>
        ) : null}
      </div>
    </section>
  )
}
