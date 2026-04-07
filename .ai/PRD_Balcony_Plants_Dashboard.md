# PRD — Balcony Plant Health Dashboard

## 1. Product Summary
A bilingual-first plant health dashboard for a private balcony garden in Tel Aviv, optimized for **Hebrew UI (RTL)** while keeping the codebase and system design in English. The product allows the user to access the app from desktop or mobile, upload balcony and planter photos, log watering and care events, and receive AI-assisted plant health assessments based on images plus follow-up questions.

The system is designed around one real balcony layout, but the data model should remain extensible enough to support additional balconies, zones, and plants later.

---

## 2. Product Goals
### Primary goals
- Enable fast daily or near-daily logging of balcony photos.
- Maintain a visual history of each planter and plant over time.
- Help the user detect stress, decline, overwatering, underwatering, and visible health changes early.
- Use an AI agent to analyze uploaded photos, compare with prior photos, and ask missing contextual questions before concluding.
- Support Hebrew website content, Hebrew questions, and RTL layout.

### Secondary goals
- Support watering reminders and plant-specific care logic.
- Track high-heat / sharav-sensitive conditions for a south-facing Tel Aviv balcony.
- Provide plant-specific warnings and care notes.
- Preserve structured historical logs that can later support trends, weather logic, and better AI reasoning.

### Non-goals for MVP
- Fully automated botanical diagnosis with high certainty.
- Replacement for a human agronomist or nursery professional.
- Social/community features.
- Plant marketplace or e-commerce.
- Advanced automation across many households.

---

## 3. Target User
### Primary user
A balcony gardener managing a fixed set of planters and a corner tree on a south-facing balcony in Tel Aviv.

### User needs
- Quick mobile upload flow
- Reliable visual history
- A clear balcony map
- Cautious, transparent AI guidance
- Plant-specific care prompts
- A simple source of truth for what happened, when, and what changed

---

## 4. Balcony Configuration (Source of Truth)
### Balcony conditions
- Location: Tel Aviv, Israel
- Exposure: South-facing balcony
- Conditions: strong light, hot summers, occasional heat-wave conditions, container growing

### Layout and plant mapping
Plants are ordered **left to right within each planter**.

#### Planter 1 (far left)
- Plant A: White Chrysanthemum
- Plant B: Nasturtium
- Plant C: Spider Plant

#### Planter 2 (second from left)
- Plant A: Spider Plant
- Plant B: Myrtle
- Plant C: Black-Eyed Susan Vine (Thunbergia)

#### Planter 3 (second from right)
- Plant A: Silver Dichondra
- Plant B: Tree-form Myrtle (exposed trunk)
- Plant C: Green Dichondra

#### Planter 4 (far right, near wall)
- Plant A: Silver Dichondra
- Plant B: Myrtle + colorful Chrysanthemum (red/orange)
- Plant C: Black-Eyed Susan Vine (Thunbergia)

#### Corner tree
- Brachychiton populneus

---

## 5. Product Principles
- **Mobile-first** for daily use
- **Image-centric** workflow
- **Cautious AI**: never invent certainty
- **Hebrew-first UI** with RTL support
- **Structured logging over memory**
- **Plant-aware reasoning**, not one generic care model for all species

---

## 6. Core User Flows
### 6.1 Daily check-in
1. User opens the dashboard on phone or desktop.
2. User uploads one or more balcony / planter / close-up photos.
3. AI agent reviews the image(s).
4. Agent asks missing follow-up questions.
5. User answers in Hebrew or English.
6. System stores a daily log with photos, notes, and structured analysis.

### 6.2 Watering log
1. User taps “Watered today”.
2. User selects planter(s) and optionally plant(s).
3. User records whether watering was deep / until runoff.
4. System stores the event and recalculates “next attention” indicators.

### 6.3 Visual comparison
1. User opens a planter or plant.
2. User selects “Compare”.
3. System shows latest photo vs the nearest photo from ~7 days earlier (or another chosen date).
4. AI can optionally generate change summary.

### 6.4 Plant review
1. User opens a plant card.
2. User sees care profile, recent photos, recent status, watering history, AI notes, and risks.

---

## 7. Functional Requirements
### 7.1 Dashboard
The main dashboard should show:
- today’s date
- balcony overview map
- active alerts
- quick upload action
- latest watering events
- latest AI analysis summary
- plants needing observation

### 7.2 Balcony visual map
The app must visually represent the 4 railing planters and the corner tree. Each planter must preserve the real-world order so the user can quickly match UI to the physical balcony.

### 7.3 Plant cards
Each plant card should show:
- plant name
- planter number and position
- latest photo thumbnail
- last watering date
- current status label
- plant-specific care notes
- warnings / pet toxicity if relevant
- latest AI observation
- confidence / uncertainty level

