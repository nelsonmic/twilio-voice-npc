
# PRODUCT REQUIREMENTS DOCUMENT
# MYSTERY INC.
### Twilio Voice AI Hackathon — Track 2: Voice-First NPC

**Document type:** Product & Technical Requirements  
**Status:** Ready for implementation  
**Version:** 1.4  
**Target platform:** Web + Phone (PSTN)  
**Primary telephony provider:** Twilio  
**Primary market:** Global  
**Central game phone number:** United States Twilio number

### Changes in v1.4

- Landing-page motion exception (2026-12-13): the full stop in “Mystery Inc.” plays a one-off GSAP title sequence (section 21.13). Rule 9 in 21.3 and the motion tokens in 21.4 point to it; nowhere else is affected.
- The optional Three.js study scene is built now with the landing page instead of waiting for Phase 5 (sections 21.10, 30.3).

### Changes in v1.3

- **Database is MongoDB** (Mongoose 8), not PostgreSQL, matching the team's other backends. The two hard rules are partial unique indexes: one open investigation per player and one live call per player (sections 4.4, 6.4, 14, 17).
- Per-investigation lists (available characters, discovered evidence, discovered timeline) are embedded in the investigation document (section 17).
- Section 30 updated: the Phase 0 spike was not carried over; the repository was set up fresh on 2026-12-12 and is described there.

### Changes in v1.2

- Added the full design system (section 21): a light, cool case-file look, design tokens with calculated contrast, fonts, the redaction-bar component, screen layouts, the evidence board, a Three.js policy and a finish checklist.
- Added the repository layout and the state of the existing spike (section 30).

### Changes in v1.1

1. Renamed the product to **Mystery Inc.**.
2. **Phone-first play.** Anyone can call the number and start playing straight away. Callers the system doesn't recognise get a guest investigation, which they can link to the website later by verifying their number. Registration is no longer required before the first call (sections 1.3, 5, 6.1, 15.2).
3. **Fast hook.** The host greets the caller in one line and connects them to a suspect within about 10 seconds (sections 9 and 25).
4. **Smaller MVP.** OTP login, the leaderboard, call history and detailed scoring move to a later phase. The MVP is the phone game, the briefing, the evidence board and the accusation (sections 3.3, 22, 24).
5. **Voice switching is specified.** Each character's voice is changed mid-call with a Conversation Relay `config` message, with an `end` + handoff reconnect as the fallback (section 4.3).

---

# 1. PRODUCT OVERVIEW

## 1.1 Product name

**Mystery Inc.**

## 1.2 Product concept

Mystery Inc. is a voice-first detective game in which players investigate fictional crimes by calling a central phone number and interrogating AI-powered characters.

Players interact with suspects, witnesses, and other characters through natural phone conversations. Each character has a distinct personality, knowledge, motives, secrets, memories, and potentially conflicting accounts of events.

The experience combines real-time voice AI with a persistent web-based investigation interface. Players use the website to review their case briefing, inspect evidence, connect clues, track contradictions, and eventually submit their accusation.

The central gameplay mechanic is interrogation.

Players should feel like detectives conducting real investigations, not users interacting with a conventional AI chatbot.

## 1.3 Core experience

1. A player calls the central US Twilio phone number. They do not need to register first.
2. The system recognises the caller's number, or creates a guest player and investigation for an unrecognised caller.
3. An AI host answers, sets the scene in one or two sentences and connects the player to a suspect.
4. At any point, the player can open the website, verify their number and see the briefing, suspects and evidence for the same investigation.
5. Players who prefer to read first can start on the website and call afterwards.
6. The host remains available throughout the call to route the player between characters.
7. The player can ask to speak to any available character.
8. The system switches characters without requiring the player to hang up.
9. Characters respond naturally, based on their personalities and knowledge.
10. The player gathers information, identifies contradictions, and reviews evidence.
11. The player submits a final accusation through the website.
12. The system evaluates the investigation and reveals the actual solution.

**The phone is the primary gameplay interface. The website is the persistent investigation workspace.**

---

# 2. HACKATHON REQUIREMENTS

This product is being built specifically for the Twilio Voice AI Hackathon, Track 2: Voice-First NPC.

The implementation must prioritize the official hackathon requirements rather than treating Twilio integration as an optional feature.

## 2.1 Track 2 requirements

The project must:

- Bring a fictional character or entity to life through a real-time phone conversation.
- Allow users to speak naturally to the character.
- Allow the character to respond dynamically to spoken input.
- Demonstrate believable character behavior and personality.
- Use Twilio voice technology as a core part of the experience.
- Provide a working phone number judges can call.
- Provide a public source-code repository.
- Include an open-source license.
- Include a public YouTube demonstration shorter than three minutes.
- Make the live phone interaction visible within the first 10–15 seconds of the demo.
- Keep the application accessible to judges during the judging period.

## 2.2 Twilio technology

The preferred implementation is:

**Twilio Programmable Voice + Conversation Relay.**

Conversation Relay should handle the real-time voice interaction between the caller and our backend.

The backend will handle:

- Conversation orchestration.
- Character selection.
- Character personality and instructions.
- Context retrieval.
- Game state.
- Memory.
- Investigation logic.
- Evidence management.
- Character switching.

Evaluate Agent Connect as an alternative or complementary integration only if it provides a clear technical advantage.

Do not implement multiple voice architectures unnecessarily.

## 2.3 Hackathon submission checklist

- [ ] Working Twilio phone number.
- [ ] Real-time interactive voice experience.
- [ ] At least three distinct characters.
- [ ] Character switching during an ongoing call.
- [ ] Public source repository.
- [ ] Open-source license.
- [ ] Public YouTube demo under three minutes.
- [ ] Live call demonstrated within the first 10–15 seconds.
- [ ] Written project description.
- [ ] Working public web application.
- [ ] Judge access tested.
- [ ] Telephony and AI costs accounted for.
- [ ] Application remains available during judging.

Official resources:

- Hackathon rules: https://twilio.devpost.com/rules
- Hackathon submission: https://twilio.devpost.com/
- Conversation Relay onboarding: https://www.twilio.com/docs/voice/conversationrelay/onboarding
- Conversation Relay overview: https://www.twilio.com/docs/voice/twiml/connect/conversationrelay
- Conversation Relay WebSocket messages: https://www.twilio.com/docs/voice/conversationrelay/websocket-messages
- Conversation Relay best practices: https://www.twilio.com/docs/voice/conversationrelay/best-practices
- Agent Connect: https://www.twilio.com/docs/conversations/agent-connect/overview
- Twilio Call Resource: https://www.twilio.com/docs/voice/api/call-resource
- Twilio webhook security: https://www.twilio.com/docs/usage/webhooks/webhooks-security

**Important:** Verify current hackathon rules, account eligibility, Conversation Relay availability, pricing, and submission dates before final submission. Do not assume trial accounts support all required features.

---

# 3. PRODUCT GOALS

## 3.1 Primary goals

1. Deliver a genuinely interactive voice-first detective experience.
2. Make conversations with AI characters feel believable and unpredictable.
3. Allow multiple characters to exist within one investigation.
4. Allow players to switch between characters during one phone call.
5. Maintain persistent player and investigation state.
6. Make the mystery solvable through conversations and evidence.
7. Provide a clear and engaging web-based investigation interface.
8. Demonstrate Twilio technology as an essential part of the product.

## 3.2 Secondary goals

- Introduce a scoring system.
- Introduce leaderboards.
- Support multiple investigation stories.
- Support multiple players investigating the same story independently.
- Support replayable investigations with controlled variations.

## 3.3 Non-goals for the initial release

Do not build these features during the initial MVP:

- Multiplayer investigations.
- Players collaborating on the same case.
- Real-time multiplayer voice rooms.
- User-generated mysteries.
- Unrestricted AI-generated stories.
- Multiple active investigations per player.
- Separate Twilio numbers for individual characters.

Deferred until the core game works (build only if time allows):

- SMS OTP login. In the MVP, the website opens an investigation through a private link texted to the caller after their first call, plus a short case code the host can read out. OTP replaces this later.
- Leaderboard.
- Detailed call history screens.
- Point-based scoring. The MVP reveals whether the accusation was right and what the player missed.
- Native mobile applications.
- Complex social networking features.
- Payments or subscriptions.
- Open-ended character creation.

The initial release should focus on making one investigation exceptionally good.

---

# 4. PRODUCT ARCHITECTURE AND CORE DECISIONS

These decisions are authoritative. Do not redesign them without identifying a concrete technical problem.

## 4.1 One central phone number

The entire game uses one central US Twilio phone number.

There must not be a separate phone number for every suspect.

For example:

A player calls:

`+1 XXX XXX XXXX`

The host answers and allows the player to interact with the investigation.

The player can then say:

- "I want to speak to Sarah."
- "Connect me to the butler."
- "Let me question the detective."
- "I want to go back to the host."

The backend switches the active character while the original phone call remains connected.

**Character switching must not require hanging up or dialing another number.**

## 4.2 Characters are logical agents, not phone numbers

Each character is an independent logical AI configuration.

A character should have:

- Unique character ID.
- Name.
- Role in the story.
- Personality.
- Voice configuration.
- Background.
- Knowledge boundaries.
- Secrets.
- Motives.
- Relationships.
- Alibi.
- Statements.
- Allowed lies.
- Forbidden disclosures.
- Conversation instructions.
- Memory/context.
- Availability state.

The backend uses these configurations to determine how each character behaves.

The player experiences different characters, but Twilio continues to handle one connected call.

## 4.3 Character switching architecture

The system must implement a central conversation orchestrator.

Conceptually:

`Player -> Twilio -> Conversation Relay -> Backend Orchestrator -> Active Character`

When a player requests another character:

1. Receive the player's speech.
2. Determine whether the player is requesting a character change.
3. Validate that the requested character exists in the player's active investigation.
4. Load the character's configuration.
5. Load relevant conversation memory.
6. Change the active character.
7. Respond with a natural transition.
8. Continue the same phone call.

