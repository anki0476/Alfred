"use client";

import { lazy, Suspense, useEffect, useState, type CSSProperties } from "react";
import { MeetAlfred } from "./MeetAlfred";

import { PopLink } from "../ui/pop-button";
import { AnnotatedText } from "../ui/annotated-text";
import { SmoothScroll } from "../SmoothScroll";
import "./landing.css";

// The 3D computer (three.js) loads as its own chunk, so the page is interactive before the scene is built.
const RetroComputer = lazy(() => import("./RetroComputer").then((m) => ({ default: m.RetroComputer })));

export default function LandingPage() {
  const [meetPose, setMeetPose] = useState({ x: 0, y: 0, height: 850 });
  const [meeting, setMeeting] = useState(false);
  const sound = false;
  const [intro, setIntro] = useState(0);
  // Build the scene just after the first paint, in its own task, so it never stacks onto hydration.
  const [sceneReady, setSceneReady] = useState(false);
  useEffect(() => { let t = 0; const f = requestAnimationFrame(() => { t = window.setTimeout(() => setSceneReady(true), 0); }); return () => { cancelAnimationFrame(f); clearTimeout(t); }; }, []);

  return <div className={`alfred-experience ${meeting ? "is-meeting" : ""}`} style={{ "--meet-x": `${meetPose.x}px`, "--meet-y": `${meetPose.y}px`, "--meet-height": `${meetPose.height}px` } as CSSProperties}><SmoothScroll /><main className="alfred-landing" id="home">
    <a className="alfred-skip" href="#start-learning">Skip to start learning</a>
    <header className="alfred-header">
      <div className="alfred-identity">
        <a href="#home" className="alfred-wordmark" aria-label="Alfred home">alfred<span>.</span></a>
        <p className="alfred-eyebrow">A little curiosity. A deeper understanding.</p>
        <h1>Teach it.<br/><AnnotatedText key={intro} variant="doubleUnderline" delay={0.25} duration={0.8} color="text-[#a3b0e3]" className="alfred-title-annotation">Understand it<span>.</span></AnnotatedText></h1>

      </div>
      <nav className="alfred-nav" aria-label="Main navigation">
        <a href="#home" aria-current="page">Home</a>
        <a href="#how-it-works">How it works</a>
        <button onClick={() => { window.scrollTo({ top: 0, behavior: "instant" }); const scene = document.querySelector(".alfred-centerpiece")!.getBoundingClientRect(); const hero = document.querySelector(".alfred-landing")!.getBoundingClientRect(); const mobile = window.innerWidth <= 760; setMeetPose({x: window.innerWidth * (mobile ? .5 : .28) - (scene.left + scene.width / 2), y: window.innerHeight * (mobile ? .21 : .48) - (scene.top + scene.height / 2), height: hero.height}); setMeeting(true); }}>Meet Alfred</button>
        <a href="#faq">FAQ</a>
      </nav>
    </header>

    <div className="alfred-centerpiece" key={intro}><Suspense fallback={<div className="computer-mount" aria-hidden="true" />}>{sceneReady ? <RetroComputer sound={sound} showcase={meeting}/> : <div className="computer-mount" aria-hidden="true" />}</Suspense></div>

    {meeting && <MeetAlfred onClose={() => setMeeting(false)}/>}
    <div className="alfred-side-note"><span className="alfred-asterisk" aria-hidden="true">✳</span><p>You do the explaining.<br/>I’ll check it against your notes.</p></div>
    <div className="alfred-hello"><span className="alfred-handwriting">your curious study companion</span><AnnotatedText key={intro} variant="loopArrow" delay={0.6} duration={1.6} color="text-[#98a18f]" className="alfred-arrow-annotation"><span aria-hidden="true">&nbsp;</span></AnnotatedText></div>

    <div className="alfred-start" id="start-learning">
      <p className="alfred-keyboard-hint"><span aria-hidden="true">⌨</span> Go on, press a key.</p>
      <PopLink className="alfred-primary alfred-pop" href="/studio">Start learning <span className="alfred-enter" aria-hidden="true">↵</span></PopLink>

    </div>

    <footer className="alfred-footer">
      <div className="alfred-meta"><span className="alfred-eyebrow">The approach</span><p>Explain it in your own words.<br/>Find the gaps, together.</p></div>
      <div className="alfred-meta"><span className="alfred-eyebrow">On the desk</span><p>A very curious computer.</p></div>
      <div className="alfred-meta alfred-footer-sign"><span className="alfred-eyebrow">Made for understanding</span><p>Small steps. Real lightbulb moments.</p></div>

    </footer>


  </main>
  <section className="alfred-how" id="how-it-works" aria-labelledby="alfred-how-title"><div><span className="alfred-eyebrow">Learning by explaining</span><h2 id="alfred-how-title">Your thinking.<br/>A little clearer<span>.</span></h2><p>Explain, reflect, and try again.</p><a className="alfred-faq-start" href="/studio"><span>Start learning</span></a></div><div className="alfred-steps">
        <section><span aria-hidden="true">✳</span><div><h3>Bring your material</h3><p>Upload your notes, a chapter PDF or a photo of a textbook page, in any subject, then tell Alfred the topic you’ll teach.</p></div></section>
        <section><span aria-hidden="true">⌘</span><div><h3>Teach it out loud</h3><p>Explain it hands-free in English, Hindi or Hinglish. Get it right and Alfred confirms it against your source; get it wrong and it challenges your reasoning instead of just correcting you.</p></div></section>
        <section><span aria-hidden="true">✧</span><div><h3>Close the gaps</h3><p>Alfred walks you step by step to the right idea, brushes you up with fresh questions and saves every gap to your Mistake Notebook to revisit later.</p></div></section>
      </div></section>
  <section className="alfred-faq" id="faq" aria-labelledby="alfred-faq-title">
    <div className="alfred-faq-intro"><span className="alfred-eyebrow">A few things you might be wondering</span><h2 id="alfred-faq-title">Curiosity goes<br/>both ways<span>.</span></h2><p>Good questions are a great place to start.</p><div className="alfred-faq-mark" aria-hidden="true">?</div></div>
    <div className="alfred-faq-list">
      {[
        ["What is Alfred?", "A voice-first study companion built on the Feynman technique: if you can teach it, you understand it. You bring what you’re studying, teach a topic to Alfred out loud, and it checks your explanation against your own material."],
        ["How is this different from asking a chatbot?", "A chatbot gives you answers. Alfred makes you give them. When something’s off, it asks a question that exposes the gap and walks you to the right idea one step at a time. When you’re right, it brushes you up with fresh questions instead of moving on."],
        ["What can I upload?", "PDFs (up to 200 MB), photos of pages, text or Markdown notes, in any subject, from school chapters to college notes and competitive-exam revision. You can add several files at once and Alfred searches them together. No notes handy? Try a built-in sample in maths, physics or biology."],
        ["Do handwritten or scanned notes work?", "Yes. Alfred reads scanned PDFs and photos once, page by page, the first time you use them. After that, finding any topic in them takes just a few seconds."],
        ["Do I have to speak out loud?", "Voice is the main way to use Alfred: turn the mic on once and talk hands-free, saying “finished” when you’re done. You can explain for as long as you need. Typing always works too."],
        ["Can I explain in Hindi or Hinglish?", "Yes. Speak the way you think, in English, Hindi or a mix. Switch Alfred to हिंदी and it replies and speaks in Hindi. Your accent or grammar is never judged."],
        ["What happens when I get stuck?", "If you go quiet for five seconds while explaining, Alfred asks if you’d like a hint. Say yes for a nudge (never the answer), no to keep thinking, or just carry on talking."],
        ["What is the Mistake Notebook?", "Every gap Alfred finds is saved with your own words, the right idea and the passage from your notes. Say “revisit my mistakes” and Alfred tests you on one with a fresh question. Answer it correctly without a hint and it’s marked as understood."],
        ["What if Alfred mishears me?", "If a word or number is unclear, Alfred asks you to clarify before judging anything. A mishearing is never recorded as a mistake, and you can always edit what it heard."],
        ["Can Alfred make mistakes?", "Yes. Alfred uses AI, so it can be wrong. That’s why it judges you only against what your own material says, and shows the exact passage behind every judgement so you can check it."],
        ["Where do my files go?", "Your files stay in your browser. When you name a topic, only the few relevant passages are sent to the AI, never the whole file. Your voice is turned into text for Alfred. If an explanation had a mistake, its recording is kept only in your browser, next to that mistake in your notebook; delete the mistake and the recording goes too."],
      ].map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true"/></summary><p>{answer}</p></details>)}
      <a className="alfred-faq-start" href="/studio">Ready to think it through? <span>Start learning</span></a>
    </div>
    <footer className="alfred-faq-footer"><a href="#home" aria-label="Alfred, back to top">alfred<span>.</span></a><p>A little curiosity goes a long way.</p><a href="#home">Back to top</a></footer>
  </section></div>;
}

