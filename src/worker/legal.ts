// Public legal & support pages served straight from the Worker (200 OK, no login, no JS).
// Required by Apple App Store Review (5.1.1 privacy policy, 1.5 support URL) and Google Play
// (Privacy Policy, Data Deletion, AI-Generated Content policy).

export const SUPPORT_EMAIL = "support@senseocracy.org";
const OPERATOR = "App Factory Labs / Election Powerhouse";
const EFFECTIVE_DATE = "December 22, 2026";

type LegalPageKey = "privacy" | "terms" | "support";

const NAV: { key: LegalPageKey; href: string; label: string }[] = [
  { key: "privacy", href: "/privacy", label: "Privacy" },
  { key: "terms", href: "/terms", label: "Terms" },
  { key: "support", href: "/support", label: "Support" },
];

function layout(opts: {
  key: LegalPageKey;
  title: string;
  eyebrow: string;
  description: string;
  body: string;
}): string {
  const nav = NAV.map(
    (n) =>
      `<a href="${n.href}"${n.key === opts.key ? ' class="on" aria-current="page"' : ""}>${n.label}</a>`
  ).join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#0B1F3A" />
<title>${opts.title} — Senseocracy</title>
<meta name="description" content="${opts.description}" />
<link rel="canonical" href="https://senseocracy.org/${opts.key}" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet" />
<style>
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#F4F7FB;color:#0B1F3A;font-family:"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-weight:500;line-height:1.65;-webkit-font-smoothing:antialiased;
background-image:radial-gradient(circle at 10% 0,rgba(37,99,235,.085),transparent 36%),radial-gradient(circle at 90% 4%,rgba(225,29,72,.075),transparent 34%);background-repeat:no-repeat}
.stripe{height:4px;background:linear-gradient(90deg,#0B1F3A 0%,#2563EB 50%,#E11D48 100%)}
header{background:rgba(255,255,255,.96);border-bottom:2px solid #DCE4F0;padding-top:env(safe-area-inset-top)}
.bar{max-width:760px;margin:0 auto;padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:#0B1F3A;font-weight:800;font-size:19px;letter-spacing:-.03em}
.mark{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:11px;background:#0B1F3A;color:#E11D48;font-size:17px}
nav{display:flex;gap:6px}
nav a{text-decoration:none;color:#475B78;font-size:13px;font-weight:700;padding:6px 13px;border-radius:999px}
nav a:hover{background:#EEF3FA;color:#0B1F3A}
nav a.on{background:#0B1F3A;color:#fff}
main{max-width:760px;margin:0 auto;padding:26px 18px 56px}
.card{background:#fff;border:2px solid #DCE4F0;border-radius:24px;padding:26px 22px;box-shadow:0 14px 36px rgba(11,31,58,.06)}
@media(min-width:640px){.card{padding:36px 40px}main{padding-top:36px}}
.eyebrow{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;color:#2563EB}
.eyebrow b{color:#E11D48}
h1{margin:8px 0 6px;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-.03em}
@media(min-width:640px){h1{font-size:38px}}
.meta{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;font-weight:500;color:#6C7F99}
h2{margin:30px 0 8px;font-size:19px;font-weight:800;letter-spacing:-.02em;line-height:1.25}
h3{margin:18px 0 4px;font-size:15px;font-weight:800}
p,li{font-size:15px;color:#33455F}
p{margin:0 0 12px}
ul,ol{margin:0 0 14px;padding-left:20px}
li{margin-bottom:7px}
strong{color:#0B1F3A;font-weight:700}
a{color:#1D4ED8;text-underline-offset:3px;overflow-wrap:anywhere}
.tldr{margin:18px 0 4px;padding:0;list-style:none;display:grid;gap:8px}
.tldr li{margin:0;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:14px;padding:10px 14px;font-size:14px;font-weight:600;color:#0B1F3A}
.note{background:#FFF1F2;border:1px solid #FECDD3;border-radius:14px;padding:12px 14px;font-size:14px;color:#881337;font-weight:600;margin:0 0 14px}
.cta{display:inline-block;margin:4px 0 6px;background:#2563EB;color:#fff;text-decoration:none;font-weight:800;font-size:14px;padding:11px 18px;border-radius:14px;border:2px solid #1D4ED8;border-bottom-width:5px}
.pills{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px;padding:0;list-style:none}
.pills li{margin:0;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;font-weight:700;color:#1D4ED8;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:999px;padding:3px 10px}
footer{max-width:760px;margin:0 auto;padding:0 18px calc(34px + env(safe-area-inset-bottom));font-size:12px;color:#6C7F99;display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:space-between}
footer a{color:#475B78;font-weight:700}
</style>
</head>
<body>
<div class="stripe"></div>
<header>
  <div class="bar">
    <a class="brand" href="/"><span class="mark" aria-hidden="true">★</span>Senseocracy</a>
    <nav aria-label="Legal and support">${nav}</nav>
  </div>
</header>
<main>
  <article class="card">
    <div class="eyebrow"><b>★</b> ${opts.eyebrow}</div>
    <h1>${opts.title}</h1>
    <div class="meta">Effective ${EFFECTIVE_DATE} · ${OPERATOR}</div>
    ${opts.body}
  </article>
</main>
<footer>
  <span>© 2026 ${OPERATOR}. Senseocracy is non-partisan and is not affiliated with any candidate, campaign, party, or government agency.</span>
  <span><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/support">Support</a> · <a href="/">Open Senseocracy</a></span>
</footer>
</body>
</html>`;
}

const MAIL = `<a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>`;

const DATA_SOURCES = `<ul class="pills">
  <li>FEC</li><li>U.S. Census Bureau</li><li>119th Congress roll calls</li><li>OpenStates</li><li>NGA</li><li>NCES school finance</li><li>U.S. Treasury</li>
</ul>`;

export function renderPrivacyPage(): string {
  return layout({
    key: "privacy",
    title: "Privacy Policy",
    eyebrow: "Your data, plainly",
    description:
      "How Senseocracy handles your street address, ballot picks, AI chat and optional pledge verification. No account, no ad tracking, in-app data deletion.",
    body: `
<ul class="tldr">
  <li>No account, no password, no sign-in. You can use every core feature anonymously.</li>
  <li>No advertising, no ad SDKs, no third-party analytics or cross-app tracking. We do not sell or rent data.</li>
  <li>The app never asks for GPS location, contacts, photos, camera, or microphone.</li>
  <li>You can erase your data in the app in one tap, or by emailing ${MAIL}.</li>
</ul>

<h2>1. Who we are</h2>
<p>Senseocracy is a non-partisan civic app operated by ${OPERATOR} ("we", "us"). It runs on the web and as iOS and Android apps. Questions about this policy: ${MAIL}.</p>

<h2>2. What we process, and why</h2>

<h3>The street address you type</h3>
<p>To find the offices that govern your street, the address you enter is sent from our server to the <strong>U.S. Census Bureau Geocoder</strong>, which returns your matched address, coordinates, and districts (congressional, state legislative, county, place, school district, census tract). We do not attach the address to a name or account. Lookup results are cached temporarily on our hosting provider's network so repeat lookups are fast (the district lookup for up to 24 hours, the assembled ballot for a few minutes), then expire.</p>

<h3>An anonymous session ID</h3>
<p>The first time you open Senseocracy, your device generates a random ID and keeps it in the app's local storage. It is not linked to your identity. We use it to:</p>
<ul>
  <li>save your <strong>ballot draft picks</strong> (candidate or "holding out" per seat, plus any note you add). Picks are kept on your device and on our server under a one-way SHA-256 hash of the session ID, so we can show honest aggregate counts of how many neighbors drafted a candidate;</li>
  <li>remember which <strong>60-second briefs</strong> you have completed.</li>
</ul>

<h3>Optional pledge verification (email or SMS code)</h3>
<p>Only if you choose to add a verified pledge to a district contract, we ask for your name, the matched street address, and an email address or mobile number. We send a one-time code to that contact by email (via Resend) or text message (via Twilio) when those services are enabled. We keep:</p>
<ul>
  <li>the name and matched address you submitted with that verification request;</li>
  <li>your email or phone number <strong>only as a one-way SHA-256 hash</strong>, used to prevent duplicate pledges. We do not keep the readable email address or phone number, and we do not send marketing messages;</li>
  <li>the pledge itself: office, demand, state, census tract, and the geocoded coordinates of the matched address.</li>
</ul>
<p>Publicly, pledges appear as counts. The public pledge map shows one point per census tract and office, positioned from the geocoded locations of the pledges in that tract. Names, emails, and phone numbers are never displayed.</p>

<h3>AI chat ("Talk to AI [Name]")</h3>
<p>When you message an AI candidate or seat guide, your question, the last few messages of that conversation, the candidate's public-record facts, and the matched street address of your current lookup are sent to <strong>Cloudflare Workers AI</strong> (running open Meta Llama models) to generate a reply. We do not store chat transcripts on our servers; the conversation lives in your device's memory and disappears when you close or reload the app. If you tap <strong>Report</strong> on a reply, that reply and the question that prompted it are saved so a person can review it.</p>

<h3>Things you choose to publish</h3>
<p>If you publish a shareable ballot, the name or handle you type, your city, your picks, and your notes become visible to anyone with the link. Custom contract proposals, candidate work logs, candidate commitments, and accountability receipts you submit are public civic content. A campaign email submitted with a candidate commitment is stored only as a one-way hash plus its domain name.</p>

<h3>Technical data</h3>
<p>Our hosting provider, Cloudflare, processes your IP address and standard request metadata to deliver and protect the service, and keeps operational logs. The app loads font files from Google Fonts and, on map screens, map tiles from OpenStreetMap; those providers receive your IP address as part of any normal web request. Candidate portraits are fetched through our own proxy, so your device does not contact the source websites directly.</p>

<h2>3. What we do not do</h2>
<ul>
  <li>No advertising and no advertising identifiers (IDFA / AAID).</li>
  <li>No third-party analytics, tracking pixels, or data brokers.</li>
  <li>No sale, rental, or sharing of personal data for marketing.</li>
  <li>No inference or storage of your party affiliation or voting record. The app has no access to voter files or how you vote.</li>
</ul>

<h2>4. Service providers</h2>
<ul>
  <li><strong>Cloudflare</strong> — hosting, database, edge cache, and Workers AI inference.</li>
  <li><strong>U.S. Census Bureau Geocoder</strong> — address-to-district matching.</li>
  <li><strong>Resend</strong> (email) and <strong>Twilio</strong> (SMS) — one-time verification codes, only if you request one.</li>
  <li><strong>Google Fonts</strong> and <strong>OpenStreetMap</strong> — fonts and map tiles.</li>
</ul>

<h2>5. Deleting your data</h2>
<h3>In the app (instant)</h3>
<p>Open <strong>Settings &amp; Info</strong> (the gear icon) and tap <strong>Clear My Local &amp; Session Data</strong>. This permanently deletes the draft picks and brief completions stored on our server for your session, detaches your session from any content reports you filed, and wipes everything Senseocracy stored on your device, including the session ID itself.</p>
<h3>By email</h3>
<p>Email ${MAIL} from any address to request deletion of anything else, including a verified pledge (tell us the email or phone number you verified with, so we can match its hash), a published ballot link (include its code, for example <span class="meta">WA-ABC123</span>), or other content you submitted. We act on verified requests within 30 days. You do not need the app installed to make a request.</p>

<h2>6. Retention</h2>
<p>Session data is kept until you clear it. Verification requests, pledges, and published content are kept until you ask us to delete them or the related contract is retired. Cached lookups expire automatically as described above. Content reports are kept as long as needed to review them and improve safety.</p>

<h2>7. Children</h2>
<p>Senseocracy is intended for a general civic audience and is not directed to children under 13. We do not knowingly collect personal information from children under 13. If you believe a child has provided personal information, contact ${MAIL} and we will delete it.</p>

<h2>8. Your rights</h2>
<p>Depending on where you live, you may have rights to access, correct, or delete your personal information, and to not be discriminated against for exercising them. Email ${MAIL} and we will honor valid requests regardless of your state of residence.</p>

<h2>9. Changes</h2>
<p>If we change how we handle data, we will update this page and its effective date before the change takes effect.</p>

<h2>10. Contact</h2>
<p>${OPERATOR} · ${MAIL}</p>
`,
  });
}

export function renderTermsPage(): string {
  return layout({
    key: "terms",
    title: "Terms of Service",
    eyebrow: "The ground rules",
    description:
      "Senseocracy Terms of Service, including the AI public-record simulation disclaimer and non-partisan civic data attribution.",
    body: `
<p style="margin-top:16px">By using Senseocracy (the website and the iOS and Android apps), you agree to these terms. If you do not agree, please do not use the service. Senseocracy is operated by ${OPERATOR} ("we", "us").</p>

<h2>1. What Senseocracy is</h2>
<p>Senseocracy is a free, non-partisan civic information tool. Enter a U.S. street address to see the offices that govern it, review public records about the people who hold or seek those offices, draft a personal ballot, and optionally join neighbors in a public district contract. Senseocracy is <strong>not</strong> a government service, does not register you to vote, and does not cast, collect, or record votes. A "draft", "swipe", or "pledge" in the app is an expression of intent only and has no legal effect on any election.</p>

<h2>2. AI public-record simulation disclaimer</h2>
<p class="note">"AI [Name]" chats are automated simulations. They are not the real person, are not written, reviewed, approved, or endorsed by any candidate, official, campaign, or party, and must never be quoted as a statement by the real person.</p>
<ul>
  <li>Replies are generated by a large language model (Meta Llama models running on Cloudflare Workers AI) that is instructed to speak in the first person and to rely only on the public records Senseocracy has indexed for that candidate or seat.</li>
  <li>AI output can be wrong, incomplete, or out of date, and may misstate a position even when the underlying record is accurate. The records shown on the card and in the dossier, and their original sources, are authoritative; the chat is not.</li>
  <li>Local "AI Seat Guide" chats describe an office, not a person.</li>
  <li>Every AI reply has a <strong>Report</strong> control. Reported replies are reviewed by a person. You can also email ${MAIL}.</li>
  <li>Do not rely on AI replies for legal, financial, or voting-eligibility decisions. Confirm anything important with official sources.</li>
</ul>
<p>If you are a candidate or official and want a record corrected or your AI simulation reviewed or disabled, email ${MAIL}.</p>

<h2>3. Non-partisan civic data &amp; attribution</h2>
<p>Senseocracy applies the same data, layout, and rules to every candidate regardless of party. The app shows no ads, has no paid placement, and does not publish editorial ratings or synthetic scores. Figures come from public records, including:</p>
${DATA_SOURCES}
<ul>
  <li><strong>Federal Election Commission (FEC)</strong> — certified federal results, candidate receipts and disbursements, and independent-expenditure (outside PAC) filings.</li>
  <li><strong>U.S. Census Bureau</strong> — Geocoder address and district matching; Annual Survey of School System Finances (F-33).</li>
  <li><strong>119th U.S. Congress</strong> — official House and Senate roll-call votes and member participation; official member portraits via the public-domain <em>unitedstates</em> project.</li>
  <li><strong>OpenStates</strong> — state legislators and districts.</li>
  <li><strong>National Governors Association (NGA)</strong> — sitting governors.</li>
  <li><strong>NCES</strong> and <strong>U.S. Treasury Fiscal Data</strong> — school district and federal fiscal baselines; state election offices for canvass returns and voter links.</li>
</ul>
<p>These agencies and organizations do not sponsor or endorse Senseocracy. Public records can contain errors or lag behind events, and some local offices are not yet indexed; where we have no record, the app says so rather than estimating. Report a data error to ${MAIL} with a link to the correct source.</p>

<h2>4. Acceptable use</h2>
<p>You agree not to:</p>
<ul>
  <li>submit pledges, verifications, or content for an address where you do not live, or impersonate another person, candidate, or campaign;</li>
  <li>use bots, scripts, or bulk automation to inflate counts, or otherwise attempt to manipulate pledges, drafts, or rosters;</li>
  <li>post unlawful, harassing, hateful, defamatory, sexually explicit, or deliberately false content, or anyone's private information;</li>
  <li>present AI chat output as a real statement by a candidate or official;</li>
  <li>probe, overload, or interfere with the service or its data sources.</li>
</ul>

<h2>5. Content you submit</h2>
<p>You keep ownership of what you submit (shared ballots, notes, proposals, work logs, commitments, receipts). You grant us a non-exclusive, royalty-free license to host, display, and distribute it as part of the service. Shared ballots are visible to anyone with the link. We may remove content or reports of abuse at our discretion, and we review flagged content.</p>

<h2>6. Reporting content</h2>
<p>Use the in-app <strong>Report</strong> control on any AI reply, or email ${MAIL}, to flag content that is inaccurate, offensive, or otherwise objectionable. See the <a href="/support">Support</a> page.</p>

<h2>7. Privacy and data deletion</h2>
<p>Our <a href="/privacy">Privacy Policy</a> explains what we process. You can erase your session data in the app under Settings &amp; Info, or by email.</p>

<h2>8. No warranty</h2>
<p>The service is provided "as is" and "as available", without warranties of any kind, including accuracy, completeness, or fitness for a particular purpose. Senseocracy is an informational tool and is not legal, political, or professional advice.</p>

<h2>9. Limitation of liability</h2>
<p>To the fullest extent permitted by law, ${OPERATOR} is not liable for indirect, incidental, special, consequential, or punitive damages, or for any loss arising from reliance on information or AI output in the service. Some jurisdictions do not allow certain limitations, so parts of this section may not apply to you.</p>

<h2>10. App stores</h2>
<p>If you downloaded the app from the Apple App Store or Google Play, these terms are between you and us, not Apple or Google. Apple and Google are not responsible for the app or its content and have no obligation to provide support. Your use must also comply with the applicable store's terms.</p>

<h2>11. Changes and termination</h2>
<p>We may update the service or these terms; the effective date above shows the latest version, and continued use means you accept it. We may suspend access for anyone who violates these terms. You can stop using Senseocracy at any time and clear your data in the app.</p>

<h2>12. Contact</h2>
<p>${OPERATOR} · ${MAIL}</p>
`,
  });
}

export function renderSupportPage(): string {
  return layout({
    key: "support",
    title: "Support & FAQ",
    eyebrow: "Help & contact",
    description:
      "Get help with Senseocracy: contact support, report a bug or AI content, and delete your data.",
    body: `
<p style="margin-top:16px">Email us and a person will reply.</p>
<p><a class="cta" href="mailto:${SUPPORT_EMAIL}?subject=Senseocracy%20Support">Email ${SUPPORT_EMAIL}</a></p>

<h2>Report a bug</h2>
<p>Email ${MAIL} with:</p>
<ul>
  <li>what you were doing and what happened instead;</li>
  <li>your device and OS version (for example iPhone 16, iOS 26) or browser;</li>
  <li>a screenshot if you can. You do not need to send your full street address; city and state is enough.</li>
</ul>

<h2>Report AI or user content</h2>
<ul>
  <li><strong>In the app:</strong> tap the small <strong>Report</strong> flag under any AI reply. It is sent to our review queue immediately and you will see "Flagged for review".</li>
  <li><strong>By email:</strong> send the candidate or seat name and what the reply said to ${MAIL}. For a shared ballot, include its link or code.</li>
</ul>
<p>We review reports and correct, restrict, or remove content that is inaccurate, offensive, or violates our <a href="/terms">Terms</a>. Candidates and officials can also ask us to correct a record or review their AI simulation.</p>

<h2>Delete your data</h2>
<ol>
  <li><strong>In the app:</strong> open <strong>Settings &amp; Info</strong> (gear icon) and tap <strong>Clear My Local &amp; Session Data</strong>. This immediately deletes your draft picks and brief completions from our server and wipes everything stored on your device.</li>
  <li><strong>By email:</strong> write to ${MAIL} with the subject "Delete my data". Use this for a verified pledge (include the email or phone number you verified with), a published ballot link (include its code), or anything else. No app or account is needed. We complete verified requests within 30 days.</li>
</ol>
<p>Details are in the <a href="/privacy">Privacy Policy</a>.</p>

<h2>FAQ</h2>
<h3>Do I need an account?</h3>
<p>No. There is no sign-up, password, or login. An email or phone code is only requested if you choose to add a verified pledge to a district contract.</p>

<h3>Is "AI [Name]" the real candidate?</h3>
<p>No. It is an automated simulation grounded in that person's public record. It is not written or endorsed by them and can be wrong. Treat the cited records as the source of truth.</p>

<h3>Is Senseocracy partisan?</h3>
<p>No. Every candidate gets the same data and layout, and the app shows no ads and has no paid placement.</p>

<h3>Where does the data come from?</h3>
${DATA_SOURCES}
<p>Full attribution is in the <a href="/terms">Terms</a>. Found an error? Send us the correct public source and we will fix it.</p>

<h3>Why is my local race missing candidates or a margin?</h3>
<p>Many local canvass records are not published in a consistent public format yet. When we do not have a real record, the app shows the seat without numbers instead of guessing.</p>

<h3>My address was not found.</h3>
<p>Lookups use the U.S. Census Bureau Geocoder, which needs a full street address with city and state or ZIP. New construction, P.O. boxes, and rural routes may not match; try a nearby street address.</p>

<h3>Does drafting or pledging register my vote?</h3>
<p>No. Senseocracy never casts or records votes. Use the official registration and polling-place links shown for your state.</p>
`,
  });
}