Example:

Player: "I want to speak to the gardener."

Host: "Certainly. I'll connect you with James."

The system changes the active character to James.

James: "What do you want? I've already told the police everything I know."

The phone call remains connected throughout.

Do not implement this as a new outbound or inbound call.

### Voice switching mechanism

Each character must sound different. Conversation Relay supports this inside one session:

- **Primary:** when the active character changes, the backend sends a Conversation Relay `config` message that updates the TTS `voice` (and `ttsProvider` if needed) for the session language, then streams the new character's reply as `text` tokens. Omitted settings keep their current values.
- **Fallback:** if the in-session voice change proves unreliable, the backend sends an `end` message with `handoffData` naming the next character. The `<Connect action>` handler receives `HandoffData` and returns new TwiML with another `<Connect><ConversationRelay>` configured with that character's voice. The phone call stays connected.

The Phase 0 spike must test both and record which one is used.

## 4.4 One active investigation per player

Each player can have only one active investigation at a time.

This is a strict product rule.

Expected behavior:

| Player state | Expected behavior |
|---|---|
| New player | Create player and first investigation |
| Existing player, no active investigation | Offer or create a new investigation |
| Existing player with active investigation | Resume the existing investigation |
| Existing player with completed investigation | Allow a new investigation |
| Player calls while already in an active call | Prevent conflicting sessions |

Completed investigations must remain accessible in the player's history.

The application must never silently create a second active investigation for a player.

Enforce this rule in the backend and database, not just the frontend.

MongoDB constraint (implemented):

Investigations carry an `isOpen` flag that is true while the status is `created`, `briefing` or `active`. A partial unique index on `playerId` where `isOpen: true` (`one_open_investigation_per_player`) makes a second open investigation impossible. Every write that changes the status sets `isOpen` in the same update.

## 4.5 Persistent investigation state

The investigation must survive:

- Phone disconnections.
- Browser refreshes.
- Browser closures.
- Server restarts.
- Temporary network failures.
- Players returning after several hours or days.

Persist all important investigation events.

When a player calls again, the system should retrieve the existing investigation and continue from its current state.

The player should not need to start over.

---

# 5. USER IDENTITY AND ONBOARDING

## 5.1 Phone number as player identity

Players should not need traditional username/password registration.

Their phone number is the primary account identifier.

Normalize phone numbers into E.164 format.

Example:

`+234XXXXXXXXXX`

Store phone numbers in a normalized format.

Do not create multiple player accounts for different formatting variations of the same number.

## 5.2 Account creation

When a new player opens the website:

1. Enter phone number.
2. Receive SMS OTP.
3. Verify OTP.
4. Create player record.
5. Create or assign the initial investigation.
6. Display the case briefing.

For returning players:

1. Enter phone number.
2. Verify OTP.
3. Retrieve their player profile.
4. Retrieve their active investigation, if one exists.
5. Display their current investigation state.

## 5.3 Phone call identification

When someone calls the central Twilio number:

- Retrieve the incoming caller number.
- Normalize it into E.164.
- Find the corresponding player.
- Retrieve their active investigation.
- Connect them to the appropriate host or character.

Caller ID is useful for identifying the player, but it must not be treated as strong authentication.

Caller ID can be withheld, unavailable, or spoofed.

If the incoming number cannot be resolved to an existing player:

- Create a **guest player** keyed to the normalised caller number and start a guest investigation, so the caller can play immediately. Judges will usually call before opening the website, so this path must never block play.
- When the player later verifies the same number on the website with OTP, attach the guest investigation to their verified account.
- Because caller ID can be spoofed, the phone session never exposes account details, history from other numbers or private information. It only continues the investigation tied to that number.
- If the caller ID is withheld or unavailable, start an anonymous investigation and read out a short session code the player can enter on the website to link it.

## 5.4 Dashboard authentication

Use SMS OTP for passwordless web authentication.

The dashboard must not rely on caller ID alone.

Protect sensitive actions such as:

- Accessing investigation history.
- Viewing private player information.
- Submitting a final accusation.
- Modifying account settings.

## 5.5 International phone support

The central game number will be a US Twilio number.

Players may call from Nigeria and other countries, subject to international carrier reachability and calling costs.

The implementation must:

- Verify inbound calls from Nigerian mobile networks.
- Test international calling from likely judge locations.
- Verify that caller ID is delivered correctly.
- Verify OTP delivery to supported countries.
- Clearly inform players that international carrier charges may apply.
- Handle unavailable or withheld caller IDs.
- Confirm that the selected US number supports inbound voice.

Do not assume that purchasing a US number automatically guarantees worldwide reachability.

Test this early.

---

# 6. USER JOURNEYS

## 6.1 New player journey

### Phone-first (default, and how judges will usually arrive)

1. Player calls the central number.
2. Backend finds no player for the number and creates a guest player and investigation.
3. Host answers: one sentence of scene-setting, then offers to connect the player to a suspect.
4. Player interrogates suspects in the same call.
5. Host mentions once that the case file and evidence board are on the website.
6. Player later verifies their number on the website and sees the same investigation.

### Web-first

1. Player visits the website.
2. Player enters their phone number.
3. Player verifies their phone number using OTP.
4. Backend creates the player.
5. Backend assigns the initial investigation.
6. Player lands on the investigation dashboard.
7. Player reads the briefing.
8. Player sees the central US phone number.
9. Player calls the number.
10. The host answers.
11. The player begins investigating.

## 6.2 Returning player journey

1. Player opens the website.
2. Player verifies their phone number.
3. Backend retrieves their player account.
4. Backend checks for an active investigation.
5. Existing investigation is loaded.
6. Dashboard displays current progress.
7. Player calls the central number.
8. The host resumes the investigation.

The host may provide a short recap if appropriate.

Example:

"Welcome back, detective. Last time, you were questioning James about the missing key. Would you like to continue with him or speak to someone else?"

The recap must be based on persisted game events, not invented by the language model.

## 6.3 Disconnected call

If a call disconnects:

- Persist the current conversation.
- Preserve the active investigation.
- Preserve evidence and discovered clues.
- Preserve character memory.
- Release the active call lock.
- Allow the player to call again.

The next call should resume from the last known investigation state.

It does not need to resume mid-sentence.

## 6.4 Concurrent calls

If a player calls while another call is already actively handling their investigation:

- Detect the existing active session.
- Do not create a second conflicting conversation.
- Politely explain that another investigation session is active.
- End or reject the additional call gracefully.

Implement a backend lock or equivalent concurrency control.

---

# 7. THE INVESTIGATION EXPERIENCE

## 7.1 Initial story

The MVP should launch with one complete, polished murder investigation.

It should contain:

- One victim.
- One confirmed culprit.
- Three primary suspects.
- One host/narrator.
- A defined timeline.
- A coherent motive.
- A set of evidence items.
- A set of contradictions.
- Character-specific knowledge.
- A deterministic final solution.

Do not begin by building a generic mystery-generation engine.

Build one excellent mystery first.

## 7.2 Initial briefing

Before the player makes their first call, they must receive enough information to understand the case.

The briefing should include:

### Case overview

- Case title.
- Case number.
- Crime type.
- Crime location.
- Date of incident.
- General time window.
- Victim identity.
- Short description of what happened.

### Background

Explain the circumstances surrounding the crime.

The player should understand:

- Who the victim was.
- Why the victim was important.
- What happened before the crime.
- Who was present.
- Why the case is suspicious.

### Suspects

Introduce each suspect.

For each suspect, display:

- Name.
- Photograph or portrait.
- Relationship with the victim.
- Occupation or role.
- Initial police statement.
- Claimed whereabouts.
- Potential motive, if known.

Do not reveal the actual culprit in the briefing.

### Initial evidence

Display evidence already available to investigators.

Examples:

- A damaged watch.
- A missing key.
- A suspicious phone call.
- A security camera observation.
- A handwritten note.
- A conflicting alibi.

### Investigation objective

Explain what the player must establish.

The player should eventually determine:

1. Who committed the crime?
2. Why did they do it?
3. How did they do it?
4. When did it happen?
5. Which evidence supports the conclusion?

The briefing should be detailed enough to establish the world but not reveal the solution.

---

# 8. CHARACTERS AND VOICE AI

## 8.1 Character design

Characters are the most important part of the product.

Each character must feel like an individual with their own motivations and perspective.

Characters must not behave like generic AI assistants.

They should not automatically agree with the player, disclose everything, or respond with excessive explanations.

Some characters may be:

- Defensive.
- Nervous.
- Manipulative.
- Cooperative.
- Aggressive.
- Evasive.
- Emotionally unstable.
- Overconfident.
- Dishonest.

These traits must be intentional and authored.

## 8.2 Character configuration

Each character should have a structured configuration.

Suggested schema:

```json
{
  "id": "character_001",
  "name": "James",
  "role": "Gardener",
  "description": "The estate's long-serving gardener.",
  "personality": {
    "traits": ["defensive", "reserved", "observant"],
    "tone": "short and cautious",
    "speech_style": "informal",
    "emotional_state": "anxious"
  },
  "relationships": {
    "victim": "Long-term employee",
    "suspects": {
      "sarah": "Dislikes her"
    }
  },
  "knowledge": {
    "knows": [],
    "does_not_know": [],
    "observed_events": []
  },
  "secrets": [],
  "motives": [],
  "alibi": {},
  "allowed_lies": [],
  "forbidden_disclosures": [],
  "voice": {
    "provider": "configured_voice_provider",
    "voice_id": "configured_voice_id"
  }
}
```

This is an illustrative structure. Adapt it to the final database and orchestration design.

## 8.3 Knowledge boundaries

This is critical.

Characters must not know everything that happened in the story.

Each character should only have access to information they could reasonably know.

For example:

- The gardener knows what happened outside the house.
- The victim's assistant knows about the victim's business dealings.
- The spouse knows about their personal relationship.
- The host knows the investigation structure but should not reveal the solution.

