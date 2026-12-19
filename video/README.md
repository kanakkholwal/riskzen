# RiskZen demo video

`pnpm install` then `pnpm render` writes `out/riskzen-demo.mp4` (HyperFrames, 1920x1080, 30fps, about 80s).
Scenes are built in `scenes.js` from real session data; motion is one GSAP timeline in `timeline.js`.
Check stills without a server: `npx hyperframes snapshot . --at 10,30,45 --no-end`.
Voiceover script with timestamps: `voiceover.md`.
