'use client'

import { removeLogo, saveBranding } from '@/app/actions/branding'
import { CompanyLogo, DocumentLogo } from '@/components/company-logo'
import { Field, SubmitButton, TextAreaField } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { LogoCropDialog } from '@/components/logo-crop-dialog'
import {
  LOGO_MAX_BYTES,
  LOGO_SURFACES,
  LOGO_UPLOAD_ACCEPT,
  LOGO_UPLOAD_PATH,
  validateLogoUrl,
  type Branding,
} from '@/lib/branding-shared'
import { useActionState, useRef, useState, useSyncExternalStore } from 'react'

const subscribeNothing = () => () => {}
const readOrigin = () => window.location.origin
const readServerOrigin = () => ''

const TEMPORARY_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$|\.v0\.build$|\.vusercontent\.net$|\.vercel\.app$/

function useOrigin() {
  return useSyncExternalStore(subscribeNothing, readOrigin, readServerOrigin)
}

function isTemporaryOrigin(origin: string) {
  if (!origin) return true
  try {
    return TEMPORARY_HOST.test(new URL(origin).hostname)
  } catch {
    return true
  }
}

export function BrandingForm({ branding, canEdit }: { branding: Branding; canEdit: boolean }) {
  const [result, action] = useActionState(saveBranding, null)
  const [removeResult, removeAction] = useActionState(removeLogo, null)
  const [urlInput, setUrlInput] = useState(branding.logoSource === 'url' ? (branding.logoUrl ?? '') : '')
  const [fileError, setFileError] = useState<string | null>(null)
  const [selected, setSelected] = useState<{ name: string; previewUrl: string } | null>(null)
  const [originalFile, setOriginalFile] = useState<File | null>(null)
  const [cropping, setCropping] = useState(false)
  const [isPublic, setIsPublic] = useState(branding.logoPublic)
  const fileInput = useRef<HTMLInputElement>(null)
  const origin = useOrigin()

  const trimmed = urlInput.trim()
  const checked = trimmed ? validateLogoUrl(trimmed) : null
  const typedUrl = checked?.ok ? checked.url : null

  const savedUrl = branding.logoUrl
  const previewUrl = selected?.previewUrl ?? typedUrl ?? savedUrl
  const hasUpload = branding.logoSource === 'upload'
  const onTemporaryHost = isTemporaryOrigin(origin)
  const stableUrl = onTemporaryHost ? LOGO_UPLOAD_PATH : `${origin}${LOGO_UPLOAD_PATH}`

  function clearSelectedFile() {
    if (selected) URL.revokeObjectURL(selected.previewUrl)
    setSelected(null)
    setOriginalFile(null)
    setFileError(null)
    if (fileInput.current) fileInput.current.value = ''
  }

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (selected) URL.revokeObjectURL(selected.previewUrl)
    setSelected(null)
    setOriginalFile(null)
    setFileError(null)
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFileError('Only PNG, JPG and WebP logos can be uploaded.')
      event.target.value = ''
      return
    }
    if (file.size > LOGO_MAX_BYTES) {
      setFileError('The logo file is larger than 4 MB.')
      event.target.value = ''
      return
    }
    setOriginalFile(file)
    setCropping(true)
  }

  function useFileForSave(file: File) {
    if (fileInput.current) {
      const transfer = new DataTransfer()
      transfer.items.add(file)
      fileInput.current.files = transfer.files
    }
    if (selected) URL.revokeObjectURL(selected.previewUrl)
    setSelected({ name: file.name, previewUrl: URL.createObjectURL(file) })
    setUrlInput('')
    setCropping(false)
  }

  function cancelCrop() {
    setCropping(false)
    if (!selected) {
      setOriginalFile(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <LogoCropDialog
        file={cropping ? originalFile : null}
        onCancel={cancelCrop}
        onUseOriginal={useFileForSave}
        onCropped={useFileForSave}
      />
      <form action={action} className="flex flex-col gap-8">
        <fieldset disabled={!canEdit} className="flex flex-col gap-8">
          <section className="flex flex-col gap-4" aria-labelledby="logo-heading">
            <h2 id="logo-heading" className="text-lg font-semibold">
              Company logo
            </h2>

            <div className="flex flex-wrap items-start gap-8">
              <div className="flex flex-col items-start gap-2">
                <span className="text-sm text-muted-foreground">Dashboard and navigation (circular)</span>
                <CompanyLogo
                  key={previewUrl ?? 'none'}
                  name={branding.name}
                  url={previewUrl}
                  version={branding.logoVersion}
                  size="lg"
                />
              </div>
              <div className="flex min-h-24 flex-col items-start gap-2">
                <span className="text-sm text-muted-foreground">Invoices and documents (original shape)</span>
                {previewUrl ? (
                  <DocumentLogo
                    key={previewUrl}
                    name={branding.name}
                    url={previewUrl}
                    version={branding.logoVersion}
                  />
                ) : (
                  <span className="text-sm text-muted-foreground">No logo set</span>
                )}
              </div>
            </div>

            <div className="flex max-w-xl flex-col gap-2">
              <label htmlFor="logoFile" className="text-sm font-medium">
                {hasUpload || selected ? 'Replace logo image' : 'Upload logo image'}
              </label>
              <input
                ref={fileInput}
                id="logoFile"
                name="logoFile"
                type="file"
                accept={LOGO_UPLOAD_ACCEPT}
                onChange={onFileChange}
                aria-describedby="logo-file-help"
                className="block w-full rounded-md border border-border bg-surface px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground"
              />
              <p id="logo-file-help" className="text-sm text-muted-foreground">
                PNG, JPG or WebP up to 4 MB. After choosing a file you can crop and zoom it before saving. The image
                is stored in private secure storage.
              </p>
              {selected ? (
                <p className="flex flex-wrap items-center gap-3 text-sm">
                  <span>Ready to save: {selected.name}</span>
                  {originalFile ? (
                    <button type="button" onClick={() => setCropping(true)} className="underline">
                      Adjust crop
                    </button>
                  ) : null}
                  <button type="button" onClick={clearSelectedFile} className="underline">
                    Clear selection
                  </button>
                </p>
              ) : null}
              {fileError ? (
                <p role="alert" className="text-sm text-destructive">
                  {fileError}
                </p>
              ) : null}
            </div>

            <div className="flex max-w-xl flex-col gap-2">
              <Field
                id="logoUrl"
                name="logoUrl"
                label="Or use an HTTPS image URL"
                type="url"
                inputMode="url"
                placeholder="https://example.com/logo.png"
                value={urlInput}
                onChange={(event) => {
                  setUrlInput(event.target.value)
                  if (event.target.value && selected) clearSelectedFile()
                }}
              />
              <p className="text-sm text-muted-foreground">
                A chosen file takes priority over the URL. Clearing the URL while a URL logo is set removes the logo.
              </p>
              {checked && !checked.ok ? (
                <p role="alert" className="text-sm text-destructive">
                  {checked.error}
                </p>
              ) : null}
            </div>

            <div className="flex max-w-xl flex-col gap-2">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  name="logoPublic"
                  checked={isPublic}
                  onChange={(event) => setIsPublic(event.target.checked)}
                  className="size-4 accent-primary"
                />
                Allow public access to the uploaded logo
              </label>
              <p className="text-sm text-muted-foreground">
                Off by default. When off, only signed-in users can load the logo, so the sign-in page shows the company
                initials. Turn it on to show the logo to everyone and to get a stable public address.
              </p>
              {isPublic && hasUpload ? (
                <p className="text-sm">
                  Stable public address:{' '}
                  <code className="break-all rounded bg-surface px-1.5 py-0.5">{stableUrl}</code>
                  {onTemporaryHost ? (
                    <span className="mt-1 block text-muted-foreground">
                      This is a temporary preview host. On your production domain the full address is your domain
                      followed by this path, for example https://your-domain.com{LOGO_UPLOAD_PATH}.
                    </span>
                  ) : null}
                </p>
              ) : null}
              {isPublic && !hasUpload ? (
                <p className="text-sm text-muted-foreground">
                  The stable address appears after you save an uploaded logo.
                </p>
              ) : null}
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">Show the logo in</legend>
              {LOGO_SURFACES.map((surface) => (
                <label key={surface.key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name={`surface_${surface.key}`}
                    defaultChecked={branding.surfaces.includes(surface.key)}
                    className="size-4 accent-primary"
                  />
                  {surface.label}
                </label>
              ))}
            </fieldset>
          </section>

          <section className="flex max-w-xl flex-col gap-4" aria-labelledby="profile-heading">
            <h2 id="profile-heading" className="text-lg font-semibold">
              Company profile on documents
            </h2>
            <Field id="website" name="website" label="Website" type="url" defaultValue={branding.website} placeholder="https://" />
            <Field id="registrationInfo" name="registrationInfo" label="Registration number" defaultValue={branding.registrationInfo} />
            <Field id="taxInfo" name="taxInfo" label="Tax or VAT number" defaultValue={branding.taxInfo} />
            <TextAreaField id="description" name="description" label="Business description" defaultValue={branding.description} />
            <Field id="documentHeader" name="documentHeader" label="Document header line" defaultValue={branding.documentHeader} />
            <TextAreaField id="invoiceFooter" name="invoiceFooter" label="Default invoice footer" defaultValue={branding.invoiceFooter} />
          </section>
        </fieldset>

        {canEdit ? (
          <div className="flex items-center gap-4">
            <SubmitButton label="Save branding" />
            <FormMessage result={result} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">You have view-only access to branding.</p>
        )}
      </form>

      {canEdit && branding.logoUrl ? (
        <form action={removeAction} className="flex items-center gap-4 border-t border-border pt-4">
          <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-sm text-destructive">
            Remove logo
          </button>
          <FormMessage result={removeResult} />
        </form>
      ) : null}
    </div>
  )
}