Do not pass the entire canonical mystery to every character's LLM context.

Instead, provide each character with:

- Their personal background.
- Their knowledge.
- Their observations.
- Their relationships.
- Their secrets.
- Relevant discovered evidence.
- Relevant conversation history.

## 8.4 Truth versus dialogue

The application must distinguish between canonical story truth and generated dialogue.

The LLM can generate natural conversations.

The LLM must not be allowed to change:

- The culprit.
- The motive.
- The actual sequence of events.
- The canonical timeline.
- The evidence.
- The identity of the victim.
- The final solution.

These facts must be stored and controlled by the backend.

Characters may lie, but their lies must be defined in advance and must remain consistent with the story.

The model must never invent a new piece of evidence and treat it as canonical.

## 8.5 Character memory

Characters should remember relevant previous interactions.

Example:

A player asks James:

"Did you see Sarah near the study?"

James responds:

"No, I was outside."

Later, the player returns and says:

"But Sarah said she spoke to you near the study."

James should react to the contradiction based on his personality and established knowledge.

The backend should retain:

- Previous questions.
- Previous answers.
- Important admissions.
- Discovered contradictions.
- Evidence presented to the character.
- Emotional or conversational changes.
- Promises or commitments made.

Use structured memory and conversation summaries.

Do not rely exclusively on an indefinitely growing conversation transcript.

## 8.6 Characters should react to evidence

A player should be able to present evidence during a conversation.

Example:

Player:

"I found your fingerprints on the study window."

The character should react according to:

- Whether the evidence is genuine.
- Whether the character knows about it.
- Whether they have a reason to lie.
- Whether the evidence threatens their alibi.
- Their established personality.

The backend should determine the factual meaning of evidence.

The LLM should determine the natural conversational reaction within the character's allowed behavior.

## 8.7 Natural conversation

The voice experience should support:

- Natural language questions.
- Follow-up questions.
- Interruptions where supported.
- Short and long responses.
- Topic changes.
- Character switching.
- Clarification requests.
- Repeated questions.
- Silence and timeouts.
- Unexpected but relevant questions.

Characters should not force users through predefined dialogue menus.

The player must be free to ask questions naturally.

---

# 9. HOST / GAME MASTER

The host is the central entry point for every phone call.

The host is not simply another suspect.

It acts as the game's narrator and conversation router.

## 9.1 Host responsibilities

The host should:

- Welcome the player.
- Identify the active investigation.
- Explain how the game works.
- Provide a recap when appropriate.
- Introduce available characters.
- Understand character-switching requests.
- Connect players to the requested character.
- Return players to the host when requested.
- Help players understand the investigation process.
- Handle invalid character requests.
- Avoid revealing the culprit.

## 9.1a Opening pace

The host's opening must be short. On a first call it gives one or two sentences of scene-setting, names the suspects, and connects the player to one within about 10 seconds unless the player asks for someone else. Detailed rules and the case background live on the website, not in the opening.

## 9.2 Host character switching

The host should understand natural requests.

Examples:

- "I want to talk to Sarah."
- "Can I speak with the gardener?"
- "Connect me to the detective."
- "Let me question the butler."
- "I want to speak to someone else."

The backend should resolve these requests against the characters belonging to the player's active investigation.

Do not let the LLM invent character IDs or switch to characters that do not exist.

## 9.3 Invalid requests

If the player requests a nonexistent character:

Host:

"I'm afraid that person isn't available in this investigation. You can speak with Sarah, James, or Robert."

The list must come from the active investigation's character records.

---

# 10. WEB APPLICATION

The web application is the persistent investigation workspace.

It must be usable on desktop and mobile browsers.

The phone call remains the primary way players interact with characters.

## 10.1 Main screens

### A. Landing page

Purpose: Introduce the experience.

Include:

- Product name.
- Short description.
- How it works.
- Start investigation button.
- Phone-first experience explanation.

### B. Access (MVP: private link or case code; OTP later)

Include:

- Phone number input.
- Country code selection.
- OTP verification.
- Error states.
- Resend OTP.
- Loading states.

### C. Investigation dashboard

This is the main player workspace.

Include:

- Case title.
- Case status.
- Victim information.
- Investigation progress.
- Central phone number.
- Call instructions.
- Suspect list.
- Evidence board.
- Timeline.
- Investigation history.
- Final accusation action.

### D. Case briefing

Display the initial case information.

Include:

- Case overview.
- Crime details.
- Victim profile.
- Suspect profiles.
- Initial evidence.
- Initial timeline.
- Investigation objective.

### E. Suspect directory

Display all available characters.

Each suspect card should include:

- Character portrait.
- Name.
- Role.
- Relationship to victim.
- Known statements.
- Investigation status.

Do not reveal secrets or hidden information that the player has not discovered.

### F. Evidence board

Display discovered evidence and investigation leads.

Evidence should be visually distinguishable by status.

Suggested categories:

- Confirmed evidence.
- Character statements.
- Unverified claims.
- Contradictions.
- Leads.
- Player assumptions.

The evidence board must not display hidden canonical information.

### G. Timeline

Display known events in chronological order.

Events should have a confidence or verification status.

For example:

- Confirmed.
- Reported.
- Disputed.
- Unknown.

Do not present a character's claim as confirmed fact unless the game has verified it.

### H. Call history

Display:

- Previous calls.
- Character spoken to.
- Call date.
- Call duration.
- Conversation summary.
- Important discoveries.

Avoid exposing unnecessary personal information.

### I. Final accusation

Allow the player to submit:

- Suspected culprit.
- Motive.
- Reconstruction of events.
- Supporting evidence.
- Explanation of contradictions.

### J. Results

Display:

- Correct culprit.
- Actual motive.
- Actual sequence of events.
- Important evidence.
- Missed clues.
- Player score.
- Investigation outcome.

### K. Leaderboard

Display:

- Player display name or pseudonym.
- Score.
- Completion time.
- Case.
- Rank.

Never display phone numbers publicly.

---

# 11. EVIDENCE SYSTEM

## 11.1 Evidence model

Evidence is a core gameplay mechanic.

Evidence should be authored as part of the story, not invented freely by the LLM.

Each evidence item should contain:

- Evidence ID.
- Investigation ID.
- Title.
- Description.
- Evidence type.
- Source.
- Discovery condition.
- Canonical meaning.
- Characters who know about it.
- Characters who can react to it.
- Related timeline events.
- Related contradictions.
- Visibility rules.

## 11.2 Evidence discovery

Evidence can be discovered through:

1. Initial case briefing.
2. Character conversations.
3. Specific questions.
4. Presenting existing evidence.
5. Identifying contradictions.
6. Story-defined investigation events.

The system should determine whether a discovery condition has been met.

Do not allow an LLM response alone to create canonical evidence.

## 11.3 Evidence visibility

Not all evidence should be visible immediately.

The application should distinguish:

- Publicly available evidence.
- Evidence discovered by the player.
- Evidence mentioned by a character.
- Evidence that has been confirmed.
- Evidence that remains unverified.

## 11.4 Contradictions

Contradictions are particularly important.

Example:

Sarah says she left the house before 9 PM.

James says he saw Sarah near the study after 9 PM.

The system should be able to identify that these statements conflict.

However, a contradiction is not automatically proof that either character is guilty.

The backend should evaluate contradictions against the canonical timeline.

The UI should display:

- Conflicting statements.
- Characters involved.
- Relevant timeline period.
- Verification status.

---

# 12. GAME STATE AND SCORING

## 12.1 Investigation lifecycle

Suggested states:

- `created`
- `briefing`
- `active`
- `submitted`
- `completed`
- `abandoned`

A player should have only one investigation with status `active` at any time.

## 12.2 Investigation progress

Track:

- Characters contacted.
- Characters interrogated.
- Questions asked.
- Important statements.
- Evidence discovered.
- Evidence confirmed.
- Contradictions identified.
- Leads explored.
- Final accusation submitted.

## 12.3 Final accusation

The player must submit a final answer through the web application.

Required fields:

- Suspected culprit.
- Motive.
- Explanation of events.
- Supporting evidence.

The player should not be allowed to change their accusation after final submission unless the product explicitly supports a retry.

## 12.4 Scoring

The score should be calculated deterministically by the backend.

Do not let an LLM independently decide the player's score.

Suggested scoring:

| Category | Points |
|---|---:|
| Correct culprit | 40 |
| Correct motive | 20 |
| Correct timeline/reconstruction | 20 |
| Relevant supporting evidence | 15 |
| Correctly identifying key contradictions | 5 |
| **Total** | **100** |

Adjust scoring as the story is finalized.

The evaluation system should compare the player's submission against structured canonical truth.

An LLM may assist with extracting meaning from free-text explanations, but final scoring should use predefined criteria and validated evidence relationships.

## 12.5 Results

After submission:

- Calculate the score.
- Mark the investigation as completed.
- Reveal the actual solution.
- Show the player's mistakes.
- Show missed evidence.
- Save the result.
- Update the leaderboard.

---

# 13. STORY AUTHORING AND MANAGEMENT

## 13.1 Initial content strategy

Build one polished investigation first.

Do not prioritize a story-generation engine.

The first story must be internally consistent and fully testable.

## 13.2 Story template

A story should contain:

- Story ID.
- Title.
- Description.
- Victim.
- Culprit.
- Motive.
- Method.
- Canonical timeline.
- Characters.
- Evidence.
- Character knowledge.
- Character secrets.
- Allowed lies.
- Discovery conditions.
- Contradictions.
- Scoring criteria.
- Solution explanation.

## 13.3 Canonical truth

The canonical truth is the authoritative source of what happened.

It must be stored separately from character dialogue.

Example:

```json
{
  "culprit_id": "character_002",
  "motive": "Financial revenge",
  "method": "Poisoning",
  "events": [
    {
      "time": "20:00",
      "event": "Victim enters the study"
    },
    {
      "time": "20:30",
      "event": "Culprit enters the study"
    }
  ]
}
```