### 7.4 Daily log
Each daily log entry should support:
- date and time
- one or more photos
- balcony / planter / plant association
- watering state
- notes
- AI observations
- user follow-up answers
- final assessment status

### 7.5 Media management
The app must support:
- multiple photo upload
- storing original images
- thumbnail generation
- association to balcony / planter / plant
- side-by-side comparison
- phone camera uploads
- chronological browsing

### 7.6 AI analysis
The AI agent must:
- inspect uploaded images
- compare current photos to prior photos if available
- identify visible changes
- ask missing context questions before concluding
- produce a structured assessment
- clearly mark uncertainty when evidence is insufficient

### 7.7 Watering logic
The app must support a watering journal that is plant-aware and container-aware. It should support the user’s preferred “deep watering until runoff” pattern where appropriate, while allowing plant-specific exceptions.

### 7.8 Safety alerts
The app should display persistent safety warnings, including chrysanthemum toxicity concerns for dogs.

### 7.9 Localization
The website must support:
- Hebrew UI
- RTL layout
- Hebrew text input
- English internal field names and code

---

## 8. Plant Care Knowledge Base
This product should include a structured care profile per plant type. The care profile is not just static text; it should drive:
- follow-up questions
- AI interpretation boundaries
- warnings
- plant-specific UI hints
- risk scoring

Each care profile should include:
- ideal light
- watering preference
- drainage needs
- heat sensitivity
- common visible stress signs
- common pest/disease risks
- balcony-specific monitoring notes
- pet safety notes if relevant

---

## 9. Plant-Specific Care Guidance (Localized + General)
These notes combine general horticultural guidance with Israeli/localized guidance where available. Local Israeli nursery/growing sites are used primarily to adapt the advice to balcony/container conditions in Israel; when a point is uncertain or commercial, the app should still treat it as guidance rather than absolute truth.

### 9.1 Chrysanthemum (white + colorful)
#### Care summary
- Needs strong light and generally performs best with full sun, but Israeli nursery guidance notes that it is better protected from the hottest direct hours on very hot days.
- Soil should stay evenly moist but not waterlogged.
- Deadheading dried flowers is beneficial and can help continued blooming.
- In hot balcony conditions, drooping can reflect midday stress and is not always a disease sign.

#### Risks to monitor
- Powdery mildew suspicion
- Flower droop
- Heat stress
- Overhead watering combined with heat/humidity on foliage

#### App logic
- Flag chrysanthemum as **heat-sensitive flowering plant**.
- Ask whether droop is only midday or lasts all day.
- Ask whether watering was applied to soil only or over leaves/flowers.
- Track deadheading as an optional care event.

#### AI follow-up prompts
- Do you see white powder on leaves or stems?
- Are only flowers drooping, or also leaves?
- Did the plant recover by evening?

### 9.2 Nasturtium
#### Care summary
- Israeli sources for home growing indicate it can do well in containers and balconies.
- Likes sun to half-shade; in hot Israeli conditions, half-shade or some relief from harsh afternoon exposure can be beneficial.
- Soil should be airy and drained; overfeeding may push foliage more than flowers.

#### Risks to monitor
- Heat stress on exposed balcony
- Reduced flowering despite leafy growth
- Aphid / insect suspicion

#### App logic
- If leaves are lush but flowering is sparse, ask about feeding/fertilizer.
- Treat midday wilt differently from true decline.
- Add note that first-line coastal exposure may be harder for nasturtium, so south-facing urban balcony heat should be treated cautiously.

#### AI follow-up prompts
- Is it getting strong afternoon sun?
- Do you see many leaves but few flowers?
- Are insects or sticky residue visible?

### 9.3 Spider Plant
#### Care summary
- Israeli houseplant care guidance recommends watering when the upper portion of the soil dries, then watering until drainage/runoff and emptying excess water.
- Sensitive to salts / chemicals in water for some growers, which may show as brown tips.
- Best treated as more light-sensitive than many of the balcony neighbors.

#### Risks to monitor
- Brown tips
- Sun scorch
- Waterlogging / root rot risk
- Multiple-cause stress (sun, salts, watering rhythm)

#### App logic
- Flag spider plant as **sun-sensitive compared with the rest of the balcony**.
- Brown tips should never trigger a single-cause diagnosis automatically.
- Ask about direct sun, water type, and watering interval.

#### AI follow-up prompts
- Are the leaf tips dry brown, pale scorched, or yellow/soft?
- Does this plant receive direct midday or afternoon sun?
- Did you water until runoff recently?

