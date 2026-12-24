"use client";

import { useCurrentUser } from "@/components/session-provider";
import { useToast } from "@/components/toast";
import { Button, ErrorNote, Field, Page, PageHeader } from "@/components/ui";
import { auth } from "@/lib/endpoints";
import { useAction } from "@/lib/use-submit";

export function Account() {
  const { user } = useCurrentUser();
  const toast = useToast();
  const { busy, error, setError, act } = useAction();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const next = String(form.get("newPassword"));

    if (next !== form.get("confirmPassword")) {
      setError("The new passwords don't match.");
      return;
    }

    await act(async () => {
      await auth.changePassword(String(form.get("currentPassword")), next);
      formElement.reset();
      toast("Password changed.");
    });
  }

  return (
    <Page width="narrow">
      <PageHeader
        title="Change password"
        description={
          <>
            Signed in as <span className="font-semibold text-ink">{user.username}</span>.
          </>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-card">
        <Field
          label="Current password"
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
        />
        <Field
          label="New password"
          name="newPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          hint="At least 8 characters."
        />
        <Field
          label="Repeat new password"
          name="confirmPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
        />
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" variant="primary" busy={busy}>
          Change password
        </Button>
      </form>
    </Page>
  );
}
