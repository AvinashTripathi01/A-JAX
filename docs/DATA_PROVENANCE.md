# Data provenance and licensing

The supplied catalog's 873 records were matched field-for-field against corresponding records in [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), which advertises an [Unlicense dedication](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md) and identifies [wrkout/exercises.json](https://github.com/wrkout/exercises.json) as its upstream.

The public candidate contains only structured metadata: stable IDs, names, primary/secondary muscle labels, equipment, level, category, mechanic and force. Null values and source overlaps are preserved. Primary classification takes precedence in discovery and analytics when repeated as secondary. Source classifications are not an independent biomechanical assessment.

At the private export boundary, the original catalog and the metadata were checked against the previously audited SHA-256 values, and their complete metadata projection was compared. Public regression tests pin the exact reviewed metadata digest and verify field boundaries, uniqueness and record count without shipping the original source file. The manifest retains the original source digest for provenance, not original instruction contents.

Reviewed metadata SHA-256: `78fb25eb7a90173132f7bb08c1b2d9f47c181a1ccf2e3f76eb49d130c74dde3c`.

The upstream contribution notes acknowledge that exercise photographs were collected online without copyright ownership. Instruction provenance is unresolved. Neither instructions, image references nor exercise photographs are included in this export. A repository-level dedication does not establish rights to third-party material. Metadata redistribution remains subject to final rights review.

MuscleMap assets/core/react 1.1.0 and React/React DOM declare MIT; Manrope declares SIL OFL 1.1. Their installed license texts are retained in `frontend/public/third-party-notices.txt`. See `docs/verification/third-party-inventory.json` for recorded package declarations; this is not a comprehensive legal opinion. The A-JAX MIT license applies only to project-owned code/documentation, not automatically to third-party material.