### 9.4 Myrtle (including tree-form myrtle)
#### Care summary
- Myrtle is a Mediterranean plant and suitable to local conditions, but container care still depends on good drainage and enough soil volume.
- Israeli guides and local care content commonly frame it as appropriate for pots and balconies.
- For the tree-form myrtle, exposed roots / exposed trunk base / lowered soil line should be monitored.

#### Risks to monitor
- Root exposure
- Soil level drop in container
- Foliage thinning under stress
- Overly wet or poorly drained soil

#### App logic
- Add a manual checklist field: **Are upper roots exposed?**
- Remind the user to monitor whether the potting mix level has fallen over time.
- Treat uneven thinning as an observation to inspect, not an automatic diagnosis.

#### AI follow-up prompts
- Are roots visible above the soil line?
- Has the soil level dropped since planting?
- Is the thinning mostly on one side or throughout?

### 9.5 Black-Eyed Susan Vine / Thunbergia
#### Care summary
- Israeli growing guidance confirms it is suitable for pots, balconies, and climbing support.
- Prefers medium watering and good drainage in containers.
- On a hot south-facing balcony, it should be treated as one of the earlier plants to show moisture/heat stress.

#### Risks to monitor
- Moisture stress
- Heat stress
- Wilting after hot exposure
- Reduced flowering / climbing vigor

#### App logic
- Treat Thunbergia as an **indicator plant** for balcony moisture stress.
- If it droops first, ask whether neighboring plants are affected too.
- Track support/climbing progress visually.

#### AI follow-up prompts
- Did it droop after a hot afternoon?
- Did it recover by evening or next morning?
- Is the soil still moist below the top layer?

### 9.6 Silver Dichondra
#### Care summary
- Israeli guides describe silver dichondra as suitable for full sun to light shade, with best silver color often under stronger light.
- Good drainage is critical; several local sources warn against flooding / poor drainage.
- Often treated as heat- and drought-tolerant once established.

#### Risks to monitor
- Thinning at crown
- Root rot / poor drainage issues
- Loss of density in hanging growth

#### App logic
- Mark silver dichondra as a **heat-tolerant anchor plant**.
- Use fullness / trailing coverage as the main visual KPI.
- Ask about drainage if thinning appears from the base.

#### AI follow-up prompts
- Is the thinning from the center/crown or only the trailing ends?
- Does the soil remain wet for too long?
- Is it still producing new trailing growth?

### 9.7 Green Dichondra
#### Care summary
- Israeli retail guidance places green dichondra well in balcony / outdoor use and hanging baskets.
- Water needs may differ from silver dichondra, so the app should not fully merge their care logic.
- It should still be treated as drainage-sensitive in containers.

#### Risks to monitor
- Weak coverage
- Patchy growth
- Overwatering in poorly drained pots

#### App logic
- Separate green and silver dichondra records and assessments.
- Compare rate of spread / density over time.

#### AI follow-up prompts
- Is the center healthy while edges thin, or the reverse?
- How often is this planter watered?
- Has the growth recently slowed?

### 9.8 Brachychiton populneus
#### Care summary
- Israeli sources describe it as suitable to local climate, drought-tolerant, and appropriate for full sun.
- For pot culture, local guidance emphasizes a large pot, airy/light potting mix, and strong drainage.
- Although regular watering can support faster growth in warm periods, this species should still be biased toward avoiding chronic overwatering in container conditions.

#### Risks to monitor
- Overwatering / chronically wet root zone
- Damp trunk base in a pot
- Misinterpreting stress as “needs more water” without checking drainage

#### App logic
- Add a persistent caution: **avoid frequent unnecessary watering**.
- Tree watering recommendations must be more conservative than the planter species.
- If leaves appear stressed, first ask about pot drainage and how long the medium stays wet.

#### AI follow-up prompts
- How long does the soil stay wet after watering?
- Is the trunk base staying damp?
- Did the stress begin after watering or after a long dry period?

---

## 10. AI Agent Requirements
### 10.1 Role
The AI agent acts as a cautious plant assistant for this exact balcony.

### 10.2 Rules
- Separate **observation** from **interpretation**.
- Prefer asking follow-up questions over guessing.
- Never claim disease certainty from a weak photo.
- Ask for better images when image quality is poor.
- Use prior photos when available.
- Respect plant-specific logic.
- Support Hebrew conversation.

### 10.3 Output shape
Each analysis should include:
- observed signs
- likely interpretation(s)
- confidence level
- missing information needed
- follow-up questions
- suggested next action
- uncertainty note

### 10.4 Example response policy
Good output:
- “Leaves on the Thunbergia appear more drooped than in last week’s image.”
- “This may indicate moisture stress or heat stress.”
- “Confidence is medium-low from image alone.”
- “Please tell me whether this planter was watered today and whether the soil is still moist below the surface.”

