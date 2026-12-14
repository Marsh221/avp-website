import { useId, useState, type ReactNode } from "react";
import { imageUrlFor } from "./studio-data";

export type FieldErrors = Record<string, string>;

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="studio-field">
      <label htmlFor={id}>{label}</label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": describedBy })}
      {error ? (
        <p id={`${id}-error`} className="studio-field-error">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="studio-field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** Image path input with a list of files found under public/images and a live thumbnail. */
export function ImagePathField({
  label,
  value,
  onChange,
  images,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  images: string[];
  error?: string | undefined;
}) {
  const listId = useId();
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <Field label={label} error={error} hint="A file under public/images, e.g. images/collections/…">
      {(props) => (
        <div className="studio-image-field">
          <input
            {...props}
            className="studio-input"
            list={listId}
            value={value}
            spellCheck={false}
            onChange={(e) => onChange(e.target.value.trim())}
          />
          <datalist id={listId}>
            {images.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          {value && broken !== value && (
            <img src={imageUrlFor(value)} alt="" onError={() => setBroken(value)} />
          )}
        </div>
      )}
    </Field>
  );
}

export function StatusSelect({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: "draft" | "published" | "archived") => void;
  error?: string | undefined;
}) {
  return (
    <Field label="Status" error={error} hint="Only published items appear on the public site.">
      {(props) => (
        <select
          {...props}
          className="studio-input"
          value={value}
          onChange={(e) => onChange(e.target.value as "draft" | "published" | "archived")}
        >
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      )}
    </Field>
  );
}

export function FormBanner({ message }: { message?: string | undefined }) {
  if (!message) return null;
  return (
    <p className="studio-banner" role="alert">
      {message}
    </p>
  );
}

export function StudioGate({
  error,
  isLoading,
  children,
}: {
  error: unknown;
  isLoading: boolean;
  children: ReactNode;
}) {
  if (error) {
    return (
      <p className="studio-banner" role="alert">
        Could not load content from the local studio server:{" "}
        {error instanceof Error ? error.message : "unknown error"}
      </p>
    );
  }
  if (isLoading) return <p className="studio-muted">Loading content…</p>;
  return <>{children}</>;
}