This is an example of the structure, not the final story.

The LLM must not modify these facts.

## 13.4 Story variations

Future versions may support controlled story variations.

For example:

- Different culprit.
- Different motive.
- Different evidence placement.
- Different character relationships.

However, each variation must be a complete, internally consistent story configuration.

Do not generate random story changes during an active investigation.

Once a player starts an investigation, the story version assigned to them must remain fixed.

---

# 14. TECHNICAL ARCHITECTURE

## 14.1 Recommended architecture

Start with a modular monolith.

Do not introduce microservices before they are necessary.

Suggested architecture:

```text
                         PLAYER
                            |
              +-------------+-------------+
              |                           |
           WEBSITE                    PHONE CALL
              |                           |
        Web Application                Twilio
              |                           |
         Backend API              Conversation Relay
              |                           |
              +-------------+-------------+
                            |
                    GAME ORCHESTRATOR
                            |
          +-----------------+-----------------+
          |                 |                 |
      Player Service   Game Service     Voice Service
          |                 |                 |
          +-----------------+-----------------+
                            |
                   CHARACTER ENGINE
                            |
          +-----------------+-----------------+
          |                 |                 |
       Host Agent       Character Agent   Memory Service
          |                 |                 |
          +-----------------+-----------------+
                            |
                      LLM PROVIDER
                            |
                        MongoDB
```

The diagram is conceptual. The implementation may use different internal module boundaries as long as the responsibilities remain clear.

## 14.2 Suggested stack

Use technologies that support fast implementation and reliable real-time communication.

### Frontend

- Next.js (App Router), React, TypeScript.
- Tailwind CSS v4, with the design tokens from section 21 mapped through `@theme`.
- Radix UI primitives for accessible dialogs, tabs and popovers, styled with the tokens.
- Fonts through `next/font/google`: Anybody, Public Sans, IBM Plex Mono.
- Three.js only for the optional landing-page scene (section 21.10).
- GSAP with its MorphSVG plugin only for the landing-page title sequence (section 21.13). GSAP is free to use under its own standard licence, not MIT; it is installed from npm, never copied into the repo.

### Backend

- Node.js.
- TypeScript.
- Fastify, Express, or NestJS.
- WebSocket support.

Choose one backend framework and keep the architecture simple.

### Database

- MongoDB 7, through Mongoose 8. Local development uses a Docker container; see section 30.
- Indexes are created at server startup, so the rule-enforcing unique indexes exist before the first call.
- A single-node MongoDB has no multi-document transactions. Correctness comes from atomic single-document updates plus the unique indexes, not from transactions.

### Cache / coordination

- Redis if required for:
  - Active call locks.
  - Temporary session state.
  - Distributed coordination.
  - Short-lived cache.

Do not introduce Redis unless there is a concrete need. The active-call lock is a MongoDB partial unique index (section 17.13), so Redis is not needed for it.

### Voice

- Twilio Programmable Voice.
- Twilio Conversation Relay.

### AI

- LLM provider with reliable streaming support.
- A separate voice provider only if needed by the selected Conversation Relay architecture.
- Structured outputs for intent and game-state operations.

### Hosting

Choose infrastructure capable of maintaining reliable WebSocket connections.

The backend must support secure HTTPS and WSS endpoints.

## 14.3 Backend modules

Recommended modules:

```text
src/
  modules/
    auth/
    players/
    investigations/
    stories/
    characters/
    evidence/
    timeline/
    voice/
    conversations/
    orchestration/
    memory/
    scoring/
    leaderboard/
    notifications/
  infrastructure/
    database/
    redis/
    twilio/
    llm/
    logging/
  shared/
    types/
    validation/
    errors/
    utilities/
```

This is a suggested structure. Keep implementation practical.

---

# 15. TWILIO VOICE IMPLEMENTATION

## 15.1 Phone number configuration

Purchase one US Twilio number with inbound voice capability.

Configure its incoming voice webhook to point to the backend.

The number must be capable of receiving the calls required by the hackathon.

Do not purchase individual numbers for suspects.

## 15.2 Incoming call flow

```text
Incoming phone call
        |
        v
Twilio receives call
        |
        v
Backend incoming-call webhook
        |
        v
Verify Twilio request signature
        |
        v
Normalize caller phone number
        |
        v
Resolve player account (create guest player if unknown)
        |
        v
Find active investigation (create one if none)
        |
        v
Check active-call lock
        |
        v
Create call session
        |
        v
Connect to Conversation Relay
        |
        v
Initialize host character
        |
        v
Start conversation
```

## 15.3 Conversation Relay

Use Conversation Relay to manage real-time speech interaction.

The backend must handle the WebSocket messages defined by Twilio.

Implement the protocol according to the current official documentation.

Do not assume that Conversation Relay behaves like a generic WebSocket chat API.

Pay attention to:

- Connection lifecycle.
- Incoming speech messages.
- Outgoing text messages.
- Voice configuration.
- Interruptions.
- End-of-turn behavior.
- Session termination.
- Error messages.
- Reconnection behavior.

## 15.4 Voice orchestration

The voice service should:

1. Receive the incoming user utterance.
2. Load the current call session.
3. Determine the active character.
4. Detect whether the user is requesting a character switch.
5. Detect whether the user is presenting evidence.
6. Retrieve relevant game state.
7. Retrieve character memory.
8. Build the character-specific context.
9. Generate the response.
10. Validate any proposed game-state changes.
11. Send the response back through Conversation Relay.
12. Persist the conversation.

## 15.5 Character switching

Character switching must be handled by the orchestrator.

Suggested internal interface:

```ts
type SwitchCharacterInput = {
  playerId: string;
  investigationId: string;
  callSessionId: string;
  requestedCharacter: string;
};

type SwitchCharacterResult = {
  success: boolean;
  characterId?: string;
  characterName?: string;
  message: string;
};
```

The orchestrator must validate:

- The player exists.
- The investigation is active.
- The requested character belongs to that investigation.
- The character is available.
- The call session belongs to the player.

The LLM may identify the player's intent, but the backend must authorize the switch.

## 15.6 Call lifecycle

Track:

- Twilio Call SID.
- Player ID.
- Investigation ID.
- Active character.
- Session status.
- Start time.
- End time.
- Disconnect reason.

When the call ends:

- Save the final conversation state.
- Mark the session as ended.
- Release the active-call lock.
- Update investigation activity.
- Preserve all discoveries.

## 15.7 Voice quality

The phone experience must feel responsive.

Prioritize:

- Low latency.
- Natural conversational pacing.
- Short character responses.
- Minimal awkward silence.
- Reliable interruption handling.
- Consistent voice identity.
- Natural character transitions.

Do not make every character deliver long monologues.

Characters should answer like people having a conversation.

---

# 16. LLM AND AGENT DESIGN

## 16.1 Agent architecture

Use one orchestration layer and multiple character configurations.

Avoid building completely independent agents with uncontrolled access to the database.

Recommended:

```text
Voice Orchestrator
       |
       +---- Host Configuration
       |
       +---- Character A Configuration
       |
       +---- Character B Configuration
       |
       +---- Character C Configuration
       |
       +---- Investigation Context
       |
       +---- Memory Retrieval
       |
       +---- Game-State Tools
```

The active character determines which personality and knowledge configuration is used.

## 16.2 Structured intent detection

The backend should identify relevant player intents.

Suggested intents:

- `GENERAL_QUESTION`
- `SWITCH_CHARACTER`
- `RETURN_TO_HOST`
- `PRESENT_EVIDENCE`
- `ASK_ABOUT_EVIDENCE`
- `ASK_ABOUT_TIMELINE`
- `ASK_ABOUT_SUSPECT`
- `REPEAT_LAST_RESPONSE`
- `END_CONVERSATION`
- `UNKNOWN`

The intent detector should not be allowed to modify canonical story truth.

## 16.3 Tool boundaries

If agents use tools, keep them explicit and restricted.

Possible internal tools:

- `get_active_investigation`
- `get_available_characters`
- `switch_character`
- `get_character_knowledge`
- `get_discovered_evidence`
- `present_evidence`
- `get_timeline`
- `get_character_memory`
- `save_conversation_summary`

The model must not receive unrestricted database access.

Never expose:

- Database credentials.
- Twilio authentication tokens.
- API keys.
- Internal infrastructure secrets.

## 16.4 Character prompt requirements

Each character's system instructions must define:

- Identity.
- Personality.
- Speech style.
- Knowledge boundaries.
- Secrets.
- Motives.
- Allowed lies.
- Forbidden disclosures.
- Relationship context.
- Emotional reactions.
- How to respond when uncertain.
- How to react when confronted with evidence.
- How to handle questions outside their knowledge.

A character should never claim certainty about information they do not know.

## 16.5 Preventing hallucinations

Implement safeguards:

1. Store canonical truth in the database.
2. Give characters only relevant knowledge.
3. Use structured evidence records.
4. Validate discoveries server-side.
5. Prevent the LLM from creating canonical evidence.
6. Prevent the LLM from modifying the culprit or motive.
7. Log important factual claims.
8. Test characters against adversarial questioning.
9. Check consistency across repeated conversations.

---

# 17. DATABASE DESIGN

Use MongoDB (Mongoose 8). Each entity below is a collection, except where noted as embedded. The field lists below keep their original snake_case names as the logical model; the Mongoose schemas use camelCase (`player_id` → `playerId`) and `_id` ObjectIds. The schemas live in `server/src/infrastructure/database/models.ts`.

Rule-enforcing indexes:

| Index | Collection | Rule |
|---|---|---|
| `one_open_investigation_per_player`: unique `playerId` where `isOpen: true` | investigations | One open investigation per player (4.4) |
| `one_live_call_per_player`: unique `playerId` where `holdsLock: true` | callsessions | Active-call lock (6.4) |
| unique `phoneNumber` where it is a string | players | No duplicate accounts for one number (5.1) |
| unique `storyTemplateId` where `isHost: true` | characters | Exactly one host per story (9) |

