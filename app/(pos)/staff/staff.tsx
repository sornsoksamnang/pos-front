"use client";

import { useState } from "react";
import { useCurrentUser } from "@/components/session-provider";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Dialog,
  EmptyRow,
  ErrorNote,
  Field,
  FormActions,
  Page,
  PageHeader,
  SelectField,
  Spinner,
  Table,
  Text,
} from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { branches, users } from "@/lib/endpoints";
import { formatDay } from "@/lib/format";
import type { Role, User } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useAction } from "@/lib/use-submit";

type Editing = { kind: "new" } | { kind: "edit" | "password"; user: User } | null;

const roleLabel: Record<Role, string> = { ADMIN: "Admin", CASHIER: "Cashier" };

export function Staff() {
  const { user: me } = useCurrentUser();
  const toast = useToast();
  const staff = useResource("users", () => users.list());
  const [editing, setEditing] = useState<Editing>(null);

  async function toggleEnabled(user: User) {
    try {
      await users.update(user.id, { enabled: !user.enabled });
      toast(user.enabled ? `${displayName(user)} can no longer sign in.` : `${displayName(user)} can sign in again.`);
      staff.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  }

  function done(message: string) {
    toast(message);
    setEditing(null);
    staff.reload();
  }

  return (
    <Page>
      <PageHeader title="Staff" description="Who can sign in, and what they can do.">
        <Button variant="primary" onClick={() => setEditing({ kind: "new" })}>
          Add staff member
        </Button>
      </PageHeader>

      <ErrorNote>{staff.error}</ErrorNote>

      <Table
        head={
          <>
            <th>Name</th>
            <th>Username</th>
            <th>Role</th>
            <th className="hidden md:table-cell">Branch</th>
            <th>Status</th>
            <th className="hidden md:table-cell">Added</th>
            <th className="sr-only">Actions</th>
          </>
        }
      >
        {(staff.data ?? []).map((user) => (
          <tr key={user.id} className={user.enabled ? undefined : "text-muted"}>
            <td className="font-medium">
              <span className="mr-3 inline-grid size-8 place-items-center rounded-full bg-page align-middle text-sm font-bold text-ink-soft">
                {(user.fullName || user.username).slice(0, 1).toUpperCase()}
              </span>
              {user.fullName || "–"}
              {user.id === me.id ? (
                <Text as="span" tone="muted" size="sm" weight="normal" className="ml-2">
                  (you)
                </Text>
              ) : null}
            </td>
            <td>{user.username}</td>
            <td>
              <Badge tone={user.role === "ADMIN" ? "go" : "neutral"}>{roleLabel[user.role]}</Badge>
            </td>
            <td className="hidden md:table-cell">{user.branchName ?? "Main shop"}</td>
            <td>{user.enabled ? <Badge tone="go">Active</Badge> : <Badge>Disabled</Badge>}</td>
            <td className="hidden text-muted md:table-cell">
              {user.createdAt ? formatDay(user.createdAt.slice(0, 10)) : "–"}
            </td>
            <td>
              <div className="flex justify-end gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setEditing({ kind: "edit", user })}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing({ kind: "password", user })}>
                  Reset password
                </Button>
                {user.id !== me.id ? (
                  <Button size="sm" variant={user.enabled ? "danger" : "secondary"} onClick={() => toggleEnabled(user)}>
                    {user.enabled ? "Disable" : "Enable"}
                  </Button>
                ) : null}
              </div>
            </td>
          </tr>
        ))}
        {!staff.data && staff.loading ? (
          <EmptyRow colSpan={7}>
            <Spinner />
          </EmptyRow>
        ) : null}
      </Table>

      <Dialog open={editing?.kind === "new"} onClose={() => setEditing(null)} title="Add staff member">
        {editing?.kind === "new" ? <NewUserForm onCancel={() => setEditing(null)} onDone={done} /> : null}
      </Dialog>

      <Dialog open={editing?.kind === "edit"} onClose={() => setEditing(null)} title="Edit staff member">
        {editing?.kind === "edit" ? (
          <EditUserForm
            user={editing.user}
            isSelf={editing.user.id === me.id}
            onCancel={() => setEditing(null)}
            onDone={done}
          />
        ) : null}
      </Dialog>

      <Dialog
        open={editing?.kind === "password"}
        onClose={() => setEditing(null)}
        title={editing?.kind === "password" ? `Reset password for ${displayName(editing.user)}` : ""}
      >
        {editing?.kind === "password" ? (
          <ResetPasswordForm user={editing.user} onCancel={() => setEditing(null)} onDone={done} />
        ) : null}
      </Dialog>
    </Page>
  );
}

function displayName(user: User) {
  return user.fullName || user.username;
}

interface FormProps {
  onCancel: () => void;
  onDone: (message: string) => void;
}

function useFormSubmit(onDone: (message: string) => void) {
  const { busy, error, act } = useAction();
  const submit = (task: () => Promise<string>) => act(async () => onDone(await task()), { stayBusy: true });
  return { busy, error, submit };
}

function NewUserForm({ onCancel, onDone }: FormProps) {
  const { busy, error, submit } = useFormSubmit(onDone);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        submit(async () => {
          const created = await users.create({
            fullName: String(form.get("fullName")).trim(),
            username: String(form.get("username")).trim(),
            password: String(form.get("password")),
            role: form.get("role") as Role,
            branchId: Number(form.get("branch")) || undefined,
          });
          return `${displayName(created)} can now sign in.`;
        });
      }}
    >
      <Field label="Full name" name="fullName" autoFocus />
      <Field
        label="Username"
        name="username"
        required
        pattern="[a-zA-Z0-9._\-]{3,50}"
        hint="3 to 50 letters or numbers. Dots, dashes and underscores are fine."
        autoComplete="off"
      />
      <Field
        label="Password"
        name="password"
        type="password"
        minLength={8}
        required
        autoComplete="new-password"
        hint="At least 8 characters."
      />
      <SelectField label="Role" name="role" defaultValue="CASHIER">
        <option value="CASHIER">Cashier: sells and sees their own sales</option>
        <option value="ADMIN">Admin: everything, including stock, reports and staff</option>
      </SelectField>
      <BranchField />
      <ErrorNote>{error}</ErrorNote>
      <FormActions onCancel={onCancel} busy={busy} label="Add staff member" />
    </form>
  );
}

