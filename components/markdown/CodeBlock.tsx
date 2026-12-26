'use client';

import React, { Children, isValidElement, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ExtraProps } from 'react-markdown';
import { alpha } from '@mui/material/styles';
import { Box, IconButton, Paper, Stack, Typography } from '@mui/material';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';

type Element = NonNullable<ExtraProps['node']>;

/** Highlighting splits text into nested span elements; never discard those descendants. */
export function reactTextContent(children: ReactNode): string {
  return Children.toArray(children).map((child) => {
    if (typeof child === 'string' || typeof child === 'number') return String(child);
    if (isValidElement<{ children?: ReactNode }>(child)) return reactTextContent(child.props.children);
    return '';
  }).join('');
}

/** Prefer source-aware code metadata over the synthetic newline added by mdast-to-hast. */
export function getCodeBlockSource(node: Element | undefined, children: ReactNode): string {
  const code = node?.children.find((child) => child.type === 'element' && child.tagName === 'code');
  if (code?.type === 'element' && typeof code.properties['data-code-source'] === 'string') {
    return code.properties['data-code-source'];
  }
  return reactTextContent(children);
}

export function CodeBlock({ node, children }: { node?: Element; children?: ReactNode }) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
  }, []);

  const codeNode = node?.children.find((child) => child.type === 'element' && child.tagName === 'code');
  const classes = codeNode?.type === 'element' ? codeNode.properties.className : undefined;
  const language = (Array.isArray(classes) ? classes : []).map(String)
    .find((name) => name.startsWith('language-'))?.slice('language-'.length) || 'text';

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(getCodeBlockSource(node, children));
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopyStatus('idle'), 2000);
  }

  return (
    <Paper elevation={0} sx={{ my: 2.5, border: 1, borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden', bgcolor: 'background.paper', backgroundImage: 'none' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={(theme) => ({ px: 1.75, py: 0.5, borderBottom: 1, borderColor: 'divider', bgcolor: alpha(theme.palette.text.primary, 0.035) })}>
        <Typography component="span" variant="caption" sx={{ color: 'text.secondary', fontFamily: 'var(--font-mono), monospace' }}>{language}</Typography>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Typography component="span" role="status" aria-live="polite" variant="caption" sx={{ color: 'text.secondary' }}>
            {copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Copy unavailable' : ''}
          </Typography>
          <IconButton size="small" onClick={copyCode} aria-label={copyStatus === 'copied' ? 'Code copied' : 'Copy code'} sx={{ color: copyStatus === 'copied' ? 'success.main' : 'text.secondary' }}>
            {copyStatus === 'copied' ? <CheckRoundedIcon fontSize="small" /> : <ContentCopyRoundedIcon fontSize="small" />}
          </IconButton>
        </Stack>
      </Stack>
      <Box component="pre" sx={(theme) => ({
        m: 0, p: 2, overflowX: 'auto', color: 'text.primary', tabSize: 2,
        fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '0.8125rem', lineHeight: 1.7,
        '& > code': { display: 'block', p: 0, border: 0, bgcolor: 'transparent', font: 'inherit', color: 'inherit', whiteSpace: 'pre', overflowWrap: 'normal' },
        '& .hljs-keyword, & .hljs-selector-tag, & .hljs-literal': { color: theme.palette.secondary.main },
        '& .hljs-string, & .hljs-attr': { color: theme.palette.success.main },
        '& .hljs-title, & .hljs-built_in, & .hljs-number': { color: theme.palette.info.main },
        '& .hljs-comment': { color: theme.palette.text.secondary, fontStyle: 'italic' },
      })}>{children}</Box>
    </Paper>
  );
}
