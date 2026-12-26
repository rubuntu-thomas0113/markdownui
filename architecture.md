# Architecture & Design

## Product and design

Vault Reader displays existing Markdown notes from an Obsidian/agent workflow. Preserve the established quiet navy, neutral paper, and muted saffron workspace. The root route is a dashboard, not a full-height file sidebar: it provides search, date-oriented grouping, sort controls, responsive note cards, summary metrics, and a load-more boundary suitable for 100+ records. `/note?note=...` is a focused reader with compact dashboard navigation, readable note typography, contained research-table overflow, source view, light/dark mode, generated outline, and metadata inspection. Do not fabricate a connected vault, real sync state, additional research, or authoritative meaning from demo dates.

## Atomic Design boundaries

UI composition follows Atomic Design under `components/atomic`:

- **Atoms** are single-purpose visual primitives such as `VaultMark`, `StatusBadge`, and `ThemeToggle`. They do not fetch records or decide page layout.
- **Molecules** combine atoms into reusable controls or small units such as `DashboardHeader`, `DashboardToolbar`, and `CollectionStat`.
- **Organisms** represent meaningful feature sections such as `NoteCard` and `NoteDateSection`. They receive typed data and callbacks rather than owning repository fetches.
- **Templates** own page shells and responsive layout, currently `DashboardTemplate`; future reader-shell changes belong here rather than inside route files.
- **Pages/routes** (`app/page.tsx` and `app/note/page.tsx`) only select the feature entry point. Feature components own state orchestration, while repository and content services remain outside the visual hierarchy.

New UI should prefer composing an existing lower-level component over adding another page-specific MUI block. Data hooks and domain formatting stay in feature/lib code so Atomic components remain reusable and testable.

Framer Motion is used for low-amplitude feedback only: dashboard section/card entry, card hover lift, and focused-reader view transitions. Motion must not change note meaning or obscure Markdown reading, and animated components use reduced-motion detection so users who prefer less motion receive immediate, stable layouts.

## Mock repository boundary

public/mock/notes.json is a JSON array modeling records that a future Atlas API would return. Its numeric and ISO-string values are JSON-compatible. Preserve the supplied GraphQL record exactly after constructor conversion. The second record refers to the exact previously attached Nvidia note; its other metadata is explicitly demo metadata. public/mock/storage-map.json maps storage.publicId to a same-origin Markdown URL and a content-kind annotation. The GraphQL document points to a visibly labeled placeholder because its real file was not provided. Do not replace the original storage.secureUrl with a fake HTTP address inside the supplied record.

lib/notes.ts exports NoteDocument and the typed repository functions fetchNotes(options?) and fetchNoteContent(document, options?). Request options accept AbortSignal and an optional fetch implementation for isolated tests. fetchNotes requests /mock/notes.json, validates records and unique filenames, and returns all records without hardcoded UI entries or hidden status filtering. fetchNoteContent resolves file:// URLs using the explicit mock storage map; HTTP(S) and safe root-relative paths can be fetched directly. It returns { content, resolvedUrl, isMock, contentKind }, where contentKind is attachment, placeholder, or remote. Errors include actionable missing-mapping, failed-fetch, and malformed-response messages. Do not interpret contentHash as a signature or validate supplied demo hashes against replacement content.

## UI state and data flow

app/page.tsx renders a client dashboard that fetches the complete metadata collection once on mount (and on retry/reload), derives search/sort/date groups locally, and progressively reveals records with a load-more control. The dashboard never renders the full collection in a permanent navigation rail. `app/note/page.tsx` renders the client NoteWorkspace, which fetches the collection once on mount, selects a record from `?note=filename`, and separately fetches its Markdown content. Store metadata-list state separately from selected content state. Use AbortController plus a request-identity guard for selection changes and browser-local file loading, so stale responses never change the current document. Local file selection remains browser-only and does not write to any repository. Use the encoded query parameter and popstate handling for back/forward; preserve other query parameters and do not leak internal origin URLs. If the query is absent, prefer the existing Nvidia note for continuity, otherwise select the first available record. Unknown requested filenames show an explicit not-found state rather than rendering an unrelated note.

Dashboard search filters by filename, source path, tags, and status without fetching Markdown. Updated/created/modified sort choices feed Today/This week/Earlier date sections. Reading, Markdown, and Record tabs reflect a single current selection; Record shows the actual JSON document plus the explicitly resolved demo URL/content kind. File source paths and file:// URLs are displayed as inert metadata, not working filesystem links. Record state must never claim one file is open while another file's text remains visible during a load or error.

## Renderer

components/markdown remains independent of the repository and workspace. lib/markdown.ts supplies collision-safe Unicode heading ids shared by rendering and outline parsing. Existing renderer regressions cover exact fixture fidelity, tasks, callouts, safe HTML handling, highlighted code and source-aware copying. No raw HTML execution is enabled. Full Obsidian wikilink/embed resolution remains out of scope.

## Runtime and verification

Use Next.js static export to out; JSON and Markdown are public static fixtures fetched over relative URLs in both Preview and publication. Backend resources stay disabled. `.next-dev` separates development artifacts from production builds. Maintain `public/manus-routes.json` with `/` and `/note`; selected notes use query parameters rather than invented dynamic server routes. Add persistent repository tests, run existing renderer tests, TypeScript and production build, then verify dashboard search/sort/grouping/load-more behavior, encoded selection, reader back navigation, metadata/source fidelity, not-found/error behavior, mobile layout, and no stale-content mismatch. Save the finished change to the managed canonical main branch without publishing.