Embedded in the investigation document, because they only exist inside one investigation: investigation characters (17.7), discovered evidence (17.9) and the investigation timeline (17.12).

The following entities are recommended.

## 17.1 Players

```text
players
-------
id
phone_number
display_name
created_at
updated_at
last_seen_at
```

Phone number should be unique after normalization.

## 17.2 OTP verifications

```text
otp_verifications
-----------------
id
phone_number
verification_provider
status
expires_at
verified_at
created_at
```

Do not store plaintext OTP values unnecessarily.

Prefer a managed verification provider where appropriate.

## 17.3 Story templates

```text
story_templates
---------------
id
title
description
version
status
created_at
updated_at
```

## 17.4 Story truth

```text
story_truth
-----------
id
story_template_id
culprit_character_id
motive
method
solution
canonical_timeline
created_at
```

Access to this table must be restricted.

Never expose the full canonical solution through public API responses.

## 17.5 Characters

```text
characters
----------
id
story_template_id
name
role
description
personality
voice_config
knowledge_config
secrets
motives
allowed_lies
forbidden_disclosures
created_at
```

## 17.6 Investigations

```text
investigations
--------------
id
player_id
story_template_id
status
started_at
completed_at
created_at
updated_at
```

Enforce one active investigation per player at the database level.

## 17.7 Investigation characters

```text
investigation_characters
------------------------
id
investigation_id
character_id
status
created_at
```

This associates the characters available in a particular investigation.

## 17.8 Evidence

```text
evidence
--------
id
story_template_id
title
description
evidence_type
canonical_meaning
discovery_conditions
visibility_rules
created_at
```

## 17.9 Discovered evidence

```text
investigation_evidence
---------------------
id
investigation_id
evidence_id
discovered_at
discovered_from
verification_status
```

## 17.10 Character statements

```text
character_statements
--------------------
id
investigation_id
character_id
statement
statement_type
related_evidence_id
created_at
```

## 17.11 Timeline events

```text
timeline_events
---------------
id
story_template_id
event_time
description
related_character_id
canonical_status
```

## 17.12 Investigation timeline

```text
investigation_timeline
----------------------
id
investigation_id
timeline_event_id
discovery_status
discovered_at
```

## 17.13 Calls

```text
call_sessions
-------------
id
player_id
investigation_id
twilio_call_sid
active_character_id
status
started_at
ended_at
disconnect_reason
```

## 17.14 Conversation turns

```text
conversation_turns
------------------
id
call_session_id
character_id
speaker
content
created_at
```

## 17.15 Character memory

```text
character_memory
----------------
id
investigation_id
character_id
memory_type
content
importance
created_at
updated_at
```

## 17.16 Investigation events

```text
investigation_events
--------------------
id
investigation_id
event_type
event_data
created_at
```

This should act as an auditable record of important game events.

Examples:

- Character contacted.
- Evidence discovered.
- Statement recorded.
- Contradiction identified.
- Character switch.
- Final accusation submitted.

## 17.17 Final submissions

```text
investigation_submissions
-------------------------
id
investigation_id
suspected_culprit_id
motive
reconstruction
supporting_evidence
score
submitted_at
```

## 17.18 Leaderboard

```text
leaderboard_entries
-------------------
id
player_id
investigation_id
score
completion_time
created_at
```

Use pseudonymous player identities.

Do not expose phone numbers.

---

# 18. API DESIGN

Suggested API endpoints:

## Authentication

```text
POST /api/auth/request-otp
POST /api/auth/verify-otp
POST /api/auth/logout
GET  /api/auth/me
```

## Players

```text
GET /api/players/me
PATCH /api/players/me
GET /api/players/me/investigations
```

## Investigations

```text
POST /api/investigations
GET  /api/investigations/active
GET  /api/investigations/:id
GET  /api/investigations/:id/briefing
GET  /api/investigations/:id/progress
```

## Characters

```text
GET /api/investigations/:id/characters
GET /api/investigations/:id/characters/:characterId
```

## Evidence

```text
GET  /api/investigations/:id/evidence
GET  /api/investigations/:id/evidence/:evidenceId
POST /api/investigations/:id/evidence/:evidenceId/present
```

## Timeline

```text
GET /api/investigations/:id/timeline
```

## Calls

```text
GET /api/investigations/:id/calls
GET /api/calls/:callSessionId
```

## Final accusation

```text
POST /api/investigations/:id/submission
GET  /api/investigations/:id/results
```

## Leaderboard

```text
GET /api/leaderboard
GET /api/leaderboard/:storyId
```

## Twilio webhooks

```text
POST /api/twilio/voice/incoming
POST /api/twilio/voice/status
```

Conversation Relay WebSocket endpoint:

```text
WSS /api/twilio/conversation-relay
```

The exact webhook and WebSocket implementation must follow Twilio's current documentation.

All endpoints must validate ownership and access permissions.

---

# 19. SECURITY AND PRIVACY

## 19.1 Twilio security

- Verify Twilio webhook signatures.
- Validate incoming requests.
- Use HTTPS and WSS.
- Keep Twilio credentials in environment variables or a secrets manager.
- Never expose credentials to the frontend.
- Avoid logging authentication tokens.

## 19.2 Application security

- Use secure session management.
- Protect authenticated routes.
- Validate request payloads.
- Apply rate limits to OTP endpoints.
- Prevent OTP abuse.
- Protect against unauthorized investigation access.
- Enforce player ownership on every investigation query.
- Validate character switching server-side.

## 19.3 Privacy

The application should collect only the information necessary to operate the game.

Avoid unnecessary personal data.

Do not expose:

- Phone numbers.
- OTPs.
- Authentication tokens.
- Private conversations to other players.

Clearly disclose that calls and conversations may be processed and stored to support gameplay.

Define a retention policy for call recordings and transcripts.

Do not record full phone calls unless there is a clear product need and appropriate disclosure and consent.

Conversation transcripts should be stored securely.

---

# 20. RELIABILITY AND OBSERVABILITY

The game depends on real-time voice interactions.

A failed phone call can destroy the experience.

Implement structured logging and monitoring.

Track:

- Incoming calls.
- Failed calls.
- Call duration.
- WebSocket connection failures.
- Conversation Relay errors.
- LLM latency.
- First response latency.
- Character-switch latency.
- Database errors.
- OTP delivery failures.
- Unexpected call termination.
- Active call locks.
- Failed investigation retrieval.

Use correlation IDs to connect:

- Twilio Call SID.
- Call session.
- Player.
- Investigation.
- Conversation turns.

Never log secrets or sensitive authentication information.

## 20.1 Recovery behavior

If the LLM provider fails:

- Do not crash the call session.
- Provide a short fallback response where possible.
- Preserve investigation state.
- Allow the player to retry.

If the database is temporarily unavailable:

- Do not claim that discoveries were saved.
- Avoid continuing in a way that could corrupt the investigation.
- Recover safely when the database becomes available.

If the WebSocket disconnects:

- Mark the session appropriately.
- Preserve the last confirmed state.
- Allow the player to reconnect by calling again.

---

# 21. DESIGN SYSTEM AND UI/UX

This section is authoritative for everything visual. It applies the Unvibe house rules (an anti-template design standard) to Mystery Inc. If a rule here conflicts with a suggestion elsewhere in this document, this section wins.

**Amended 2026-12-13: the illustrated cartoon direction.** The website looks and feels like a beautifully illustrated cartoon detective adventure: thick black outlines, rich warm and cool colour (golden yellow, tangerine, indigo, teal, cream, purple, green, coral), expressive toon characters rendered with three.js, an illustrated corkboard as the signature evidence board, cream dialogue panels with name tabs, and a rounded display face, a friendly sans and a handwritten face for notes. The full direction lives in the workspace file `docs/design/visual-direction.md` and wins over the older text below wherever they disagree (that includes the cool only palette, square corners and the three font rule). Still in force: undiscovered text never reaches the browser, WCAG AA (calculated), reduced motion, 390px and 1440px, no gradients.

The 3D house stays part of the game: it is the location map, where found clues sit in their rooms and the time slider moves the suspects.

## 21.1 Definition of quality

> A detective in the middle of a call can glance at their phone and see who said what, what is still unknown, and who to call next, one-handed.

Use this line to settle every design trade-off.

## 21.2 Art direction: a case file under office light

The website is a police case file, not a game launcher and not a SaaS dashboard.

- **Light and cool**, not dark. Cool grey paper, black ink, one blue accent. This deliberately avoids the dark, neon, moody look of most AI-made mystery games.
- **Dense but calm**, like a well-kept file: real information, aligned edges, generous space between groups.
- **Square corners** on surfaces, like paper. Small radius only on controls.
- **One creative highlight: redaction bars** (section 21.6). Anything the player has not discovered is a black redaction bar. When they uncover it on a call, the bar lifts and the text appears.

## 21.3 House rules (Unvibe, applied)

These are hard rules. Audit against them before calling any screen done.

1. **No middot pills.** No `Label · Label · Label` chips or badge rows. Metadata goes in a sentence, a caption, a table row or a margin note.
2. **No eyebrow text.** No small uppercase, letter-spaced label above a heading ("SUSPECTS", "EVIDENCE"). The heading stands on its own.
3. **One creative highlight only:** the redaction bar. No yellow markers, coloured words or gradient text for emphasis.
4. **No thick side borders** (3–9 px left borders) on cards, quotes or alerts. Quotes from suspects get typographic treatment: size, hanging quotation marks, attribution with the time it was said.
5. **Fewer lines.** Separate sections with space and type, not `<hr>` or borders. Lines only where they do a job: tables, form fields, the timeline spine, evidence-board connections.
6. **Fonts with character.** Never Inter, Roboto, Poppins, Montserrat, Open Sans, Lato, Archivo, DM Sans, Manrope, Plus Jakarta Sans, Space Grotesk, any "Grotesk", Geist, Funnel, Instrument Serif, Playfair Display or Fraunces.
7. **Cool palette that passes WCAG 2.2 AA**, calculated, never eyeballed. No beige, cream, sand, amber or terracotta.
8. **No gradients** anywhere: backgrounds, text, borders, buttons, glows.
9. **Quiet motion.** 150–400 ms, eased, 16 px of movement at most, `opacity` and `transform` only. No bouncing, no infinite pulsing. `prefers-reduced-motion: reduce` removes movement. The one exception is the landing-page title sequence (21.13).
10. **No decorative numbering** (01 / 02 / 03). Real sequences may keep numbers.
11. **Restrained accent.** The blue marks only the one action that matters on a screen (usually "Call the line" or "Submit accusation") and focus rings. Headings, icons, links and borders are neutral.

