# V1 release assessment

This is a local single-user fitness application, not a public service. The clean public distribution is derived from the locally verified V1 source, with an explicit export allowlist and a reviewed metadata-only catalog. The owner confirmed rights and approved the MIT license and metadata-only scope. Independent content review, clean-candidate verification and public repository publication were completed. This is not a definitive third-party legal clearance.

- Local API host/origin protections are not authentication. There is no authentication, encryption at rest, cloud sync or collaborative conflict handling; concurrent edits are last-write-wins.
- Browser drafts are origin-specific and unsaved changes may be lost if browser storage is unavailable or cleared.
- JSON export is supported, but JSON import UI is not. SQLite backups are the supported restoration route.
- Chromium and automated accessibility checks do not establish full accessibility or cross-browser compatibility.
- Known-advisory audit results are dated evidence, not a blanket security guarantee.
- Exercise metadata is not instructional coaching; no images or instructions are distributed.
- Training analytics are descriptive records, not physiological estimates or medical advice.
- Programs/challenges, nutrition and combined insights are out of scope for V1.

See DATA_PROVENANCE.md and DEVELOPMENT_STATUS.md. The public repository has fresh history and excludes private fitness records and the obsolete Streamlit runtime. [Initial remote CI](https://github.com/AvinashTripathi01/A-JAX/actions/runs/46270639268) passed. Public service deployment remains unauthorized and unverified.
