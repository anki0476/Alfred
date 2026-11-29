"""Builds docs/deck/Alfred-Pitch-Deck.pdf (16:9, text-first: judges read the words)."""
from reportlab.lib.pagesizes import landscape
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph, Frame, Table, TableStyle
from reportlab.pdfgen import canvas
import os

W, H = 960, 540
INK, MUTED, ACCENT, SOFT, BG, LINE = HexColor("#22252d"), HexColor("#5f6170"), HexColor("#475cda"), HexColor("#edeff9"), HexColor("#f7f8fb"), HexColor("#dfe2ee")
GREEN = HexColor("#2f8a57")
OUT = os.path.join(os.path.dirname(__file__), "Alfred-Pitch-Deck.pdf")

eyebrow = ParagraphStyle("eyebrow", fontName="Helvetica-Bold", fontSize=11, textColor=ACCENT, leading=14)
title = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=30, textColor=INK, leading=36)
body = ParagraphStyle("body", fontName="Helvetica", fontSize=14.5, textColor=INK, leading=21)
small = ParagraphStyle("small", parent=body, fontSize=12, leading=17, textColor=MUTED)
bullet = ParagraphStyle("bullet", parent=body, leftIndent=16, bulletIndent=2, spaceAfter=7)
cell = ParagraphStyle("cell", parent=body, fontSize=11.5, leading=15.5)
cellb = ParagraphStyle("cellb", parent=cell, fontName="Helvetica-Bold")

c = canvas.Canvas(OUT, pagesize=(W, H))
c.setTitle("Alfred: Teach it. Understand it. (Pitch deck)")
c.setAuthor("Ankit Shrivastava")
c.setSubject("India Runs on Voice, Round 2. Theme: Inclusive education")
page = [0]

def slide(kicker, heading, flow_left=None, flow_right=None, split=0.56):
    page[0] += 1
    c.setFillColor(BG); c.rect(0, 0, W, H, stroke=0, fill=1)
    c.setFillColor(ACCENT); c.rect(0, H - 6, W, 6, stroke=0, fill=1)
    c.setFillColor(MUTED); c.setFont("Helvetica", 10)
    c.drawString(48, 22, "Alfred  |  India Runs on Voice, Round 2  |  Inclusive education")
    c.drawRightString(W - 48, 22, str(page[0]))
    head = [Paragraph(kicker.upper(), eyebrow), Paragraph(heading, title)]
    Frame(48, H - 150, W - 96, 120, showBoundary=0, leftPadding=0, rightPadding=0).addFromList(head, c)
    if flow_left is not None and flow_right is None:
        Frame(48, 44, W - 96, H - 200, showBoundary=0, leftPadding=0, rightPadding=0).addFromList(flow_left, c)
    elif flow_left is not None:
        lw = (W - 96 - 30) * split
        Frame(48, 44, lw, H - 200, showBoundary=0, leftPadding=0, rightPadding=0).addFromList(flow_left, c)
        Frame(48 + lw + 30, 44, W - 96 - 30 - lw, H - 200, showBoundary=0, leftPadding=0, rightPadding=0).addFromList(flow_right, c)
    for leftover in (head, flow_left or [], flow_right or []):
        if leftover: raise SystemExit(f"Slide {page[0]} ({kicker}) overflows: {len(leftover)} item(s) didn't fit")
    c.showPage()

P = lambda t, s=body: Paragraph(t, s)
B = lambda items: [Paragraph(t, bullet, bulletText="•") for t in items]

def table(rows, widths, header=True):
    data = [[P(x, cellb if (header and i == 0) else cell) for x in r] for i, r in enumerate(rows)]
    t = Table(data, colWidths=widths)
    style = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.6, LINE),
             ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 6), ("LEFTPADDING", (0, 0), (-1, -1), 6)]
    if header: style.append(("BACKGROUND", (0, 0), (-1, 0), SOFT))
    t.setStyle(TableStyle(style))
    return t

