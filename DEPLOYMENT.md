# Deployment — Cloudflare Pages

Flippy Clock is a static Vite application. Cloudflare Pages can host it on a free `*.pages.dev` address and deploy new commits from GitHub automatically.

## Recommended setup

1. Sign in to Cloudflare and open **Workers & Pages**.
2. Choose **Create application** → **Pages** → **Connect to Git**.
3. Connect GitHub and grant the Cloudflare GitHub App access only to the `adhyu8/FLIPPY-CLOCK` repository.
4. Select `adhyu8/FLIPPY-CLOCK`.
5. Set the project name to `flippy-clock` if available.
6. Use these build settings:

   | Setting | Value |
   | --- | --- |
   | Production branch | `main` |
   | Framework preset | React (Vite), or None |
   | Root directory | `/` (repository root) |
   | Build command | `bun install --frozen-lockfile && bun run build` |
   | Build output directory | `dist` |

7. Add the build environment variables:
   - `SKIP_DEPENDENCY_INSTALL=1` — lets the build command perform the locked install itself.
   - `BUN_VERSION=1.4.4` — keeps the build Bun version aligned with the current Pages build image default.
8. Save and deploy. Cloudflare will provide a URL under `pages.dev`.
9. Keep `main` as the production branch. Pull request branches can be used for preview deployments.
10. Test the deployed URL over HTTPS before announcing it.

## Important

- Do not add API keys or secrets for this static app unless a future feature genuinely needs them.
- Do not enable analytics, ads, or donation embeds without updating the privacy policy and reviewing provider requirements.
- The free `pages.dev` subdomain is sufficient for the first public release; a paid custom domain is not required.
- The repository's GitHub Actions workflow checks typechecking, tests, and the production build. Cloudflare Pages separately builds and hosts the website.
- After deployment, update the production URL in the README and verify the service worker, offline fallback, install behaviour, fullscreen, and Wake Lock on real devices.

## Documentation

- [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/)
- [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Cloudflare Pages build image and Bun versions](https://developers.cloudflare.com/pages/configuration/build-image/)
