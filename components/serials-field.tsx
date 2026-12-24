"use client";

import { useId, useState } from "react";
import { Button, Input, Text } from "./ui";

/** Same cleaning as the server: no spaces, capitals. */
const clean = (text: string) => text.replace(/\s/g, "").toUpperCase();

/**
 * IMEI numbers, one per unit. Scanners press Enter after each code, which adds it; a pasted list
 * (new lines, commas or spaces between numbers) adds them all.
 */
export function SerialsField({
  label = "IMEI",
  value,
  onChange,
  max,
  required,
  suggestions = [],
}: {
  label?: string;
  value: string[];
  onChange: (serials: string[]) => void;
  max: number;
  /** Every unit needs one, instead of being optional. */
  required?: boolean;
  suggestions?: string[];
}) {
  const id = useId();
  const [typed, setTyped] = useState("");

  function add(text: string) {
    const numbers = text
      .split(/[\n,;\t]+/)
      .map(clean)
      .filter(Boolean);
    onChange([...new Set([...value, ...numbers])].slice(0, Math.max(max, 0)));
    setTyped("");
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink-soft">
        {label}{" "}
        <Text as="span" tone={required && value.length < max ? "stop" : "muted"}>
          {value.length} / {max}
          {required ? "" : " (optional)"}
        </Text>
      </label>
      {value.length < max ? (
        <div className="flex gap-2">
          <Input
            id={id}
            value={typed}
            list={`${id}-list`}
            autoComplete="off"
            placeholder="Scan or type, then Enter"
            onChange={(event) => setTyped(event.target.value)}
            onPaste={(event) => {
              event.preventDefault();
              add(event.clipboardData.getData("text"));
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              add(typed);
            }}
          />
          <Button onClick={() => add(typed)} disabled={!clean(typed)} className="h-11">
            Add
          </Button>
          <datalist id={`${id}-list`}>
            {suggestions
              .filter((serial) => !value.includes(serial))
              .map((serial) => (
                <option key={serial} value={serial} />
              ))}
          </datalist>
        </div>
      ) : null}
      {value.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {value.map((serial) => (
            <li key={serial}>
              <button
                type="button"
                aria-label={`Remove IMEI ${serial}`}
                onClick={() => onChange(value.filter((other) => other !== serial))}
                className="rounded-full bg-page px-2.5 py-1 text-xs font-semibold hover:bg-stop-soft hover:text-stop"
              >
                {serial} ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