Also banned: emoji as icons, sparkle icons, glassmorphism, big soft shadows, `rounded-2xl` on everything, a 3-up grid of identical cards, floating blobs, purple-to-blue anything, and hype copy ("Unlock", "Elevate", "Seamless", "Immersive experience", three-part slogans, exclamation marks).

## 21.4 Design tokens

Define these once as CSS custom properties in `web/src/styles/tokens.css`. Components use tokens only, never raw hex values.

### Colour (named by job)

| Token | Value | Use | Contrast (calculated) |
|---|---|---|---|
| `--bg` | `#EEF1F4` | Page background, cool grey paper | — |
| `--surface` | `#FFFFFF` | Cards, panels, case-file sheets | — |
| `--text` | `#14181F` | Body text, headings | 15.7:1 on `--bg`, 17.8:1 on `--surface` |
| `--text-muted` | `#4A5361` | Captions, timestamps, secondary text | 6.9:1 on `--bg`, 7.8:1 on `--surface` |
| `--accent` | `#1E3FC4` | The one primary action, focus rings, the current nav item | 7.2:1 on `--bg`, 8.2:1 on `--surface` |
| `--on-accent` | `#FFFFFF` | Text on accent buttons | 8.2:1 on `--accent` |
| `--line` | `#AEB7C2` | Non-essential dividers (table rules, timeline spine) | decorative only |
| `--line-strong` | `#768090` | Form field borders, control outlines | 3.5:1 on `--bg`, 4.0:1 on `--surface` (passes 3:1 for UI) |
| `--redaction` | `#14181F` | Redaction bars | — |
| `--danger` | `#B3261E` | Errors, the "contradicts" connection | 6.5:1 on `--surface` |

Never carry meaning with colour alone: contradictions also get a dashed line and the word "contradicts"; errors also get an icon and text.

The site is light only for the MVP. If dark mode is added later, design it (raised surfaces lighter than the base), don't invert.

### Typography

| Role | Face | Why |
|---|---|---|
| Display (headings, case title, suspect names) | **Anybody**, condensed width (`wdth` 60–75), weight 700–800 | Narrow, stamped letterforms read like case-file labels and fit long names on a phone. |
| Text (body, UI, forms) | **Public Sans**, 400 and 600 | The US government's own typeface, so the file reads like a public record. Very legible at small sizes. |
| Data (times, case numbers, phone number, evidence IDs) | **IBM Plex Mono**, 400 and 500 | Typewriter feel for records; digits line up. |

- Load all three with `next/font/google` (self-hosted at build time, `display: "swap"`). Preload the display face.
- Type scale in rem: 0.8125 (13 px, captions only), 1 (16), 1.125 (18, body on desktop), 1.375 (22), 1.75 (28), 2.25 (36), 3 (48), 4 (64, case title on desktop).
- Body text at least 16 px on phones, 18 px on desktop. Nothing people must read below 13 px.
- Line height: body 1.5, headings 1.1, display 1.0. Slightly negative letter-spacing on display sizes only.
- Paragraphs `max-width: 65ch`, `text-wrap: pretty`; headings `text-wrap: balance`.
- `font-variant-numeric: tabular-nums` wherever digits line up (timeline, call history).
- At most two weights per screen. Sentence case everywhere. Real quotation marks and apostrophes (“ ” ’).

### Spacing, layout and shape

- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Space inside a group is clearly smaller than space between groups.
- Page max width 1440 px; reading content kept to its measure inside it. Side gutter at least 16 px on phones.
- Radius: `0` for surfaces (cards, sheets, panels, redaction bars), `4px` for controls (buttons, inputs). No pills.
- Shadows: none, or one hairline `0 1px 0 var(--line)` where a sheet sits on the background. No soft drop shadows.

### Motion

- `--dur-fast: 150ms` (hover, press), `--dur-base: 250ms`, `--dur-reveal: 350ms` (redaction lift, new discovery). Easing `cubic-bezier(0.2, 0, 0, 1)`.
- Animate only to show a change: a redaction lifting, a new item arriving on the evidence board, a timeline event changing status.
- The landing-page title sequence (21.13) is the only motion outside these tokens.
- Under `prefers-reduced-motion: reduce`, all of these become instant.

### Icons

One icon family, stroke-based, stroke weight matched to Public Sans at body size (Lucide at 1.75 px stroke is acceptable). No emoji.

## 21.5 Project setup (web)

```text
web/
  src/
    app/                  Next.js App Router pages
    components/           UI components (see 21.7)
    styles/
      tokens.css          All design tokens as custom properties
      globals.css         Resets, base type, focus ring, selection colour
    lib/fonts.ts          next/font setup for Anybody, Public Sans, IBM Plex Mono
```

- Tailwind CSS v4 with tokens mapped through `@theme` so utilities like `bg-surface`, `text-muted`, `font-display` resolve to the tokens. Do not use Tailwind's default colour palette in components.
- Headless, accessible primitives (Radix UI) for dialogs, tabs and popovers, styled with the tokens. Do not use a pre-styled component kit's default look.
- Global focus ring: `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }` on every interactive element. Never `outline: none` without this replacement.
- `::selection` uses `--accent` with `--on-accent`.
- Favicon, `theme-color` (`#EEF1F4`), and a social share image in the case-file style.

## 21.6 The redaction bar (signature component)

The one creative highlight, and also how the player sees their progress.

- An undiscovered fact renders as a solid `--redaction` bar the approximate width of the hidden text, inline with surrounding text, square corners, height matching the line's x-height plus ascenders.
- The hidden text is **never sent to the browser**. The API returns only a length hint for undiscovered items. A bar is a placeholder, not hidden text.
- Screen readers announce it as "Redacted, not yet discovered".
- When the player uncovers the fact on a call, the bar lifts: it scales out horizontally from left to right over `--dur-reveal` while the text fades in. With reduced motion, the text simply appears.
- Newly revealed text is marked as new (a small "New" caption beside it in `--text-muted`) until the player has viewed it once.
- Use redaction only for undiscovered story information. Never as decoration.

## 21.7 Components

Every interactive component has default, hover, pressed, focus-visible, disabled and loading states, a pointer cursor, and a tap target of at least 44 × 44 px.

- **Call bar.** The phone number in IBM Plex Mono with a `tel:` link and the label "Call the line". On phones it is a bar fixed to the bottom of the screen; on desktop it sits at the top of the case column. It is the main accent-coloured action on most screens.
- **Case header.** Case number (mono), case title (display), victim, date and place in one sentence, not chips.
- **Suspect card.** Portrait, name, role, relationship to the victim, their latest statement as a quote with the time it was said, and what's still unknown as redaction bars. Cards vary in size by how much the player has learned; no identical 3-up grid.
- **Statement quote.** Large Public Sans, hanging quotation marks, attribution "Victor Crane, call at 21:14". No side border.
- **Evidence item.** Title, what it is, where it came from ("Briefing", "Margaret, 2nd call"), and its status as a word: Confirmed, Reported or Disputed.
- **Timeline event.** Time in mono, description, status shown by marker shape plus the word: a filled square for Confirmed, an outlined square for Reported, a crossed square for Disputed.
- **Contradiction.** Two statement quotes side by side (stacked on phones), joined by a dashed `--danger` line labelled "contradicts", with the time window they disagree about.
- **Empty states.** Written in the inspector's voice, with the next action ("No statements yet. Call the line and ask Margaret where she was at ten.").
- **Form fields** (accusation). Label above the field, visible at all times; errors beside the field with how to fix them; the submit button shows "Submitting…", keeps its width and can't be pressed twice; typed text is kept on error.

## 21.8 Screens and layout

### Desktop (1440 px)

```text
+----------------------------------------------------------------+
| Case header: number, title, one-sentence summary   [Call bar]  |
+------------------+---------------------------------------------+
| Navigation       | Main column                                 |
| Briefing         |   current screen                            |
| Suspects         |                                             |
| Evidence board   |                                             |
| Timeline         |                                             |
| Accusation       |                                             |
+------------------+---------------------------------------------+
```

- The current navigation item is marked with `aria-current="page"` and a 2 px accent underline, not a coloured pill.
- Navigation goes to places; actions (call, submit) are buttons.

### Phone (390 px)

- Single column. Navigation becomes a row of text tabs below the case header, scrollable without a visible scrollbar.
- The call bar is fixed to the bottom of the screen on every page.
- No horizontal page scroll at 390 px; the evidence board switches to its list view (21.9).

### Screens

- **Landing.** One sentence of what it is, the phone number, and "Call the line". Below: how it works in three plain sentences (not icon cards), and one suspect quote as a teaser. Optional Three.js moment (21.10) and the title sequence (21.13).
- **Briefing.** Case overview, victim, what happened, who was present, initial evidence, the objective. Unknown parts as redaction bars.
- **Suspects.** All suspects, sized by how much is known.
- **Evidence board.** See 21.9.
- **Timeline.** Vertical spine, events in time order, status per event.
- **Accusation.** Choose the culprit, explain motive and method, pick supporting evidence from what's been discovered. A confirmation step warns that it can't be changed.
- **Results.** Right or wrong, the real sequence of events, which evidence mattered, what was missed. Every redaction lifts, one after another (instant with reduced motion).
- **404 and empty states** get the same care: the 404 reads like a missing file ("This page isn't in the case file.").

