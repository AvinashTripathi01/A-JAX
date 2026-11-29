# V1 release assessment — clean candidate

This is a local single-user fitness application, not a public service. The clean distribution candidate is derived from the locally verified V1 source, with an explicit export allowlist and a reviewed metadata-only catalog. Publication remains pending independent content review, confirmation of rights and clean-candidate verification.

- Local API host/origin protections are not authentication. There is no authentication, encryption at rest, cloud sync or collaborative conflict handling; concurrent edits are last-write-wins.
- Browser drafts are origin-specific and unsaved changes may be lost if browser storage is unavailable or cleared.
- JSON export is supported, but JSON import UI is not. SQLite backups are the supported restoration route.
- Chromium and automated accessibility checks do not establish full accessibility or cross-browser compatibility.
- Known-advisory audit results are dated evidence, not a blanket security guarantee.
- Exercise metadata is not instructional coaching; no images or instructions are distributed.
- Training analytics are descriptive records, not physiological estimates or medical advice.
- Programs/challenges, nutrition and combined insights are out of scope for V1.

See DATA_PROVENANCE.md and DEVELOPMENT_STATUS.md. The public candidate has no original Git history, private fitness records or obsolete Streamlit runtime. Remote CI and public deployment have not been verified or authorized.
