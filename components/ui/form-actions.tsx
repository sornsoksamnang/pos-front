import { Button } from "./button";

interface FormActionsProps {
  /** What the main button says: "Save", "Add model". */
  label: string;
  onCancel: () => void;
  busy?: boolean;
  disabled?: boolean;
}

/** The Cancel and submit buttons at the end of a form. */
export function FormActions({ label, onCancel, busy, disabled }: FormActionsProps) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" variant="primary" busy={busy} disabled={disabled}>
        {label}
      </Button>
    </div>
  );
}