# 1. Title
page[0] += 1
c.setFillColor(BG); c.rect(0, 0, W, H, stroke=0, fill=1)
c.setFillColor(ACCENT); c.rect(0, H - 6, W, 6, stroke=0, fill=1)
Frame(64, 80, W - 128, H - 150, showBoundary=0).addFromList([
    P("INDIA RUNS ON VOICE  |  ROUND 2  |  THEME: INCLUSIVE EDUCATION", eyebrow),
    P("<font size=64><b>Alfred</b></font>", ParagraphStyle("big", parent=title, leading=74)),
    P("<font size=26>Teach it. Understand it.</font>", ParagraphStyle("sub", parent=title, leading=34, textColor=INK)),
    P("&nbsp;", body),
    P("A voice-first study companion for Indian students. Bring what you're studying, teach it to Alfred out loud in English, Hindi or Hinglish, "
      "and Alfred checks you against your own source, challenges you when you're wrong, and guides you until you really get it.", body),
    P("&nbsp;", body),
    P("Live demo: <b>alfred.ankiii.chatgpt.site</b>   |   Code: <b>github.com/anki0476/Alfred</b>", small),
], c)
c.showPage()

# 2. Problem
slide("The problem", "Students can follow a solution. They can't explain it.",
  B(["A worked example makes sense, so the student moves on. When the question changes in the exam, they can't say which method to use, or why.",
     "Most students in India revise alone: at home, in hostels, after coaching. <b>No one is free to listen to their reasoning</b> and catch the gap.",
     "Chatbots hand over answers, videos explain, and the student does the passive part. The gap is found too late: in the exam.",
     "Typing out an explanation is slow and unnatural, especially for students who think in Hinglish or Hindi."]),
  [P("<b>The Feynman technique works</b>: if you can teach it simply, you understand it. But it needs a listener who knows the material, asks the right question, and never just gives the answer.", body),
   P("&nbsp;", body),
   P("Alfred is that listener, available to every student, in their language, by voice.", ParagraphStyle("hl", parent=body, textColor=ACCENT, fontName="Helvetica-Bold"))])

# 3. Solution
slide("The solution", "Teach it to Alfred, out loud.",
  B(["<b>1. Bring your material.</b> Notes, chapter PDFs, photos of handwritten pages, in any subject. Or start with a built-in sample.",
     "<b>2. Say what you'll teach.</b> \"I'll teach you escape velocity.\" Alfred finds the pages that cover it and confirms the scope.",
     "<b>3. Explain hands-free.</b> Talk as long as you need. Say \"finished\" when done.",
     "<b>4. Right? Brush up.</b> Alfred confirms it matches your source, quotes the passage, and asks 2 to 3 fresh questions (one is always \"what would happen if...\").",
     "<b>5. Wrong? Get challenged.</b> Never just \"wrong\": a question that exposes the gap, then step-by-step guidance with the student doing each step.",
     "<b>6. Stuck for 5 seconds?</b> \"Would you like a hint?\" Yes, no or silence are all handled.",
     "<b>7. Remember.</b> Every gap goes to a Mistake Notebook, with a voice note of what the student said, and onto a revision to-do list. \"Revisit my mistakes\" tests it again with a fresh question."]))

# 4. Users & market
slide("Who it's for", "Every student who revises alone, starting with board-exam students.",
  [table([["Segment (India, approx.)", "Size"],
          ["School students (UDISE+)", "~25 crore"],
          ["Higher-education students (AISHE)", "~4.3 crore"],
          ["Class 10 and 12 board candidates per year (all boards)", "~3 crore"],
          ["JEE Main + NEET candidates per year", "~35 lakh"]], [330, 120]),
   P("Approximate public figures (UDISE+, AISHE, exam bodies), rounded.", small)],
  [P("<b>Beachhead:</b> Class 10 and 12 board-exam students who self-study from notes and coaching material, on a phone or laptop, in English, Hindi or Hinglish.", body),
   P("&nbsp;", body),
   P("<b>Why them first:</b> a fixed exam date, high motivation, shared material (teachers can review it), and a measurable outcome for our pilot.", body),
   P("&nbsp;", body),
   P("<b>Then:</b> competitive-exam aspirants (JEE, NEET) and college students. The product already works on any uploaded material, so expansion is distribution, not rebuilding.", body)], split=0.52)

