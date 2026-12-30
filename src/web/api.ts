import { useEffect, useState } from "react";
import type { State } from "../shared/types.ts";

/** Follows the server's live state, so every open screen shows the same thing. */
export function useLive() {
  const [state, setState] = useState<State | null>(null);
  const [lost, setLost] = useState(false);
  useEffect(() => {
    const live = new EventSource("/api/live");
    live.onmessage = (e) => {
      setState(JSON.parse(e.data));
      setLost(false);
    };
    live.onerror = () => setLost(true);
    return () => live.close();
  }, []);
  return { state, lost };
}

async function send(path: string, init: RequestInit) {
  const reply = await fetch(path, { method: "POST", ...init }).catch(() => {
    throw new Error("Couldn’t save. Check that Second Look is still running.");
  });
  const body = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(body.error ?? "Something went wrong. Try again.");
  return body;
}

export const post = (path: string, body: unknown = {}) =>
  send(path, { headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export function sendFile(path: string, file: File) {
  const body = new FormData();
  body.append("file", file);
  return send(path, { body });
}

/** Shrinks a photo before sending it. Redrawing it also drops its location data. */
export async function sendPhoto(id: string, when: "move-in" | "move-out", photo: Blob) {
  const image = await createImageBitmap(photo).catch(() => {
    throw new Error("This browser can’t open that photo. Try a JPEG or PNG.");
  });
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const body = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  if (!body) throw new Error("Couldn’t prepare that photo.");
  return send(`/api/items/${id}/photo/${when}`, { headers: { "content-type": "image/jpeg" }, body });
}

/** Runs one action at a time and keeps its error next to the button that caused it. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await job();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

/** The address bar is the only place that remembers which screen is open. */
export function useAddress() {
  const [url, setUrl] = useState(() => new URL(location.href));
  useEffect(() => {
    const read = () => setUrl(new URL(location.href));
    addEventListener("popstate", read);
    return () => removeEventListener("popstate", read);
  }, []);
  return url;
}

export function go(to: string, replace = false) {
  history[replace ? "replaceState" : "pushState"](null, "", to);
  dispatchEvent(new PopStateEvent("popstate"));
}
