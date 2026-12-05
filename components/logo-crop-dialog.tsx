'use client'

import { LOGO_MAX_BYTES } from '@/lib/branding-shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'

const MAX_OUTPUT_SIDE = 1024

type AspectChoice = 'square' | 'wide' | 'original'

const ASPECT_OPTIONS: { key: AspectChoice; label: string }[] = [
  { key: 'square', label: 'Square' },
  { key: 'wide', label: 'Wide (3:1)' },
  { key: 'original', label: 'Original shape' },
]

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The image could not be read.'))
    image.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

async function cropToFile(sourceUrl: string, area: Area, baseName: string): Promise<File> {
  const image = await loadImage(sourceUrl)
  const scale = Math.min(1, MAX_OUTPUT_SIDE / Math.max(area.width, area.height))
  const width = Math.max(1, Math.round(area.width * scale))
  const height = Math.max(1, Math.round(area.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Cropping is not supported in this browser.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, width, height)

  let blob = await canvasToBlob(canvas, 'image/png')
  let extension = 'png'
  if (blob && blob.size > LOGO_MAX_BYTES) {
    blob = await canvasToBlob(canvas, 'image/webp', 0.9)
    extension = 'webp'
  }
  if (!blob || blob.size > LOGO_MAX_BYTES) throw new Error('The cropped logo is larger than 4 MB.')

  const stem = baseName.replace(/\.[^.]+$/, '') || 'logo'
  return new File([blob], `${stem}-cropped.${extension}`, { type: blob.type })
}

export function LogoCropDialog({
  file,
  onCancel,
  onUseOriginal,
  onCropped,
}: {
  file: File | null
  onCancel: () => void
  onUseOriginal: (file: File) => void
  onCropped: (file: File) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [sourceUrl, setSourceUrl] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [aspectChoice, setAspectChoice] = useState<AspectChoice>('square')
  const [naturalAspect, setNaturalAspect] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!file) {
      setSourceUrl(null)
      return
    }
    const url = URL.createObjectURL(file)
    setSourceUrl(url)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setAspectChoice('square')
    setArea(null)
    setError(null)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (file && !dialog.open) dialog.showModal()
    if (!file && dialog.open) dialog.close()
  }, [file])

  const onCropComplete = useCallback((_visible: Area, pixels: Area) => setArea(pixels), [])

  const aspect = aspectChoice === 'square' ? 1 : aspectChoice === 'wide' ? 3 : naturalAspect

  async function confirm() {
    if (!file || !sourceUrl || !area) return
    setWorking(true)
    setError(null)
    try {
      onCropped(await cropToFile(sourceUrl, area, file.name))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The logo could not be cropped.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="crop-heading"
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      className="m-auto w-[min(92vw,34rem)] rounded-lg border border-border bg-surface p-0 text-foreground backdrop:bg-foreground/50"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <h2 id="crop-heading" className="text-lg font-semibold">
            Crop logo
          </h2>
          <p className="text-sm text-muted-foreground">
            Drag the image to position it. Use the slider or scroll to zoom. Arrow keys move it too.
          </p>
        </div>

        <div className="relative h-72 w-full overflow-hidden rounded-md bg-muted">
          {sourceUrl ? (
            <Cropper
              image={sourceUrl}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              minZoom={1}
              maxZoom={4}
              showGrid
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
              onMediaLoaded={(media) => setNaturalAspect(media.naturalWidth / media.naturalHeight)}
            />
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="crop-zoom" className="text-sm font-medium">
            Zoom
          </label>
          <input
            id="crop-zoom"
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-full accent-primary"
          />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Crop shape</legend>
          <div className="flex flex-wrap gap-4">
            {ASPECT_OPTIONS.map((option) => (
              <label key={option.key} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="crop-aspect"
                  checked={aspectChoice === option.key}
                  onChange={() => {
                    setAspectChoice(option.key)
                    setCrop({ x: 0, y: 0 })
                    setZoom(1)
                  }}
                  className="accent-primary"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onCancel} className="rounded-md px-3 py-2 text-sm underline">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => file && onUseOriginal(file)}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium"
          >
            Use original
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={!area || working}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {working ? 'Cropping...' : 'Apply crop'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