Bad output:
- “This is definitely fungal disease.”
- “This plant needs more water” without checking the species, pot, drainage, and recent watering.

---

## 11. Notifications and Alerts
### MVP alerts
- watering overdue
- heat-sensitive plants need checking
- repeated drooping pattern
- possible overwatering warning for Brachychiton
- toxicity reminder for dog safety
- missing daily photo reminder

---

## 12. Status Labels
Suggested labels:
- Healthy
- Needs observation
- Mild stress suspected
- Heat stress suspected
- Watering concern
- Possible pest/disease concern
- Uncertain / needs better photo

---

## 13. Suggested Technical Scope
This product should be built as a real web app with frontend, backend, database, and object storage.

### Frontend
- Responsive web app
- Mobile-first UX
- Hebrew + RTL support
- Fast photo upload flow

### Backend
- REST API for app actions
- Background job execution for AI image analysis
- Persistent logging of photos, answers, and AI outputs

### Storage
- Structured relational database for app data
- Object storage for original photos and thumbnails

---

## 14. Data Model (MVP)
### Plant
- id
- name
- species
- planter_id
- position_index
- display_name_he
- display_name_en
- notes
- toxicity_warning
- care_profile_id
- active
- sun_tolerance
- heat_sensitivity
- watering_style
- ai_monitoring_rules
- planted_at (nullable date — when the plant was bought/planted; used for AI age context and timeline start)

### Planter
- id
- name
- order_index
- location_description
- notes

### DailyLog
- id
- date
- summary
- user_notes
- temperature_context
- completion_status
- created_at

### PhotoEntry
- id
- daily_log_id
- plant_id (nullable)
- planter_id (nullable)
- image_url
- thumbnail_url
- storage_key
- mime_type
- capture_date
- view_type
- uploaded_at

### WateringEvent
- id
- date
- plant_id (nullable)
- planter_id (nullable)
- watered
- until_runoff
- notes

### AIAnalysis
- id
- photo_entry_id
- plant_id (nullable)
- planter_id (nullable)
- observed_signs
- suspected_issues
- confidence_score
- follow_up_questions
- final_assessment
- recommended_actions
- uncertainty_note
- requires_followup
- raw_response
- created_at

### CareProfile
- id
- plant_species
- light_notes
- watering_notes
- heat_notes
- risk_notes
- followup_question_templates
- safe_action_templates
- source_version

---

## 15. Build Status

The following features have been built and are in the current codebase:

- auth (JWT backend — frontend login UX still in progress, see M0)
- dashboard (live balcony data)
- balcony map
- plant / planter pages
- photo upload + storage (MinIO)
- photo history
- daily logs
- watering logs
- async AI analysis (ollama/gemma4, claude, gemini adapters)
- Hebrew + RTL UI

Still in progress — see `docs/superpowers/specs/2026-04-07-product-roadmap-design.md` for the full roadmap:

- M0: frontend auth UX, backdating, historical entry, settings wiring
- M1: smooth daily check-in loop, AI follow-up wiring, plant progress tracking
- M2: photo comparison, plant-specific prompts, health scores, alerts
- M3: per-plant chat, rich knowledge base, persistent plant notes

Permanently out of scope:
- advanced weather automation
- push notifications
- multi-user collaboration
- social/community features
- plant marketplace or e-commerce

---

## 16. Builder Notes for Coding Agent
Build this as a **mobile-first responsive SPA with a proper backend and persistent storage**.

Priorities:
1. Correct balcony map and plant hierarchy
2. Reliable upload + storage
3. Clean logs and history
4. AI analysis flow with follow-up questions
5. Hebrew UI + RTL support

Critical rule:
> The AI assistant must separate observation from interpretation, must ask follow-up questions when context is missing, and must not invent diagnoses or treatment certainty from images alone.

---

## 17. Source Notes Used for Localized Care Guidance
This section is for product/reference use and gives the coding agent traceability for why some care notes exist.

### Israeli / local-facing sources consulted
- Organi-Co — Nasturtium / כובע הנזיר growing guide
- Neta Plants — Spider plant / ירקה care guide
- Organi-Co — Myrtle / הדס growing guide
- i-Garden — Chrysanthemum maintenance and deadheading notes
- Plants4U — White chrysanthemum basic light guidance
- Organi-Co — Black-Eyed Susan Vine / סוזי שחורת העין growing guide
- Rootine — Silver dichondra care guide
- Organi-Co — Silver dichondra growing guide
- Plants4U — Green dichondra retail care notes
- Organi-Co — Brachychiton growing guide
- KKL / Sima landscape references for Brachychiton populneus in Israel

### General / non-Israeli validation sources consulted earlier
- NC State Extension
- Colorado State PlantTalk
- University of Wisconsin Extension
- ASPCA pet toxicity reference

