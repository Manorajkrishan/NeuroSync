# NeuroSync: personal assistant and wellbeing companion

## Product boundary
A JARVIS-inspired assistant that helps people get things done and provides supportive, voluntary wellbeing tools. It is software, not a human friend, clinician, emergency service, or substitute for trusted people. Avoid promises of therapeutic outcomes. Do not infer diagnosis from emotion scores.

## Implemented in this release branch
- Signed-in account-backed task list (add, complete, remove; nominal cap 200), authenticated ownership, retry-safe create ID, export/deletion/retention. /task and /tasks use account storage when signed in; anonymous demo remains page-local.
- Page-local countdown timer (1–180 minutes, cancel; no closed-page alerts).
- Optional sensory grounding, /calm, user-controlled start/stop.
- User-initiated speech playback using a device-reported local English voice only.
- Limited Tamil/Tanglish crisis phrase coverage and direct contrast hardening.
- Block companion IoT execution during crisis; stop legacy raw-text learning on companion route; revoke prior feedback learning eligibility when sharing is off.
- No new paid dependencies. Adds the AssistantTasks Postgres migration.

## Release acceptance criteria (not claims of completion)
1. CI passes .NET and browser command tests; browser mobile/desktop, authenticated session, account isolation, logout/reset, timer accuracy and accessibility are tested.
2. Secure, useful general conversation: enable a configured language model only after explicit provider/privacy approval, cost and latency limits, red-team testing, and user consent for external inference. Template fallback must state its capabilities honestly.
3. Tool registry: narrowly scoped task, calendar, email, search, notes, and device integrations; server-side credentials; minimum permission scopes; preview and explicit approval for consequential actions; audit and idempotency; never let model text execute arbitrary commands.
4. Durable reminders: task storage is implemented; reminders still require due-date scheduling, opt-in notification delivery, deletion/export/retention, timezone and DST handling; do not promise notifications until delivery is verified.
5. Voice input and multilingual conversation: opt-in microphone, clear third-party processing disclosure, stop control; independent native-speaker Tamil/Tanglish review and adversarial crisis evaluation.
6. Wellbeing support: user-selectable listen, grounding, focus, and practical planning; support human connection; avoid dependency, surveillance, medical claims and coercive engagement. Evaluate with consented beta users and qualified safety review.
7. Feedback: aggregate consented metadata with revocation; validate improvements using independent held-out cases and human ratings; no automatic retraining or raw chat collection without separate explicit consent.
8. Release: test production migration and authentication, security review, documented privacy and incident procedures, monitor real reliability, and retain rollback. No production launch until material blockers are resolved.

Do not describe this release as a complete autonomous assistant. External integrations, scheduled reminders, general LLM reasoning, clinical validation and independent multilingual coverage remain incomplete.
