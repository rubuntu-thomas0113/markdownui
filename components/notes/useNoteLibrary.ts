'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchNotes, fetchNoteContent, type NoteDocument, type NoteContent } from '@/lib/notes';

type Status = 'idle' | 'loading' | 'ready' | 'error';
type Selection = { kind: 'record' | 'local'; filename: string };
type ContentState = { key: string; status: Status; data: NoteContent | null; error: string };
type CatalogState = { status: Status; records: NoteDocument[]; error: string };
const emptyContent: ContentState = { key: '', status: 'idle', data: null, error: '' };

function selectionKey(selection: Selection) {
  return `${selection.kind}:${selection.filename}`;
}

function defaultFilename(records: NoteDocument[]) {
  return records.find((record) => record.filename.endsWith('/nvidia-stock-info.md'))?.filename || records[0]?.filename || '';
}

function updateSelectionUrl(filename: string | null, replace = false) {
  const url = new URL(window.location.href);
  if (filename) url.searchParams.set('note', filename);
  else url.searchParams.delete('note');
  url.hash = '';
  const relative = `${url.pathname}${url.search}`;
  if (replace) window.history.replaceState(null, '', relative);
  else window.history.pushState(null, '', relative);
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The note could not be loaded.';
}

export function useNoteLibrary() {
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading', records: [], error: '' });
  const [selection, setSelection] = useState<Selection>({ kind: 'record', filename: '' });
  const [contentState, setContentState] = useState<ContentState>(emptyContent);
  const [listRevision, setListRevision] = useState(0);
  const [contentRevision, setContentRevision] = useState(0);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const contentRequest = useRef(0);
  const contentController = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      contentRequest.current += 1;
      contentController.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setCatalog({ status: 'loading', records: [], error: '' });
    fetchNotes({ signal: controller.signal }).then((records) => {
      if (controller.signal.aborted) return;
      setCatalog({ status: 'ready', records, error: '' });
      if (selectionRef.current.kind === 'local') return;
      const requested = new URL(window.location.href).searchParams.get('note');
      const filename = requested || selectionRef.current.filename || defaultFilename(records);
      setSelection({ kind: 'record', filename });
      if (!requested && filename) updateSelectionUrl(filename, true);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setCatalog({ status: 'error', records: [], error: errorMessage(error) });
    });
    return () => controller.abort();
  }, [listRevision]);

  const selectedRecord = selection.kind === 'record'
    ? catalog.records.find((record) => record.filename === selection.filename) || null
    : null;

  useEffect(() => {
    if (selection.kind === 'local') return;
    contentController.current?.abort();
    const request = ++contentRequest.current;
    if (!selectedRecord) {
      setContentState(emptyContent);
      return;
    }
    const controller = new AbortController();
    contentController.current = controller;
    const key = selectionKey(selection);
    setContentState({ key, status: 'loading', data: null, error: '' });
    fetchNoteContent(selectedRecord, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted && request === contentRequest.current && mounted.current) {
        setContentState({ key, status: 'ready', data, error: '' });
      }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted && request === contentRequest.current && mounted.current) {
        setContentState({ key, status: 'error', data: null, error: errorMessage(error) });
      }
    });
    return () => controller.abort();
  }, [selectedRecord, selection.kind, selection.filename, contentRevision]);

  useEffect(() => {
    const onHistoryChange = () => {
      const requested = new URL(window.location.href).searchParams.get('note');
      const filename = requested || defaultFilename(catalog.records);
      if (selectionRef.current.kind === 'record' && selectionRef.current.filename === filename) return;
      contentController.current?.abort();
      contentRequest.current += 1;
      setSelection({ kind: 'record', filename });
    };
    window.addEventListener('popstate', onHistoryChange);
    return () => window.removeEventListener('popstate', onHistoryChange);
  }, [catalog.records]);

  const selectRecord = useCallback((filename: string) => {
    if (selectionRef.current.kind === 'record' && selectionRef.current.filename === filename) {
      setContentRevision((revision) => revision + 1);
      return;
    }
    contentController.current?.abort();
    contentRequest.current += 1;
    setSelection({ kind: 'record', filename });
    updateSelectionUrl(filename);
  }, []);

  const openLocalFile = useCallback(async (file: File) => {
    contentController.current?.abort();
    const request = ++contentRequest.current;
    const localSelection: Selection = { kind: 'local', filename: file.name };
    const key = selectionKey(localSelection);
    setSelection(localSelection);
    setContentState({ key, status: 'loading', data: null, error: '' });
    updateSelectionUrl(null);
    try {
      const content = await file.text();
      if (request === contentRequest.current && mounted.current) {
        setContentState({ key, status: 'ready', error: '', data: { content, resolvedUrl: '', isMock: false, contentKind: 'remote' } });
      }
    } catch {
      if (request === contentRequest.current && mounted.current) {
        setContentState({ key, status: 'error', data: null, error: 'This local file could not be read. Choose it again or select a library note.' });
      }
    }
  }, []);

  // Gate data by the selection key even before the effect has started its new fetch.
  const currentContent = contentState.key === selectionKey(selection)
    ? contentState
    : { ...emptyContent, status: (selectedRecord || selection.kind === 'local' ? 'loading' : 'idle') as Status };

  return {
    catalog,
    selection,
    selectedRecord,
    currentContent,
    selectRecord,
    openLocalFile,
    reloadList: () => setListRevision((revision) => revision + 1),
    retryContent: () => setContentRevision((revision) => revision + 1),
  };
}
