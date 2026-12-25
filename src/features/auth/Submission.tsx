import { useRef, useState } from "react";

/** Prevent two submissions even before a React render commits the disabled state. */
export function useSubmission() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  async function submit(work: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await work();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, submit };
}
