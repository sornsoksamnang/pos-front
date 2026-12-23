"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button, cx, Text } from "./ui";

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** Checked again by the server; this just gives a quicker, friendlier message. */
export function photoProblem(file: File) {
  if (!PHOTO_TYPES.includes(file.type)) return "Use a JPEG, PNG, WebP or GIF picture.";
  if (file.size > PHOTO_MAX_BYTES) return "The picture must be 2 MB or smaller.";
  return null;
}

/**
 * Choose a picture from the device (or the camera on a phone) and preview it before upload.
 * `current` is the photo already saved, shown until a new one is picked.
 */
export function PhotoPicker({
  file,
  onChange,
  current,
  className,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  current?: string | null;
  className?: string;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState("");
  // A temporary blob: URL for the chosen file, released when it changes or the picker closes.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const shown = preview ?? current ?? null;

  return (
    <div className={cx("space-y-2", className)}>
      <label htmlFor={inputId} className="block text-sm font-semibold">
        Photo
      </label>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-line-strong bg-page text-xs text-muted hover:border-brand"
          aria-label={shown ? "Choose a different photo" : "Choose a photo"}
        >
          {shown ? (
            // A local blob: preview or an already-uploaded photo, so it skips next/image.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="Preview" className="size-full object-cover" />
          ) : (
            "No photo"
          )}
        </button>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => input.current?.click()}>
            {shown ? "Choose another" : "Choose photo"}
          </Button>
          {file ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                onChange(null);
                setProblem("");
              }}
            >
              Undo
            </Button>
          ) : null}
        </div>
        <input
          ref={input}
          id={inputId}
          type="file"
          accept={PHOTO_TYPES.join(",")}
          className="sr-only"
          onChange={(event) => {
            const chosen = event.target.files?.[0] ?? null;
            event.target.value = ""; // lets the same file be picked again after Undo
            if (!chosen) return;
            const reason = photoProblem(chosen);
            setProblem(reason ?? "");
            if (!reason) onChange(chosen);
          }}
        />
      </div>
      <Text size="sm" tone={problem ? "stop" : "muted"}>
        {problem || "JPEG, PNG, WebP or GIF, up to 2 MB. Shown in the register and the online shop."}
      </Text>
    </div>
  );
}
