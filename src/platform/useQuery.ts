import { useEffect, useRef, useState } from "react";
export function useQuery<T>(loader: () => Promise<T>, key: unknown) {
  const fn = useRef(loader);
  fn.current = loader;
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  const stable = JSON.stringify(key);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fn.current()
      .then((v) => {
        if (active) setData(v);
      })
      .catch((e) => {
        if (active) setError(e.message || "Request failed");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [stable, version]);
  return { data, error, loading, reload: () => setVersion((x) => x + 1) };
}
