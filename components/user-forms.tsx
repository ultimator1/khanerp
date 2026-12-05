'use client'

import { createUser, resetPassword, updateUser } from '@/app/actions/users'
import { Field, SubmitButton } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { MODULES, roleDefaults, ROLE_LABELS, ROLES, type Role } from '@/lib/permissions'
import { useActionState, useState } from 'react'

const CONTROL_CLASS =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary'

function RoleSelect({
  id,
  value,
  onChange,
  roles,
}: {
  id: string
  value: string
  onChange: (role: string) => void
  roles: readonly Role[]
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        Role
      </label>
      <select id={id} name="role" value={value} onChange={(event) => onChange(event.target.value)} className={CONTROL_CLASS}>
        {roles.map((role) => (
          <option key={role} value={role}>
            {ROLE_LABELS[role]}
          </option>
        ))}
      </select>
    </div>
  )
}

export function CreateUserForm({ roles }: { roles: readonly Role[] }) {
  const [result, action] = useActionState(createUser, null)
  const [role, setRole] = useState<string>('cashier')

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <Field id="new-name" name="name" label="Name" required />
      <Field id="new-email" name="email" label="Email (login)" type="email" required />
      <Field id="new-password" name="password" label="Temporary password (min 8 characters)" required />
      <RoleSelect id="new-role" value={role} onChange={setRole} roles={roles} />
      <div className="flex items-center gap-4">
        <SubmitButton label="Create user" />
        <FormMessage result={result} />
      </div>
    </form>
  )
}

type EditUserFormProps = {
  id: string
  role: string
  suspended: boolean
  checked: string[]
  isSelf: boolean
  roles: readonly Role[]
  locked: boolean
}

export function EditUserForm({ id, role: initialRole, suspended, checked, isSelf, roles, locked }: EditUserFormProps) {
  const [result, action] = useActionState(updateUser, null)
  const [role, setRole] = useState(initialRole)
  const [selected, setSelected] = useState(() => new Set(checked))

  function changeRole(next: string) {
    setRole(next)
    setSelected(new Set(roleDefaults(next)))
  }

  function toggle(key: string, on: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (on) next.add(key)
      else next.delete(key)
      return next
    })
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <fieldset disabled={locked} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <RoleSelect id={`role-${id}`} value={role} onChange={changeRole} roles={roles} />
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-foreground">
            <input type="checkbox" name="suspended" defaultChecked={suspended} disabled={isSelf} />
            Suspended (cannot sign in)
          </label>
        </div>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Module</th>
                <th scope="col" className="px-3 py-2 font-medium">View</th>
                <th scope="col" className="px-3 py-2 font-medium">Edit</th>
              </tr>
            </thead>
            <tbody>
              {MODULES.map((module) => (
                <tr key={module.key} className="border-t border-border text-foreground">
                  <th scope="row" className="px-3 py-2 font-normal">{module.label}</th>
                  {(['view', 'edit'] as const).map((action) => {
                    const key = `${module.key}.${action}`
                    return (
                      <td key={key} className="px-3 py-2">
                        <input
                          type="checkbox"
                          name="permission"
                          value={key}
                          checked={selected.has(key)}
                          onChange={(event) => toggle(key, event.target.checked)}
                          aria-label={`${module.label} ${action}`}
                        />
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </fieldset>
      {locked ? (
        <p className="text-sm text-muted-foreground">Only the owner can change this account.</p>
      ) : (
        <div className="flex items-center gap-4">
          <SubmitButton label="Save user" />
          <FormMessage result={result} />
        </div>
      )}
    </form>
  )
}

export function ResetPasswordForm({ id }: { id: string }) {
  const [result, action] = useActionState(resetPassword, null)
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={id} />
      <div className="min-w-48 flex-1">
        <Field id={`password-${id}`} name="password" label="New password (min 8 characters)" required />
      </div>
      <SubmitButton label="Reset password" />
      <FormMessage result={result} />
    </form>
  )
}

export const ASSIGNABLE_ROLES = ROLES
