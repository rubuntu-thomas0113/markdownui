# GraphQL AI update

> **Placeholder — the real Markdown was not attached.** This is a brief demo document, not the supplied note's original content or GraphQL research. The supplied MongoDB metadata is preserved unchanged, including its original local file URL.

## Demo loading pipeline

The reader fetches the document list from `/mock/notes.json`, then resolves this record's `storage.publicId` through `/mock/storage-map.json`. That explicit demo mapping loads this bundled placeholder instead of attempting to access the user's `file://` URL or local filesystem. No MongoDB, Cloudinary, or vault connection is made.

The mapping identifies this content as `placeholder` so the interface can distinguish it from an attached note. The supplied file size and content hash describe the original metadata only; they do **not** describe or verify this placeholder.