# 5. Why voice
slide("Why voice, why India", "Explaining is speaking. Typing gets in the way.",
  B(["<b>Hindi, English and Hinglish</b>: speak the way you think. Alfred replies and speaks in Hindi when asked. Accent and grammar are never graded.",
     "<b>Hands-free:</b> turn the mic on once. Spoken commands: \"finished\", \"hint\", \"repeat\", \"new topic\", \"revisit my mistakes\", \"start timer\".",
     "<b>Long explanations are safe:</b> speech is cut into short pieces at natural pauses (measured against the room's own noise), and nothing is lost if the network blips.",
     "<b>Natural replies:</b> Alfred speaks sentence by sentence as soon as each is ready, with a short \"let me check that against your notes\" while it thinks.",
     "<b>Works without a voice key</b> in Chrome or Edge, using the browser's speech recognition as a fallback."]))

# 6. Trust
slide("Why students can trust it", "Grounded in their own source, never in guesses.",
  B(["Every verdict, correction and hint <b>quotes the exact passage</b> from the student's material. Quotes are checked word for word against the source before they are shown.",
     "<b>Clarify before judging:</b> if a word or number was misheard, Alfred asks first. A mishearing is never recorded as a mistake.",
     "<b>Challenge, don't correct:</b> the student does the thinking. Alfred never reveals the answer before the student has tried and been probed.",
     "<b>No quote, no verdict:</b> if the AI's quote isn't found in the source, Alfred shows no judgement at all and asks the student to restate.",
     "<b>Evidence, not vibes:</b> a gap is <i>verified</i> only when the student later answers a fresh question correctly without a hint; ticking it off yourself is labelled as not yet retested.",
     "<b>Honest limits:</b> Alfred judges against what the material says; it does not claim to verify the material itself, and it says when the source doesn't cover something."]))

# 7. Built for real material
slide("Built for real study material", "Fast on big, messy, handwritten files.",
  [P("Coaching notes in India are often scans of handwritten pages. Alfred reads each file <b>once</b>, caches the text in the browser, then searches it locally and sends only the relevant pages to the AI.", body),
   P("&nbsp;", body),
   table([["Measured on real JEE notes", "Before", "Now"],
          ["8-page handwritten formula sheet: naming a topic", "14.6 s every time", "3.2 s"],
          ["26-page, 47 MB handwritten chapter", "Not possible (too big)", "3.4 s per topic"],
          ["Two files searched together", "Not possible", "3.8 s"],
          ["74 s continuous spoken explanation", "Lost (upload failed)", "Fully transcribed"]], [400, 190, 150]),
   P("First read of a scanned file is one-time and happens in the background (about 10 s for 8 pages, 35 s for 26 dense pages). PDFs up to 200 MB; several files at once.", small)])

# 8. Product today
slide("What's built (Round 2)", "A working product, not a mock-up.",
  B(["Study Studio: hands-free explanation, grounded verdict, challenge, guidance, brush-ups, hint offer.",
     "Mistake Notebook with retests, voice notes and verified status, plus a revision to-do list in sync.",
     "English and Hindi voice (Sarvam STT/TTS), spoken commands, browser-speech fallback.",
     "pdf.js text extraction, one-time reading of scans, local search across files.",
     "Pomodoro timer, reacting mascot, sessions that survive a reload, live demo in English and Hindi.",
     "Runs with <b>docker compose up</b> without any keys; 53 automated tests; live at alfred.ankiii.chatgpt.site."]),
  [P("<b>Stack</b>", body), P("Next.js-compatible app on a Cloudflare Worker (local D1/SQLite), Docker for self-hosting.", small),
   P("<b>AI</b>", body), P("OpenAI Responses (GPT-6 Luna) for reading sources, verdicts, guidance and hints. Strict schemas, quote checks, lenient parsing so small slips never break a session.", small),
   P("<b>Voice</b>", body), P("Sarvam Saaras (speech-to-text) and Bulbul (text-to-speech) for Indian languages; browser speech as fallback.", small),
   P("<b>Privacy</b>", body), P("Files stay in the browser; only relevant passages are sent. A recording is kept only for an explanation with a mistake, only in the student's browser, and is deleted with the mistake.", small)], split=0.58)

