import { WorkspaceHeader } from "../../components/WorkspaceHeader";
import "./about.css";
export const metadata = { title: "About Alfred" };

const session = [
  ["1 · Bring your material", "Upload notes, a chapter PDF or a photo of a page, in any subject, from school to college to competitive exams. No notes handy? Try a sample in maths, physics or biology."],
  ["2 · Say what you'll teach", "“I'll teach you escape velocity.” Alfred finds the pages that cover it and confirms the scope in one sentence."],
  ["3 · Explain it out loud", "Turn the mic on once and talk hands-free, as if teaching a friend. Say “finished” when you're done; typing always works too."],
  ["4 · Right? Brush up.", "If your explanation matches your source, Alfred says so, shows the passage, and asks two or three quick questions, one of them a “what would happen if…”."],
  ["5 · Wrong? Get challenged.", "Alfred never just says “wrong”. It asks a question that exposes the gap, then walks you to the right idea one step at a time, with you doing each step."],
  ["6 · Stuck? Ask, or wait.", "Silent for five seconds? Alfred asks if you'd like a hint. Say yes for a nudge (never the answer), no to keep thinking, or just carry on."],
];

const material = [
  ["Read once, searched in seconds", "Each file is read a single time and its text is saved with it. After that, naming a topic takes a few seconds, whether the PDF has 8 pages or 800."],
  ["Handwritten and scanned notes", "Photos and scanned PDFs are transcribed once, page by page, so Alfred can search and quote even handwritten notes."],
  ["Several files at once", "Add more than one file and Alfred searches them together, telling you which file and page each quote comes from."],
  ["Large PDFs welcome", "PDFs up to 200 MB are supported, so whole chapters and books work, not just short handouts."],
];

const voice = [
  ["English, Hindi and Hinglish", "Speak the way you think. Switch Alfred to हिंदी and it replies and speaks in Hindi. Your accent is never graded."],
  ["Long explanations are safe", "Talk for as long as you need. Your speech is transcribed in short pieces as you go, and nothing is lost if the connection hiccups."],
  ["It talks back, naturally", "Alfred speaks its replies sentence by sentence, with short phrases like “let me check that against your notes” while it thinks."],
  ["Spoken commands", "“Hint”, “repeat”, “finished”, “new topic”, “revisit my mistakes”, in English or Hindi."],
];

const memory = [
  ["A Mistake Notebook that remembers", "Every gap Alfred finds is saved with your own words, the right idea and the source quote."],
  ["Revisit, don't reread", "Say “revisit my mistakes” and Alfred asks a fresh question about one. Answer it correctly without a hint and it's marked as understood."],
];

const privacy = [
  ["Your files stay with you", "Uploaded files are stored in this browser, not on our servers. Clearing your browser data removes them."],
  ["Only what's needed is sent", "When you name a topic, only the few relevant passages are sent to the AI, never your whole file. Scanned pages and photos are sent once, so they can be turned into text."],
  ["Your voice stays with you", "Your recording is transcribed for Alfred. If an explanation had a mistake, its recording is kept only in your browser, next to that mistake in your notebook, so you can hear what you said. Delete the mistake and the recording goes too."],
  ["Your notebook is private", "Your Mistake Notebook is tied to your account, or to a private cookie in this browser, so no one else can see it."],
  ["Safer by design", "Request sizes and rates are limited, uploaded content is treated as untrusted text and never run as code, and API keys stay on the server."],
];

const Grid = ({ items }: { items: string[][] }) => <div className="about-measures">{items.map(([title, text]) => <section key={title}><h3>{title}</h3><p>{text}</p></section>)}</div>;

export default function AboutPage() {
  return <div className="app-shell"><WorkspaceHeader active="/about" /><main id="main-content" className="about-alfred">
    <span className="eyebrow">A LITTLE CURIOSITY. A LITTLE CARE.</span>
    <h1>About Alfred</h1>
    <p className="about-intro">Alfred is a voice-first study companion built on the Feynman technique: if you can teach it, you understand it. Bring what you're studying, teach it to Alfred out loud, and it checks you against your own source, challenges you when you're wrong, and doesn't let go until you really get it.</p>

    <h2>A session with Alfred.</h2>
    <p className="about-intro">Six steps, all of them doable by voice.</p>
    <Grid items={session} />

    <h2>Built for real study material.</h2>
    <p className="about-intro">Coaching notes, textbook chapters and handwritten pages, not just tidy handouts.</p>
    <Grid items={material} />

    <h2>Voice, made for India.</h2>
    <p className="about-intro">Explaining out loud is faster and more natural than typing a polished answer.</p>
    <Grid items={voice} />

    <h2>Learning that sticks.</h2>
    <Grid items={memory} />

    <p className="about-note">Alfred uses AI, so it can make mistakes. It judges you only against what your material says. It doesn't check whether the material itself is correct, and it always shows the passage it relied on so you can check it yourself.</p>

    <h2>Your privacy, simply.</h2>
    <Grid items={privacy} />
    <p className="about-note">Text you send and voice you record are processed by our AI and speech providers (OpenAI and Sarvam) only to answer your request. Security is ongoing work, and no system can promise zero risk.</p>
    <section id="music-credits">
      <h2>Music credits.</h2>
      <p><strong>City Nights</strong> by <a href="https://purrplecat.com/">Purrple Cat</a>, released April 20, 2021. Licensed under <a href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0 International (CC BY 4.0)</a>.</p>
      <p>Tracks: Crescent Moon, Star Bright, Solitude, Wish You Were Here, Visions, Can't Sleep, Dark Corners, Streetlights, Time to Think, Alley Cat and Dancing Shadows.</p>
      <p>Audio downloaded from the <a href="https://purrplecat.itch.io/city-nights">creator's official album page</a>. For Alfred, the tracks were joined in album order and re-encoded as one looping MP3. No endorsement by the artist is implied.</p>
      <p><a href="/audio/CITY-NIGHTS-CREDITS.txt">Attribution and source details</a> · <a href="/audio/CC-BY-4.0.txt">Full licence text</a></p>
    </section>
  </main></div>;
}
