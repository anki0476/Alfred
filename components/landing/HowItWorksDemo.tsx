"use client";
// Shows the three steps as text first; the live demo (GSAP + scripted cursors) loads only when the
// section is about to scroll into view, so the landing page stays as fast as before.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { HOW_STEPS } from "./how-steps";
import "./studio-demo.css";

const StudioDemo = lazy(() => import("./StudioDemo"));

function StaticSteps() {
  return <div className="alfred-steps">{HOW_STEPS.map((h) => <section key={h.title}><span aria-hidden="true">{h.mark}</span><div><h3>{h.title}</h3><p>{h.text}</p></div></section>)}</div>;
}

export function HowItWorksDemo() {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    // The wrapper uses display:contents (so the steps can span the whole section), so watch the section itself.
    const el = box.current?.parentElement;
    if (!el || typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "300px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={box} className="how-demo-root">{near ? <Suspense fallback={<StaticSteps />}><StudioDemo /></Suspense> : <StaticSteps />}</div>;
}
