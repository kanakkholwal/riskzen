# RiskZen demo video

`node slides.mjs <chrome>` renders the slides; `node capture2.mjs <chrome>` records the real app at http://localhost:5173 (read-only, non-GET API calls blocked).
`node assemble2.mjs` builds out/riskzen-demo.mp4 (about 2:57). Chrome path: `npx hyperframes browser path`.
Earlier cuts: out/riskzen-demo-v1.mp4 (animated, `pnpm render`) and out/riskzen-demo-v2.mp4 (66s, capture.mjs + assemble.mjs).
Voiceover script with timestamps: voiceover.md.
