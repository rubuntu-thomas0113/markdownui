'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Alert, Box, Button, Chip, CircularProgress, Divider, IconButton,
  Link, Skeleton, Stack, Tab, Tabs, Tooltip, Typography,
} from '@mui/material';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DataObjectRoundedIcon from '@mui/icons-material/DataObjectRounded';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import StorageRoundedIcon from '@mui/icons-material/StorageRounded';
import { useColorMode } from '@/components/Providers';
import { MarkdownRenderer } from '@/components/markdown/MarkdownRenderer';
import { getNoteOutline } from '@/lib/markdown';
import { useNoteLibrary } from './useNoteLibrary';
import { NoteRecord } from './NoteRecord';

type View = 'reading' | 'source' | 'record';

export function NoteWorkspace() {
  const library = useNoteLibrary();
  const { catalog, selection, selectedRecord, currentContent } = library;
  const [view, setView] = useState<View>('reading');
  const [fileError, setFileError] = useState('');
  const [activeHeading, setActiveHeading] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const { mode, toggleMode } = useColorMode();
  const reduceMotion = useReducedMotion();
  const loaded = currentContent.status === 'ready' ? currentContent.data : null;
  const content = loaded?.content || '';
  const filename = selection.filename.split('/').pop() || 'Select a note';
  const isLocal = selection.kind === 'local';
  const headings = useMemo(() => getNoteOutline(content), [content]);
  const sections = headings.filter((heading) => heading.depth > 1);
  const outline = sections.length ? sections : headings;
  const wordCount = content.trim() ? content.trim().split(/\s+/u).length : 0;
  const loading = currentContent.status === 'loading' || (!isLocal && catalog.status === 'loading');

  useEffect(() => {
    setView('reading');
    setActiveHeading('');
    setFileError('');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [selection.kind, selection.filename]);

  useEffect(() => {
    if (view !== 'reading' || !content) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.find((entry) => entry.isIntersecting);
      if (visible) setActiveHeading(visible.target.id);
    }, { rootMargin: '-15% 0px -65% 0px' });
    document.querySelectorAll('article :is(h1,h2,h3,h4,h5,h6)[id]').forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [content, view]);

  const openFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(md|markdown|txt)$/i.test(file.name)) {
      setFileError('Choose a .md, .markdown, or .txt file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError('Choose a note smaller than 5 MB for this browser preview.');
      return;
    }
    setFileError('');
    await library.openLocalFile(file);
  };

  const downloadSource = () => {
    if (!loaded) return;
    const url = URL.createObjectURL(new Blob([loaded.content], { type: 'text/markdown;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const navigateToHeading = (id: string) => {
    setView('reading');
    setActiveHeading(id);
    const url = new URL(window.location.href);
    url.hash = id;
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
  };


  const outlineLinks = (
    <Stack component="nav" aria-label="Note outline" spacing={0.5}>
      {outline.map((heading) => (
        <Link
          key={heading.id}
          href={`#${heading.id}`}
          underline="none"
          aria-current={activeHeading === heading.id ? 'location' : undefined}
          onClick={(event) => { event.preventDefault(); navigateToHeading(heading.id); }}
          sx={{
            display: 'block', px: 1.25, py: .9, pl: heading.depth > 2 ? 2.5 : 1.25,
            fontSize: '.76rem', lineHeight: 1.55, borderLeft: '2px solid',
            borderColor: activeHeading === heading.id ? 'secondary.main' : 'transparent',
            color: activeHeading === heading.id ? 'text.primary' : 'text.secondary',
            fontWeight: activeHeading === heading.id ? 650 : 400,
            bgcolor: activeHeading === heading.id ? 'action.hover' : 'transparent',
            '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
          }}
        >{heading.text}</Link>
      ))}
      {!outline.length && <Typography variant="caption" color="text.secondary">Headings appear here after a note loads.</Typography>}
    </Stack>
  );

  const renderDocument = () => {
    if (!isLocal && catalog.status === 'loading') {
      return <Stack alignItems="center" spacing={2} sx={{ py: 10 }} role="status"><CircularProgress size={25} /><Typography variant="body2" color="text.secondary">Fetching note metadata from MongoDB Atlas…</Typography></Stack>;
    }
    if (!isLocal && catalog.status === 'error') {
      return <Alert severity="error" action={<Button size="small" onClick={library.reloadList}>Retry</Button>}>Could not load notes from MongoDB Atlas. {catalog.error}</Alert>;
    }
    if (!isLocal && !catalog.records.length) {
      return <Box sx={{ py: 7 }}><Typography variant="h6">The collection is empty</Typography><Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Add records to your MongoDB Atlas collection, then reload the library.</Typography></Box>;
    }
    if (!isLocal && !selectedRecord) {
      return <Alert severity="warning">Record not found: {selection.filename}. Choose one of the available notes in the library.</Alert>;
    }
    if (view === 'record') return <NoteRecord record={selectedRecord} loaded={loaded} />;
    if (loading) {
      return <Box role="status" aria-label="Loading Markdown"><Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Fetching {filename}…</Typography><Skeleton width="85%" height={48} /><Skeleton width="100%" /><Skeleton width="90%" /><Skeleton variant="rounded" height={180} sx={{ mt: 3 }} /></Box>;
    }
    if (currentContent.status === 'error') {
      return <Alert severity="error" action={!isLocal ? <Button size="small" onClick={library.retryContent}>Retry</Button> : undefined}>{currentContent.error}</Alert>;
    }
    if (!loaded) return <Typography color="text.secondary">Choose a note to read.</Typography>;
    if (view === 'source') {
      return <Box component="pre" aria-label="Original Markdown source" sx={{ m: 0, p: { xs: 2, md: 2.5 }, bgcolor: 'background.default', border: '1px solid', borderColor: 'divider', borderRadius: 1, fontFamily: 'var(--font-mono), monospace', fontSize: '.78rem', lineHeight: 1.9, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', tabSize: 2 }}>{content}</Box>;
    }
    return <Box component="article" aria-label={headings[0]?.text || filename}>{content.trim() ? <MarkdownRenderer content={content} /> : <Typography color="text.secondary">This Markdown file is empty. Switch to Markdown to inspect the source.</Typography>}</Box>;
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <input ref={fileInput} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" onChange={openFile} aria-label="Choose a local Markdown file" hidden />
      <Box component="header" sx={{ height: 66, px: { xs: 2, md: 3 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, bgcolor: 'background.paper', borderBottom: '1px solid', borderColor: 'divider', position: 'sticky', top: 0, zIndex: 20 }}>
        <Stack direction="row" alignItems="center" spacing={1.3}>
          <Box sx={{ bgcolor: '#263A59', color: '#F3CB79', width: 32, height: 32, borderRadius: '8px', display: 'grid', placeItems: 'center', flexShrink: 0 }}><MenuBookOutlinedIcon sx={{ fontSize: 19 }} /></Box>
          <Typography sx={{ fontSize: '.95rem', fontWeight: 750, letterSpacing: '-.035em', whiteSpace: 'nowrap' }}>Vault Reader</Typography>
          <Divider orientation="vertical" flexItem sx={{ mx: 1, display: { xs: 'none', sm: 'block' } }} />
          <Link href="/" underline="none" sx={{ display: 'flex', alignItems: 'center', gap: .45, fontSize: '.74rem', color: 'text.secondary' }}><ArrowBackRoundedIcon sx={{ fontSize: 16 }} /> Dashboard</Link>
        </Stack>
        <Stack direction="row" alignItems="center" spacing={.7}>

          <Button variant="outlined" size="small" startIcon={<UploadFileOutlinedIcon />} onClick={() => fileInput.current?.click()} sx={{ borderColor: 'divider', fontSize: '.74rem', px: { xs: 1, sm: 1.5 }, whiteSpace: 'nowrap' }}>Open file</Button>
          <Tooltip title={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}><IconButton onClick={toggleMode} aria-label={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} size="small" sx={{ color: 'text.secondary' }}>{mode === 'light' ? <DarkModeOutlinedIcon fontSize="small" /> : <LightModeOutlinedIcon fontSize="small" />}</IconButton></Tooltip>
        </Stack>
      </Box>


      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', minHeight: 'calc(100vh - 66px)', maxWidth: 1800, mx: 'auto' }}>
        <Box sx={{ minWidth: 0, bgcolor: 'background.paper' }}>
          <Box sx={{ borderBottom: '1px solid', borderColor: 'divider', px: { xs: 2, sm: 3.5, xl: 5 }, pt: 2.3 }}>
            <Stack direction="row" spacing={.7} alignItems="center" sx={{ color: 'text.secondary', minWidth: 0, mb: 1.5 }}>
              <Typography sx={{ fontSize: '.72rem', whiteSpace: 'nowrap' }}>{isLocal ? 'Local file' : 'Atlas collection'}</Typography>
              <ChevronRightRoundedIcon sx={{ fontSize: 16 }} />
              <Typography title={selection.filename} sx={{ fontSize: '.74rem', color: 'text.primary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 550 }}>{filename}</Typography>
            </Stack>
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={.5}>
              <Tabs value={view} onChange={(_, value: View) => setView(value)} aria-label="Note view" sx={{ minHeight: 43, '& .MuiTabs-indicator': { height: 2 }, '& .MuiTab-root': { minHeight: 43, minWidth: 0, px: { xs: 1, sm: 1.5 }, mr: .4, textTransform: 'none', fontSize: '.76rem', gap: .8 } }}>
                <Tab value="reading" label="Reading" icon={<MenuBookOutlinedIcon sx={{ fontSize: 16, display: { xs: 'none', sm: 'inline-block' } }} />} iconPosition="start" id="reading-tab" aria-controls="note-panel" />
                <Tab value="source" label="Markdown" icon={<DataObjectRoundedIcon sx={{ fontSize: 16, display: { xs: 'none', sm: 'inline-block' } }} />} iconPosition="start" id="source-tab" aria-controls="note-panel" />
                <Tab value="record" label="Record" icon={<StorageRoundedIcon sx={{ fontSize: 16, display: { xs: 'none', sm: 'inline-block' } }} />} iconPosition="start" id="record-tab" aria-controls="note-panel" />
              </Tabs>
              <Tooltip title="Download original Markdown"><span><IconButton onClick={downloadSource} disabled={!loaded} aria-label="Download original Markdown" size="small" sx={{ color: 'text.secondary' }}><DownloadOutlinedIcon sx={{ fontSize: 19 }} /></IconButton></span></Tooltip>
            </Stack>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1fr) 206px' }, alignItems: 'start' }}>
            <Box component="main" sx={{ minWidth: 0, px: { xs: 2.5, sm: 4, lg: 5, xl: 6 }, py: { xs: 3, sm: 4 }, maxWidth: 1100, width: '100%', mx: 'auto' }}>
              {fileError && <Alert severity="error" onClose={() => setFileError('')} sx={{ mb: 2 }}>{fileError}</Alert>}
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2.5, flexWrap: 'wrap', rowGap: 1 }}>
                <Chip label={isLocal ? 'LOCAL PREVIEW' : (selectedRecord?.storage.provider?.toUpperCase() || 'ATLAS')} size="small" sx={{ height: 22, bgcolor: 'action.hover', color: 'text.secondary', fontSize: '.59rem', fontWeight: 700, letterSpacing: '.08em', borderRadius: '4px' }} />
                {selectedRecord && <Typography sx={{ fontSize: '.63rem', fontWeight: 650, color: selectedRecord.status === 'PUBLISHED' ? 'success.main' : 'text.secondary' }}>{selectedRecord.status}</Typography>}
                {loaded && <Typography sx={{ fontSize: '.69rem', color: 'text.secondary' }}>· {wordCount.toLocaleString('en-US')} source words</Typography>}
              </Stack>
              {loaded?.contentKind === 'placeholder' && !isLocal && <Alert severity="warning" sx={{ mb: 3, fontSize: '.78rem' }}>Demo placeholder: your GraphQL metadata is preserved, but its original Markdown was not attached. This is not the actual research file.</Alert>}
              {loaded?.contentKind === 'attachment' && !isLocal && <Box role="note" sx={{ borderLeft: '2px solid', borderColor: 'secondary.main', pl: 1.5, mb: 3, color: 'text.secondary' }}><Typography sx={{ fontSize: '.73rem', lineHeight: 1.65 }}>Original attached note, loaded through a demo JSON record. Market figures are sample content, not verified or live data.</Typography></Box>}

              {loaded && view !== 'record' && <Box component="details" sx={{ display: { xs: 'block', lg: 'none' }, mb: 3, border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 1.3 }}><Box component="summary" sx={{ cursor: 'pointer', fontSize: '.76rem', fontWeight: 600, color: 'text.secondary' }}>In this note · {outline.length} sections</Box><Box sx={{ mt: 1 }}>{outlineLinks}</Box></Box>}
              <Box role="tabpanel" id="note-panel" aria-labelledby={`${view}-tab`} aria-busy={loading && view !== 'record'}><motion.div key={`${selection.kind}:${selection.filename}:${view}`} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .24, ease: 'easeOut' }}>{renderDocument()}</motion.div></Box>
              <Divider sx={{ mt: 5, mb: 2 }} />
              <Stack direction="row" justifyContent="space-between" spacing={2} sx={{ color: 'text.secondary' }}>
                <Typography sx={{ fontSize: '.66rem' }}>{isLocal ? 'Read in this browser only' : 'MongoDB Atlas → Cloudinary → Renderer'}</Typography>
                <Typography sx={{ fontSize: '.66rem', whiteSpace: 'nowrap' }}>{isLocal ? 'Local file' : 'Live backend API'}</Typography>
              </Stack>
            </Box>
            <Box component="aside" aria-label="Document navigation" sx={{ display: { xs: 'none', lg: 'block' }, position: 'sticky', top: 90, maxHeight: 'calc(100vh - 110px)', overflowY: 'auto', pt: 4.5, pr: 2.5, pl: 1, pb: 3 }}>
              <Typography sx={{ fontSize: '.63rem', fontWeight: 700, letterSpacing: '.13em', color: 'text.secondary', mb: 2, pl: 1.25 }}>IN THIS NOTE</Typography>
              {outlineLinks}
              <Divider sx={{ my: 3, mx: 1.25 }} />
              <Typography sx={{ px: 1.25, fontSize: '.69rem', color: 'text.secondary', lineHeight: 1.75 }}>The collection supplies metadata. The renderer only receives Markdown.</Typography>
              {loaded?.isMock && !isLocal && <Typography sx={{ px: 1.25, mt: 1.3, fontSize: '.67rem', color: 'text.secondary', overflowWrap: 'anywhere' }}>Mapped demo file:<br />{loaded.resolvedUrl}</Typography>}
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