function EditUserForm({ user, isSelf, onCancel, onDone }: FormProps & { user: User; isSelf: boolean }) {
  const { busy, error, submit } = useFormSubmit(onDone);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        submit(async () => {
          await users.update(user.id, {
            fullName: String(form.get("fullName")).trim(),
            ...(isSelf ? {} : { role: form.get("role") as Role }),
            branchId: Number(form.get("branch")) || undefined,
          });
          return "Changes saved.";
        });
      }}
    >
      <Text tone="muted" size="sm">
        Username: {user.username}
      </Text>
      <Field label="Full name" name="fullName" defaultValue={user.fullName ?? ""} autoFocus />
      <SelectField label="Role" name="role" defaultValue={user.role} disabled={isSelf}>
        <option value="CASHIER">Cashier</option>
        <option value="ADMIN">Admin</option>
      </SelectField>
      <BranchField current={user.branchId} />
      {isSelf ? (
        <Text tone="muted" size="sm">
          You can&apos;t change your own role.
        </Text>
      ) : null}
      <ErrorNote>{error}</ErrorNote>
      <FormActions onCancel={onCancel} busy={busy} label="Save changes" />
    </form>
  );
}

function ResetPasswordForm({ user, onCancel, onDone }: FormProps & { user: User }) {
  const { busy, error, submit } = useFormSubmit(onDone);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const password = String(new FormData(event.currentTarget).get("password"));
        submit(async () => {
          await users.resetPassword(user.id, password);
          return `Password reset for ${displayName(user)}.`;
        });
      }}
    >
      <Field
        label="New password"
        name="password"
        type="password"
        minLength={8}
        required
        autoFocus
        autoComplete="new-password"
        hint="Give it to them in person. They can change it under Password after signing in."
      />
      <ErrorNote>{error}</ErrorNote>
      <FormActions onCancel={onCancel} busy={busy} label="Reset password" />
    </form>
  );
}

/** Hidden while there is only one branch. */
function BranchField({ current }: { current?: number | null }) {
  const list = useResource("branches", branches.list);
  const open = list.data?.filter((b) => b.active || b.id === current) ?? [];
  if (open.length < 2) return null;
  return (
    <SelectField label="Branch" name="branch" defaultValue={current ?? open.find((b) => b.main)?.id}>
      {open.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </SelectField>
  );
}
