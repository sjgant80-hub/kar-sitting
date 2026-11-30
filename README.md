# Kar Sitting

**Live: https://sjgant80-hub.github.io/kar-sitting/**

Several AI models of different makers answer the same questions blind. A fact is accepted only when every one agrees **and** a computer check confirms it. A value is never decided by the machine: it goes to the owner, who decides and writes down why.

- `sitting.mjs`: the three rules. `sitting.test.mjs`: 43 checks. witness v0.2: 31/31, nothing excused.
- `questions.mjs`: the questions; every fact carries its own check.
- `sit.mjs`: holds a sitting (Ollama, temperature 0, seed 7). `node sit.mjs --recheck sittings/sitting-1.json` re-derives every decision with no model.
- `sittings/frontier-draft.json`: the frontier seat's answers, sealed and pushed (c8952e5) before any local model was asked.

MIT · Simon Gant · Supplier: AI Native Solutions