## 21.9 Evidence board

- Built with SVG and HTML, not WebGL. Nodes are evidence items and statements; connections are SVG lines.
- Connection types: "supports" (solid `--line-strong`), "contradicts" (dashed `--danger` with the label), "mentions" (dotted `--line`). Each has a text label, so colour is never the only signal.
- Layout is computed once per change (a simple force or column layout) and then stays still; nodes don't drift or wobble.
- Keyboard: every node is focusable; focusing a node highlights its connections and lists them in an adjacent panel.
- Phones and screen readers get a list view: evidence grouped by suspect, each with its "supports" and "contradicts" links as text. The list view must contain everything the graph shows.

## 21.10 Three.js policy

Amended 2026-12-13 (see the note at the top of section 21).

- **Used for the house board** on the landing page (a fresh, empty board) and the case board screen. Not used on the suspects, timeline, calls or accusation screens.
- Loaded with a dynamic import inside an effect, `aria-hidden`, and rendered on demand (on change, drag or a pawn moving), never in a loop.
- Skipped when WebGL is unavailable or `navigator.connection.saveData` is on; the room tile list is then the board. With reduced motion the house still renders but pawns jump instead of sliding.

## 21.11 Copy

- Short, concrete, in the world of the case. The interface speaks like the inspector's office, not like a product.
- Buttons are verbs that say what happens: "Call the line", "Submit accusation", "See what you missed". Never "Submit", "Get started", "Click here".
- No hype words, no "Oops", no exclamation marks.

## 21.12 Finish checklist

Run before calling any screen done, and report the results:

- [ ] One clear visual anchor per screen; the squint test passes.
- [ ] Every text size and space comes from the scales above.
- [ ] Every text/background pair passes WCAG 2.2 AA, with the ratio listed.
- [ ] No gradients, eyebrows, middot pills, thick side borders, decorative numbers or stray lines.
- [ ] Only the three chosen fonts are loaded.
- [ ] The accent appears only on the main action, focus rings and the current nav item.
- [ ] Every control has hover, pressed, focus-visible, disabled and loading states and a pointer cursor.
- [ ] Every tap target is at least 44 × 44 px.
- [ ] No hidden story text in the page source or API responses for undiscovered items.
- [ ] No horizontal scroll at 390 px; readable at 200% zoom.
- [ ] Reduced motion removes all movement.
- [ ] No layout shift while fonts and images load (sizes or aspect ratios set on every image).
- [ ] The 404 page, empty states and footer got the same care.
- [ ] It looks like Mystery Inc., not a template.

## 21.13 Landing title sequence (motion exception)

The one place the site is allowed to be cinematic. It applies only to the full stop in the landing-page title “Mystery Inc.”.

- The full stop is an SVG dot drawn in `--text`, sitting on the baseline where the typed full stop would be.
- After the fonts are ready, the dot morphs through three shapes from the case and back: a magnifying glass, a telephone handset, a redaction bar, then the dot again in its original place. The three shapes are drawn at the same size (one common box, about the height of the capitals), bottom on the baseline.
- About 2.6 s in total, eased with no bounce or overshoot. Each shape holds briefly so it can be read.
- It plays by itself once per page load. After that the player can replay it: hovering the title with a mouse, tapping or clicking the title, or scrolling the title out of view and back. A replay never starts while a run is in progress, and it never loops on its own.
- Built with GSAP and its MorphSVG plugin, loaded with a dynamic import so it doesn't delay the page. Only the SVG path and its `transform` change; layout never moves.
- It never blocks input and never hides the call button. The heading's accessible text stays “Mystery Inc.”; the SVG is `aria-hidden`.
- With `prefers-reduced-motion: reduce`, or if GSAP fails to load, the static dot is shown and GSAP is not loaded.

---


# 22. ACCEPTANCE CRITERIA

The following criteria determine whether the MVP is complete.

## 22.1 Player identity (MVP)

- [ ] An unrecognised caller can start playing immediately as a guest.
- [ ] A returning caller resumes their investigation.
- [ ] A withheld caller ID still gets a playable session and a case code.
- [ ] The website opens an investigation through the texted private link or the case code.
- [ ] Phone numbers are normalized.
- [ ] Duplicate accounts are prevented.

Later phase: OTP verification, returning-player authentication on the website, OTP rate limiting.

## 22.2 Investigation lifecycle

- [ ] A new player receives an investigation.
- [ ] An existing player with an active investigation resumes it.
- [ ] A player cannot have two active investigations.
- [ ] Completed investigations remain in history.
- [ ] Investigation state survives disconnections.
- [ ] Database constraints enforce active investigation uniqueness.

## 22.3 Twilio

- [ ] One central US number receives calls.
- [ ] The number is configured for inbound voice.
- [ ] Twilio webhooks are signature-verified.
- [ ] Incoming caller identity is resolved.
- [ ] Active investigation is retrieved.
- [ ] Conversation Relay connects successfully.
- [ ] Real-time conversation works.
- [ ] Calls can end cleanly.
- [ ] Call sessions are persisted.

## 22.4 Characters

- [ ] At least three distinct suspects exist.
- [ ] Each has a distinct personality.
- [ ] Each has defined knowledge boundaries.
- [ ] Each has a unique voice configuration where supported.
- [ ] Characters do not share unrestricted knowledge.
- [ ] Characters can remember previous interactions.
- [ ] Characters react to evidence.
- [ ] Characters maintain consistency across calls.

## 22.5 Character switching

- [ ] The player can request another character naturally.
- [ ] The host resolves the requested character.
- [ ] The backend validates the requested character.
- [ ] Character switching happens within the same call.
- [ ] The phone call does not disconnect.
- [ ] Character-specific context is loaded.
- [ ] Conversation history is preserved.

## 22.6 Evidence

- [ ] Initial evidence appears in the briefing.
- [ ] New evidence can be discovered through conversations.
- [ ] Evidence is persisted.
- [ ] Evidence visibility is enforced.
- [ ] Statements can be recorded.
- [ ] Contradictions can be identified.
- [ ] The LLM cannot invent canonical evidence.

## 22.7 Final accusation

- [ ] The player can submit a final accusation.
- [ ] The backend evaluates the submission.
- [ ] The verdict (correct or not) is deterministic.
- [ ] The actual solution is revealed after submission.
- [ ] Results are persisted.

Later phase: point-based scoring and leaderboard entries.

## 22.8 Web application

- [ ] Landing page works.
- [ ] Private link and case-code access work.
- [ ] Briefing works.
- [ ] Suspect directory works.
- [ ] Evidence board works.
- [ ] Timeline works.
- [ ] Call history works.
- [ ] Final accusation works.
- [ ] Results work.
- [ ] Mobile layout works.

---

# 23. TESTING STRATEGY

Testing must cover both the game logic and the voice experience.

## 23.1 Story consistency tests

Create automated tests that verify:

- The culprit is consistent.
- The canonical timeline is valid.
- Character knowledge is correctly scoped.
- Allowed lies do not contradict canonical truth.
- Evidence relationships are valid.
- Discovery conditions work.
- The final solution is solvable.

## 23.2 Character tests

Test each character with:

- Normal questions.
- Repeated questions.
- Unexpected questions.
- Questions outside their knowledge.
- Direct accusations.
- Evidence confrontation.
- Contradictory statements.
- Attempts to extract hidden information.
- Attempts to make the character reveal the culprit.

Characters must not accidentally reveal the complete mystery.

## 23.3 Voice tests

Test:

- First call.
- Returning call.
- Character switching.
- Returning to host.
- Interruptions.
- Silence.
- Long pauses.
- Background noise.
- Call disconnection.
- Reconnection.
- Concurrent calls.
- LLM timeout.
- WebSocket failure.

## 23.4 International calling tests

Because the central number is US-based:

- Test calls from Nigerian networks.
- Test calls from other likely judge countries.
- Verify caller ID.
- Verify OTP delivery.
- Confirm international call charges.
- Verify that the selected number is reachable.

Do this before investing heavily in gameplay implementation.

---

# 24. DEVELOPMENT PRIORITIES

Build in phases.

Do not attempt every feature simultaneously.

## PHASE 0 — FEASIBILITY AND SPIKE

Priority: Critical.

Before implementing the entire product, validate the riskiest technical assumptions.

Tasks:

1. Create or configure the Twilio account.
2. Confirm Conversation Relay access.
3. Purchase or configure a US voice-enabled number.
4. Configure inbound voice webhook.
5. Establish a Conversation Relay WebSocket connection.
6. Receive a real incoming call.
7. Generate a real-time AI response.
8. Verify that calls can be made from Nigeria.
9. Verify caller ID delivery.
10. Verify OTP delivery to Nigerian numbers.
11. Measure conversation latency.
12. Estimate cost per investigation.

**Deliverable:** A working phone call with a single AI character.

Do not proceed to complex gameplay until this works reliably.

## PHASE 1 — CORE BACKEND

Priority: Critical.

Implement:

- Database.
- Player model, including guest players created on first call.
- Story model.
- Investigation model.
- Character model.
- Canonical truth.
- One-active-investigation enforcement.
- Incoming Twilio webhook.
- Call session management.

**Deliverable:** A player can call the number and be connected to the correct active investigation.

## PHASE 2 — VOICE ORCHESTRATION

Priority: Critical.

Implement:

- Conversation Relay.
- Voice orchestration.
- Host agent.
- Character configurations.
- Character switching.
- Character-specific context.
- Conversation persistence.
- Character memory.
- Call recovery.

**Deliverable:** A player can speak to the host and switch between at least three characters during one call.

## PHASE 3 — STORY AND GAMEPLAY

Priority: Critical.

Implement:

- One complete murder mystery.
- Initial briefing.
- Three suspects.
- Canonical timeline.
- Evidence.
- Character secrets.
- Character-specific knowledge.
- Contradictions.
- Evidence discovery.
- Final accusation.
- Deterministic verdict.

