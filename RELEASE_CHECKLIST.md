# Public beta release checklist

This checklist tracks release work. A checked item should mean it was actually completed and verified, not merely planned.

## Repository and engineering
- [ ] Review and merge the launch-preparation pull request.
- [ ] Confirm GitHub Actions typecheck, unit tests, and production build pass on the merge commit.
- [ ] Run the production build locally and inspect the built site.
- [ ] Review dependencies and remove packages that are confirmed unused; do not remove dependencies based on package names alone.
- [ ] Add a real linter only if configured and verified; do not label TypeScript checking as ESLint.
- [ ] Confirm no secrets, private keys, or personal data are committed.

## Product QA
- [ ] Test Clock, Timer, Stopwatch, Focus, and Screensaver.
- [ ] Test all built-in themes and Custom theme in light and dark appearance.
- [ ] Test keyboard navigation, focus restoration, reduced motion, and screen-reader labels.
- [ ] Test responsive layouts on a real phone and tablet.
- [ ] Test fullscreen, Wake Lock, refresh persistence, and browser-tab backgrounding in supported browsers.
- [ ] Verify timer completion sounds and notifications behave only after permitted user interaction.

## PWA and deployment
- [ ] Verify manifest and icons on Chromium desktop and Android.
- [ ] Test offline launch after the first successful visit.
- [ ] Test service-worker updates and recovery after a failed deployment.
- [ ] Deploy a preview build and check all routes and assets over HTTPS.
- [ ] Confirm the final free subdomain is available and record the production URL.
- [ ] Add the production URL to the README and social metadata.

## Trust and user feedback
- [ ] Review and publish the privacy policy for the actual deployed configuration.
- [ ] Add visible in-app Feedback and Privacy links.
- [ ] Confirm GitHub issue templates render and submissions work.
- [ ] Add a short help / browser support page.
- [ ] Add a clear AI-assisted / vibe-coded development disclosure.
- [ ] Decide on a licence before inviting contributions or reuse.

## Launch
- [ ] Run a small private beta and collect actionable feedback.
- [ ] Fix launch-blocking bugs.
- [ ] Publish a tagged release and changelog.
- [ ] Announce the public URL only after production smoke tests pass.
- [ ] Revisit ads or donations only after checking provider terms, age requirements, and privacy implications.
