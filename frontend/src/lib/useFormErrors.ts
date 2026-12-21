import { useCallback, useState } from 'react';
import { ApiError } from '../api';

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

type ValidationEntry = { field?: unknown; message?: unknown };

function fieldKey(path: string): string {
  return path.replace(/^(body|querystring|params)[./]?/, '').split(/[./]/)[0] ?? '';
}

function humanize(message: string): string {
  if (/format "email"/.test(message)) return 'Enter a valid email address.';
  if (/format "uuid"/.test(message)) return 'Choose an option.';
  if (/format "date"/.test(message)) return 'Enter a valid date.';
  if (/fewer than (\d+)/.test(message)) return `Must be at least ${RegExp.$1} characters.`;
  if (/more than (\d+)/.test(message)) return `Must be at most ${RegExp.$1} characters.`;
  if (/required property/.test(message)) return 'This is required.';
  return message.charAt(0).toUpperCase() + message.slice(1);
}

export function useFormErrors<K extends string>(fields: readonly K[], aliases: Partial<Record<string, K>> = {}) {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<K>>({});
  const [formError, setFormError] = useState<ApiError | null>(null);

  const clear = useCallback(() => {
    setFieldErrors({});
    setFormError(null);
  }, []);

  const setFromError = useCallback(
    (err: unknown) => {
      const e = ApiError.from(err);
      const known = new Set<string>(fields);
      const resolve = (raw: string): K | null => {
        const key = (aliases[raw] ?? raw) as string;
        return known.has(key) ? (key as K) : null;
      };
      const next: FieldErrors<K> = {};

      if (e.field) {
        const k = resolve(fieldKey(e.field));
        if (k) next[k] = e.message;
      }
      const list = Array.isArray(e.details.fields) ? (e.details.fields as ValidationEntry[]) : [];
      for (const entry of list) {
        if (typeof entry.field !== 'string') continue;
        const k = resolve(fieldKey(entry.field));
        if (k && !next[k]) next[k] = humanize(String(entry.message ?? 'is invalid'));
      }

      setFieldErrors(next);
      setFormError(Object.keys(next).length > 0 ? null : e);
    },
    [fields, aliases],
  );

  const setField = useCallback((key: K, message: string) => setFieldErrors((prev) => ({ ...prev, [key]: message })), []);

  return { fieldErrors, formError, setFromError, setField, setFieldErrors, clear };
}
