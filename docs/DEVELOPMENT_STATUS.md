# Verification status

V1 includes the anatomy explorer, persistent workout builder, execution/history, descriptive muscle intelligence, overview, body tracking and preferences/data ownership.

At the verified private source checkpoint, the developer's local terminal reported 68 backend tests, 17 JavaScript tests, both anatomy geometry checks and 13 Chromium end-to-end tests passing, alongside formatting, TypeScript and Vite production build. The source checkpoint's known-advisory scans reported no vulnerabilities at their recorded audit date; lock hashes and tool information are retained in `verification/dependency-audits.json`.

This clean export deliberately excludes the original instruction-bearing catalog, obsolete application and private Git history. One catalog regression test has been adapted to verify the pinned metadata snapshot; full source-to-metadata projection equality was checked at export. The remaining source tests are retained. The exported candidate must be tested independently before publication. No claim is made that these 98 tests have run on the new candidate, or that remote GitHub Actions has executed.

Browser verification of the source checkpoint used Chromium. Manual screen-reader, physical-device, Firefox, Safari and other operating-system coverage remain unverified. No public deployment or production-readiness claim is made.
