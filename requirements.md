# Requirements

## Purpose

Read existing Markdown research and notes created by Claude Code, Hermes, or other agents in an Obsidian vault. Keep the note content source-faithful and independent of the reading UI. This is not a blog template, a finance dashboard, or a connected vault integration.

## Mock metadata repository

Use a real JSON file as the current substitute for a MongoDB Atlas fetch. Store a collection of records in public/mock/notes.json and load it asynchronously with fetch. Each record follows the supplied shape: filename, numeric __v, ISO-string createdAt/updatedAt/publishedAt, file size/extension/contentHash/modifiedAt, source.path, status, tags, and storage provider/publicId/secureUrl/format. Convert Mongo shell NumberInt and ISODate expressions to ordinary JSON numbers and ISO strings; do not put executable shell constructors into JSON.

Preserve the provided graphql-ai-update.md record's values. Its actual Markdown was not attached, so the associated demo Markdown must explicitly identify itself as a placeholder, never invented agent research presented as the real file. Include the previously supplied Nvidia note as a second record with clearly demo-generated metadata. Preserve that note byte-for-byte. The UI lists all records from the collection rather than hardcoding files; expose their status and make the collection searchable without silently hiding non-published records.

## Information architecture

- `/` is the dashboard and collection browsing surface.
- `/note?note=<filename>` is the focused reader for one record. The filename is URL-encoded and remains stable across reloads and browser history.
- The dashboard must not render the complete collection in a permanently visible left sidebar. A 100+ note collection is browsed in the main content area with search, sorting, date-oriented grouping, and progressive disclosure.
- The focused reader must not retain the full collection rail. It provides a compact back-to-dashboard link, the current filename, Reading/Markdown/Record tabs, outline, retry/error states, local browser-file opening, and dark mode.

## Component architecture

Build the Next.js UI using Atomic Design boundaries: reusable atoms, composed molecules, feature organisms, and page templates. Keep route files thin, keep data fetching in hooks/repository services, and pass typed data into visual components. Do not duplicate shared brand, status, toolbar, or card UI inside individual pages.

Use Framer Motion for restrained UI feedback only. Respect `prefers-reduced-motion`, keep transitions short and non-blocking, and never animate the Markdown content in a way that harms reading or changes source fidelity.

## Dashboard browsing

- Fetch metadata independently from Markdown content.
- Show collection summary metrics such as total records, published records, and latest update.
- Search filename, source path, status, and tags.
- Sort by updated, created, or modified date, with newest-first as the default.
- Organize results into date-oriented sections such as Today, This week, and Earlier, while retaining the exact date on every card/row.
- Use a responsive card/list presentation in the main content area, not a full-height navigation rail.
- Implement progressive disclosure with a visible page-size/load-more boundary so the same UI remains usable for 100+ records.
- Selecting a record navigates to the focused reader with the exact encoded filename in the query string.

## Metadata-to-content loading

Selecting a record loads its Markdown from storage.secureUrl through a separate content-loading service and passes the resulting string to MarkdownRenderer. The provided file:// URL points to the user's machine, not the cloud browser or this sandbox. Keep that original URL and source.path as metadata, but explicitly map local storage.publicId values to bundled same-origin demo Markdown URLs through public/mock/storage-map.json. Do not claim to fetch the real user filesystem or Atlas. HTTP(S) or same-origin Markdown URLs may be fetched directly; reject unsupported schemes and report inaccessible URLs instead of silently substituting unrelated content.

## Reading workflow

Continue the quiet responsive vault-style workspace, light/dark support, Reading and raw Markdown views, dynamic outline, original download, and browser-local file opening. Add a collection sidebar, responsive mobile selection, clear loading/error/empty states, retry, and metadata inspection. The selected record, fetched content, outline, status, and metadata must agree. Prevent slow earlier requests from replacing newer selections. Switching to a local file cancels collection content loading; returning to the collection restores a real record. A selected collection record has a stable URL query parameter so it can be reopened and browser history works.

## Fidelity and renderer

Keep `<MarkdownRenderer content={markdown} />` reusable and unaware of data fetching. Preserve standard/GFM text, headings, emphasis, quotes, task/nested/ordered lists, tables, links, code, images, and dividers. Preserve the Nvidia note's original figures, title, paths, and structure; mark its figures as sample, not verified/live data. Obsidian-specific wikilink/embed resolution and full frontmatter support remain outside this task.

## Constraints and verification

No real MongoDB Atlas, Cloudinary, credentials, authentication, vault syncing, trading functionality, or managed backend resource is needed for this stage. Continue using Next.js App Router, TypeScript, MUI/Emotion, and the established Markdown pipeline. Keep metadata fetching, content fetching, and rendering separately replaceable for later integration. Add persistent service tests for valid/invalid JSON, URL resolution, failed/missing content, and cancellation; retain renderer regressions. Run typecheck, tests, static build, and targeted UI checks for multi-note selection and source/metadata consistency. Keep this version unpublished unless asked to publish.
