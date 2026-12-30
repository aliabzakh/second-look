import { useEffect, useRef, useState } from "react";

type Props = { guide: string | null; done: (photo: Blob | null) => void };

/** Lays the move-in photo over the camera, so both photos are taken from the same spot. */
export function Camera({ guide, done }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState("");
  const [strength, setStrength] = useState(45);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let closed = false;
    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("no camera");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1920 } },
        });
        if (closed) return stream.getTracks().forEach((t) => t.stop());
        if (video.current) video.current.srcObject = stream;
      } catch {
        setProblem("The camera isn’t available here. Go back and choose a photo instead.");
      }
    })();
    return () => {
      closed = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const take = () => {
    const v = video.current!;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")!.drawImage(v, 0, 0);
    canvas.toBlob((b) => done(b), "image/jpeg", 0.92);
  };

  return (
    <main className="camera">
      {problem ? (
        <p role="alert">{problem}</p>
      ) : (
        <div className="frame">
          <video ref={video} autoPlay playsInline muted onLoadedData={() => setReady(true)} />
          {guide && <img src={guide} alt="" style={{ opacity: strength / 100 }} />}
        </div>
      )}
      {guide && !problem && (
        <label>
          Move-in photo
          <input type="range" min="0" max="80" value={strength} onChange={(e) => setStrength(Number(e.target.value))} />
        </label>
      )}
      <div className="actions">
        <button onClick={() => done(null)}>Back</button>
        {!problem && (
          <button className="main" disabled={!ready} onClick={take}>
            Take photo
          </button>
        )}
      </div>
    </main>
  );
}