**Deliverable:** A complete investigation can be played from beginning to end.

## PHASE 4 — WEB APPLICATION

Priority: High.

Implement:

- Landing page.
- Private-link and case-code access.
- Dashboard.
- Briefing.
- Suspect directory.
- Evidence board.
- Timeline.
- Final accusation.
- Results.

**Deliverable:** Players can manage the entire investigation through the web application while using their phone for conversations.

## PHASE 5 — POLISH AND RELIABILITY

Priority: High.

Implement:

- Better voice pacing.
- Improved character personalities.
- Natural transitions.
- Better memory retrieval.
- Failure handling.
- Logging.
- Monitoring.
- Mobile responsiveness.
- International calling validation.

If time allows: SMS OTP login, point-based scoring, leaderboard, call history screens.

**Deliverable:** A stable, polished hackathon-ready experience.

## PHASE 6 — SUBMISSION

Priority: Critical.

Prepare:

- Public source repository.
- Open-source license.
- Project description.
- Public demo video.
- Working phone number.
- Public web application.
- Judge instructions.
- Test account or onboarding instructions where appropriate.

**Deliverable:** A complete hackathon submission.

---

# 25. DEMONSTRATION PLAN

The hackathon demo must communicate the product quickly.

The live phone interaction should appear within the first 10–15 seconds.

Suggested demo structure:

### 0:00–0:15 — Immediate hook

Show the player calling the central number.

The host answers in one line and connects the player to a suspect, who answers within about 10 seconds:

"Detective, I already told the police everything. I don't know why you're calling me."

Immediately establish that this is a real phone conversation.

### 0:15–0:40 — Introduce the investigation

Show the case briefing and suspects.

Explain that the player is investigating a murder.

### 0:40–1:20 — Interrogate a suspect

Show a natural conversation.

Ask an unexpected question.

Demonstrate that the character responds dynamically.

### 1:20–1:50 — Switch characters

Without hanging up, request another suspect.

Demonstrate the transition to a completely different personality and voice.

### 1:50–2:20 — Reveal a contradiction

Present evidence or challenge a previous statement.

Show the character reacting.

### 2:20–2:50 — Investigation interface

Show the evidence board and final accusation.

End with the mystery reveal.

Keep the entire video under three minutes.

---

# 26. RISKS AND MITIGATIONS

| Risk | Impact | Mitigation |
|---|---|---|
| Conversation Relay unavailable | Critical | Validate account access immediately |
| US number unreachable internationally | Critical | Test calls from Nigeria and judge countries |
| High telephony costs | High | Set call limits and monitor usage |
| LLM latency | High | Use streaming and optimize prompts |
| Characters reveal hidden information | High | Strict knowledge boundaries |
| Characters contradict canonical truth | High | Validate dialogue against structured story data |
| Call disconnection | High | Persist state continuously |
| Duplicate active investigations | High | Database-level uniqueness constraint |
| Concurrent calls corrupt state | High | Active-call locks |
| OTP delivery failures | High | Test supported countries and provider configuration |
| Story is unsolvable | High | Automated consistency tests and human playtesting |
| LLM invents evidence | High | Server-authoritative evidence system |
| Judge cannot call the number | Critical | Test international access before submission |

---

# 27. COST MANAGEMENT

Voice AI applications can become expensive because every investigation may involve:

- Twilio inbound voice minutes.
- Conversation Relay usage.
- Speech processing.
- LLM input and output tokens.
- Voice generation.
- SMS OTP.
- Database and hosting.

Implement cost monitoring from the beginning.

Track:

- Cost per call.
- Cost per minute.
- Cost per conversation.
- Cost per completed investigation.
- Average LLM tokens per turn.
- SMS verification cost.

Set reasonable limits:

- Maximum call duration.
- Maximum investigation duration.
- Maximum simultaneous calls.
- Maximum requests per player.
- Rate limits for repeated calls.

Do not unexpectedly disconnect players in the middle of important conversations.

Provide reasonable warnings before reaching usage limits.

The hackathon experience must remain free for judges during the required judging period.

---

# 28. IMPORTANT IMPLEMENTATION RULES

These rules should guide the coding agent throughout development.

1. **One central US phone number.** Never create individual phone numbers for suspects.

2. **One call, multiple characters.** Character switching must happen inside the existing phone session.

3. **One active investigation per player.** Enforce this at the database level.

4. **Phone number is the primary identity.** Use OTP for web authentication.

5. **The backend owns game truth.** Never allow the LLM to modify canonical story facts.

6. **Characters have limited knowledge.** Never give every character the entire mystery.

7. **The host controls navigation.** Character switching must be validated by the backend.

8. **Persist everything important.** A disconnected call must not destroy investigation progress.

9. **Build one excellent mystery first.** Do not waste time building an unrestricted story-generation engine.

10. **The phone is the gameplay interface.** Do not make browser-based calling a requirement for the MVP.

11. **The website is the investigation workspace.** It manages briefing, evidence, timeline, history and final submission.

12. **The experience must feel conversational.** Avoid rigid menus and robotic responses.

13. **Protect player information.** Never expose phone numbers or private conversations publicly.

14. **Validate Twilio feasibility early.** Do not assume international reachability or feature availability.

15. **Keep the architecture simple.** Use a modular monolith unless there is a demonstrated need for distributed services.

16. **Do not claim success without verification.** Test every critical flow with real calls.

---

# 29. DEFINITION OF DONE

The MVP is considered complete when:

- A new caller can start playing immediately, without registering.
- The website opens the caller's investigation through a private link or case code.
- The player receives a complete murder investigation.
- The player can read the case briefing.
- The player can call one central US Twilio number.
- The host answers the call.
- The player can naturally request different characters.
- The system switches between characters without disconnecting the call.
- At least three distinct suspects can be interrogated.
- Characters have unique personalities and knowledge boundaries.
- Characters remember important previous interactions.
- Players can discover evidence through conversations.
- The evidence board updates with discovered information.
- Contradictions can be identified.
- Investigation progress survives call disconnections.
- Returning players resume their existing investigation.
- A player cannot have multiple active investigations.
- The player can submit a final accusation.
- The backend evaluates the answer.
- The actual solution is revealed.
- The verdict and solution are saved.
- The application is publicly accessible.
- The repository is public and licensed.
- The demonstration video meets the hackathon requirements.
- International calling has been tested.

---

# 30. REPOSITORY AND FIRST TASKS FOR THE CODING AGENT

## 30.1 What already exists

A Phase 0 spike has been written (the `mystery-inc` folder). It is a Node/TypeScript Fastify server with:

- `POST /twilio/voice/incoming`: verifies the Twilio signature, creates a guest player on first call, enforces one live call per player, and returns `<Connect><ConversationRelay>` TwiML in the host's voice.
- `GET /relay` (WebSocket): the Conversation Relay session, authorised by a one-time token in the URL.
- `POST /twilio/voice/connect-action`: the handoff fallback, reconnecting in the next character's voice.
- `POST /twilio/voice/status`: releases the call lock on hang-up.
- A per-call orchestrator: deterministic character switching (backend authorises every switch), per-character memory, streamed LLM replies, interruption handling, and a speech filter for TTS.
- A host and two suspects with distinct Google Chirp 3 HD voices.
- A JSON-file store standing in for a database.
- 25 passing tests (fake LLM and a simulated Conversation Relay client).

It has **not** been tested on a real phone call. Its README lists what must be checked on a live call.

**Status 2026-12-12:** the spike was not available on the new machine and was not carried over. The repository below was set up fresh with the same endpoints: signature-checked webhooks, the Conversation Relay WebSocket (token in the URL plus the Twilio signature on the upgrade), the handoff fallback, the status callback that releases the call lock, MongoDB with the two rule-enforcing indexes, a placeholder story (host plus two stand-in suspects) and a placeholder responder in place of the LLM. 17 unit tests and a call simulator (`npm run relay:sim`) pass. It has not had a real phone call yet.

## 30.2 Repository layout

Use npm workspaces:

```text
mystery-inc/
  server/        Fastify + TypeScript backend (set up fresh 2026-12-12), grown in Phases 1–3
  web/           The Next.js website (section 21)
  packages/
    shared/      Types shared by server and web (investigation, evidence, statements)
  docs/
    PRD.md       This document
  CLAUDE.md      Points the coding agent at docs/PRD.md and section 21's rules
  LICENSE        MIT
  docker-compose.yml  Local MongoDB (mystery-inc-mongo-dev, 127.0.0.1:27018)
```

## 30.3 Order of work

1. ~~Move the spike into `server/` and keep its tests passing.~~ Done differently: `server/` was set up fresh (see 30.1).
2. Help the owner run the spike's live-call checklist (README): voice-switch quality in `config` mode versus `handoff` mode, voice names accepted, response latency, a call from a Nigerian network. Record the results in `docs/spike-results.md`. Do not build further gameplay until a real call switches characters cleanly.
3. Phase 1: the MongoDB store (`MongoVoiceStore`) and the rule-enforcing indexes exist. Finish the rest of the Phase 1 model on MongoDB.
4. Phase 3 before Phase 4: write the full mystery (canonical truth, three suspects, evidence, contradictions) and test that it is solvable, before building the website around it.
5. Phase 4: build `web/` following section 21 exactly. Set up the tokens, fonts and focus styles first, then the redaction bar, then the screens. Run the finish checklist (21.12) on every screen and report the results.
6. Phase 5 polish. (The Three.js landing scene and the title sequence were moved forward and built on 2026-12-13.)

Never claim a step works without testing it, and never weaken a test to make it pass.

---

# FINAL PRODUCT PRINCIPLE

Mystery Inc. should feel like stepping into a detective story and actually speaking to the people involved.

The player should not feel like they are chatting with three different AI assistants.

They should feel like they are interrogating three different people, each with something to hide.

**The mystery is the product. The characters are the experience. The phone call is the interface.**
