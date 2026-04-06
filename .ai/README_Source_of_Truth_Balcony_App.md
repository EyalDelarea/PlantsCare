# Balcony Plant App — Source of Truth

This folder contains the core planning documents for the balcony plant dashboard.

## Files
- `PRD_Balcony_Plants_Dashboard.md` — product requirements, balcony mapping, plant-care logic, AI behavior, and MVP scope
- `ARCHITECTURE_Balcony_Plants_Dashboard.md` — recommended technical architecture, module breakdown, storage model, and implementation order
- `SUCCESS_CRITERIA.md` — machine-verifiable done criteria; agent must validate all sections before declaring work complete

## Intended use by coding agents
A coding agent should:
1. Read the PRD first.
2. Read the architecture document second.
3. Preserve the exact balcony hierarchy and plant order.
4. Keep the UI Hebrew-friendly with RTL support.
5. Implement AI analysis as cautious, question-driven assistance rather than overconfident diagnosis.
6. Build for desktop and mobile with persistent photo storage and structured logs.

## Key non-negotiables
- The balcony layout is real and must be preserved exactly.
- Plant-specific logic matters.
- Photo history and storage are mandatory.
- Hebrew UI and RTL are mandatory.
- AI must separate observation from interpretation.
- If uncertain, the AI must ask follow-up questions instead of guessing.