# 9. Dependencies & risks
slide("What it depends on", "Every dependency has a fallback.",
  [table([["Dependency", "Used for", "If it gets costly or stops working"],
          ["OpenAI Responses (GPT-6 Luna)", "Reading sources, verdicts, guidance, hints, transcribing scans", "Model is pinned behind one interface and can be swapped; only short excerpts are sent (not whole files), keeping cost per turn low; failed answers are rejected, never shown; work is preserved"],
          ["Sarvam (Saaras STT, Bulbul TTS)", "Indian-language speech in and out", "Browser speech recognition and synthesis take over automatically; typing always works"],
          ["Browser (pdf.js, IndexedDB)", "Reading PDFs once, storing files locally", "Open-source and offline; no server cost for storing files"],
          ["Hosting (OpenAI Sites / Docker)", "Live app and per-learner notebook", "Docker image runs anywhere; SQLite-compatible database; request limits protect against abuse and runaway cost"]],
         [190, 230, 444])])

# 10. Go-to-market
slide("Launch plan", "Pilot, prove, then spread through the people students already trust.",
  B(["<b>Pilot (4 weeks, 100 students):</b> Class 10 and 12 students on teacher-reviewed chapters. Compare Alfred-assisted revision with usual revision at equal study time.",
     "<b>Target:</b> +15 percentage points on unfamiliar application questions one week later. Expand only if learning, reliability and cost justify it.",
     "<b>Channels:</b> school and coaching teachers (they bring the material), student WhatsApp and Telegram study groups, education YouTubers and Instagram creators, campus ambassadors.",
     "<b>Business model:</b> free tier (a few sessions a day); student Pro at about Rs. 99 per month for unlimited sessions and large files; per-seat plans for coaching institutes and schools.",
     "<b>Next 1,000 students:</b> through educator referrals and study groups, then competitive-exam communities."]))

# 11. Metrics & roadmap
slide("How we'll know, and what's next", "Measure learning, not clicks.",
  [table([["Metric", "Target"],
          ["North star: gaps repaired per week (found, then answered correctly without help)", "Grows weekly"],
          ["Sessions completed hands-free", "70% or more"],
          ["Time to first explanation", "Under 90 s with an upload"],
          ["Learning gain in the pilot", "+15 pp"]], [330, 130])],
  [P("<b>Round 3 (finale):</b>", body),
   *B(["Pattern map: recurring methods across the material (when a method applies, why, its pitfalls).",
       "Code-checked numerical answers for maths and physics.",
       "Scope across chapters (\"cover chapters 2 to 5\") and an \"unsure\" status for shaky-but-correct answers.",
       "Mobile-first Studio and a 10-student test with teacher review."])], split=0.5)

# 12. Close
slide("Alfred", "If you can teach it, you understand it.",
  [P("Alfred turns any student's own notes into a patient, voice-first tutor that listens, challenges and remembers, in the language they think in.", body),
   P("&nbsp;", body),
   P("<b>Try it:</b> alfred.ankiii.chatgpt.site  (Study studio, pick a sample, teach out loud)", body),
   P("<b>Code:</b> github.com/anki0476/Alfred  (runs with docker compose up, no keys needed to start)", body),
   P("&nbsp;", body),
   P("Built by Ankit Shrivastava for India Runs on Voice (Scaler x Wispr Flow).", small)])

c.save()
print("wrote", OUT, page[0], "pages")
