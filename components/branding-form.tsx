'use client'

import { removeLogo, saveBranding } from '@/app/actions/branding'
import { CompanyLogo, DocumentLogo } from '@/components/company-logo'
import { Field, SubmitButton, TextAreaField } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { LOGO_SURFACES, validateLogoUrl, type Branding } from '@/lib/branding-shared'
import { useActionState, useState } from 'react'

export function BrandingForm({ branding, canEdit }: { branding: Branding; canEdit: boolean }) {
  const [result, action] = useActionState(saveBranding, null)
  const [removeResult, removeAction] = useActionState(removeLogo, null)
  const [urlInput, setUrlInput] = useState(branding.logoUrl ?? '')

  const trimmed = urlInput.trim()
  const checked = trimmed ? validateLogoUrl(trimmed) : null
  const previewUrl = checked?.ok ? checked.url : null

  return (
    <div className="flex flex-col gap-8">
      <form action={action} className="flex flex-col gap-8">
        <fieldset disabled={!canEdit} className="flex flex-col gap-8">
          <section className="flex flex-col gap-4" aria-labelledby="logo-heading">
            <h2 id="logo-heading" className="text-lg font-semibold">
              Company logo
            </h2>
            <div className="flex max-w-xl flex-col gap-2">
              <Field
                id="logoUrl"
                name="logoUrl"
                label="Logo image URL"
                type="url"
                inputMode="url"
                placeholder="https://example.com/logo.png"
                value={urlInput}
                onChange={(event) => setUrlInput(event.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Use a square PNG, JPG, WebP or SVG on a secure https address. Transparent PNG logos are supported. Leave
                empty to show company initials instead. File upload is not available until secure object storage is
                connected.
              </p>
              {checked && !checked.ok ? (
                <p role="alert" className="text-sm text-destructive">
                  {checked.error}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-8">
              <div className="flex flex-col items-start gap-2">
                <span className="text-sm text-muted-foreground">Dashboard and navigation (circular)</span>
                <CompanyLogo key={previewUrl ?? 'none'} name={branding.name} url={previewUrl} size="lg" />
              </div>
              <div className="flex min-h-24 flex-col items-start gap-2">
                <span className="text-sm text-muted-foreground">Invoices and documents (original shape)</span>
                {previewUrl ? (
                  <DocumentLogo key={previewUrl} name={branding.name} url={previewUrl} />
                ) : (
                  <span className="text-sm text-muted-foreground">No logo set</span>
                )}
              </div>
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
