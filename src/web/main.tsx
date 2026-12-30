import "@fontsource-variable/sofia-sans/wght.css";
import "@fontsource-variable/sofia-sans-condensed/wght.css";
import "./style.css";
import { MotionConfig } from "motion/react";
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useAddress, useLive } from "./api.ts";
import { Desk } from "./Desk.tsx";
import { Report } from "./Report.tsx";
import { Start } from "./Start.tsx";
import { Test } from "./Test.tsx";
import { Walk } from "./Walk.tsx";

function App() {
  const { state, lost } = useLive();
  const url = useAddress();
  const title = state?.inspection?.unit;
  useEffect(() => {
    document.title = title ? `${title} in Second Look` : "Second Look";
  }, [title]);

  if (!state) {
    return <p className="waiting">{lost ? "Can’t reach Second Look. Is it still running?" : "Opening the record"}</p>;
  }
  const { inspection } = state;
  const screen = () => {
    if (url.pathname === "/test") return <Test />;
    if (!inspection || url.pathname === "/start") return <Start state={state} />;
    if (url.pathname === "/walk") return <Walk state={state} inspection={inspection} url={url} />;
    if (url.pathname === "/report") return <Report inspection={inspection} />;
    return <Desk state={state} inspection={inspection} url={url} />;
  };
  return (
    <MotionConfig reducedMotion="user">
      {lost && (
        <p className="lost" role="status">
          Not connected. Anything you save now may not go through.
        </p>
      )}
      {screen()}
    </MotionConfig>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
