import { WorkspaceHeader } from "../../components/WorkspaceHeader";
import "./about.css";
export const metadata = { title: "About Alfred" };
const measures = [
 ["Your work stays yours", "Saved sessions and notebooks are scoped to your account or private browser visitor cookie."],
 ["Safer requests", "Alfred checks where requests come from and limits upload and request sizes before processing them."],
 ["Protection against abuse", "Shared request limits help prevent automated abuse and excessive AI and voice usage."],
 ["Careful with your materials", "Uploaded material is treated as untrusted content. Supported file types are checked, and text is displayed without running it as code."],
 ["Keys stay on the server", "AI and voice API keys are kept out of browser code. Learning API responses are marked not to be cached."],
 ["Checked and maintained", "Security fixes are covered by regression tests. The latest review included dependency checks, a production build and local API checks."]
];
export default function AboutPage(){return <div className="app-shell"><WorkspaceHeader active="/about"/><main className="about-alfred"><span className="eyebrow">A LITTLE CURIOSITY. A LITTLE CARE.</span><h1>About Alfred</h1><p className="about-intro">Your study companion for explaining, checking and understanding. Built with care for your learning and your data.</p><h2>Security, simply.</h2><div className="about-measures">{measures.map(([title,text])=><section key={title}><h3>{title}</h3><p>{text}</p></section>)}</div><p className="about-note">Uploaded files are saved in this browser. Material you choose to practise with, and voice you submit, are sent to the AI or speech service to process your request. Security is ongoing; no review guarantees zero risk.</p></main></div>}
