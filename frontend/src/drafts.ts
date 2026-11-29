import { useEffect, useState } from "react";
/** Recovery is local to this browser; the database remains the saved record. */
export function useDraft<T extends { id: string }>(
  key: string,
  valid: (value: unknown) => value is T,
) {
  const [value, setValue] = useState<T | null>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return valid(v) ? v : null;
    } catch {
      return null;
    }
  });
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
      setError("");
    } catch {
      setError(
        "Browser draft recovery is unavailable. Save your work before leaving.",
      );
    }
  }, [key, value]);
  return [value, setValue, error] as const;
}
