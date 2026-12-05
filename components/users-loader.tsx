import { NoAccess } from '@/components/no-access'
import { CreateUserForm, EditUserForm, ResetPasswordForm } from '@/components/user-forms'
import { can, getAccess } from '@/lib/access'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { effectivePermissions, isRole, PROTECTED_ROLES, ROLE_LABELS, ROLES } from '@/lib/permissions'
import { asc } from 'drizzle-orm'
import { redirect } from 'next/navigation'

export async function UsersLoader() {
  const access = await getAccess()
  if (!access) redirect('/sign-in')
  if (!can(access, 'users.view')) return <NoAccess />

  const canEdit = can(access, 'users.edit')
  const isOwner = access.role === 'owner'
  const assignableRoles = isOwner ? ROLES : ROLES.filter((role) => !PROTECTED_ROLES.includes(role))
  const rows = await db.select().from(user).orderBy(asc(user.createdAt))

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Users</h1>
        <p className="text-sm text-muted-foreground">
          Create accounts, set roles and fine-tune what each person can view or edit.
        </p>
      </header>

      {canEdit ? (
        <section aria-labelledby="create-heading" className="flex flex-col gap-3">
          <h2 id="create-heading" className="text-xl text-foreground">
            New user
          </h2>
          <CreateUserForm roles={assignableRoles} />
        </section>
      ) : null}

      <section aria-labelledby="list-heading" className="flex flex-col gap-3">
        <h2 id="list-heading" className="text-xl text-foreground">
          Accounts ({rows.length})
        </h2>
        <ul className="flex flex-col gap-3">
          {rows.map((row) => {
            const role = row.role ?? 'staff'
            const locked = !canEdit || (!isOwner && PROTECTED_ROLES.includes(role))
            return (
              <li key={row.id} className="rounded-md border border-border">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-foreground">
                    <span>
                      {row.name || row.email} <span className="text-sm text-muted-foreground">{row.email}</span>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {isRole(role) ? ROLE_LABELS[role] : role}
                      {row.suspended ? ' · Suspended' : ''}
                    </span>
                  </summary>
                  <div className="flex flex-col gap-6 border-t border-border p-4">
                    <EditUserForm
                      id={row.id}
                      role={role}
                      suspended={Boolean(row.suspended)}
                      checked={[...effectivePermissions(role, row.permissions)]}
                      isSelf={row.id === access.id}
                      roles={assignableRoles}
                      locked={locked}
                    />
                    {locked ? null : <ResetPasswordForm id={row.id} />}
                  </div>
                </details>
              </li>
            )
          })}
        </ul>
      </section>
    </main>
  )
}
