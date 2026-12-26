'use client';

import React from 'react';
import type { ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import {
  Box, Divider, Link as MuiLink, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { remarkHeadingIds } from '../../lib/markdown';
import { Callout } from './Callout';
import { CodeBlock } from './CodeBlock';
import { remarkCallouts, remarkCodeSource } from './remarkPlugins';

function tableAlignment(value: unknown) {
  return (['left', 'right', 'center', 'justify', 'inherit'] as const).find((alignment) => alignment === value);
}

function Heading({ level, id, children }: { level: 1 | 2 | 3 | 4 | 5 | 6; id?: string; children?: ReactNode }) {
  const sizes = { 1: { xs: '1.875rem', md: '2.125rem' }, 2: { xs: '1.375rem', md: '1.5rem' }, 3: '1.1875rem', 4: '1.0625rem', 5: '1rem', 6: '0.9375rem' };
  return (
    <Typography component={`h${level}`} variant="inherit" id={id} sx={{
      fontFamily: 'inherit', fontSize: sizes[level], fontWeight: 700, lineHeight: 1.3,
      mt: level === 1 ? 0 : level === 2 ? 4 : 3, mb: level === 1 ? 2.5 : 1.5,
      color: 'text.primary', scrollMarginTop: '5rem', overflowWrap: 'anywhere',
    }}>{children}</Typography>
  );
}

const components: Components = {
  h1: ({ id, children }) => <Heading level={1} id={id}>{children}</Heading>,
  h2: ({ id, children }) => <Heading level={2} id={id}>{children}</Heading>,
  h3: ({ id, children }) => <Heading level={3} id={id}>{children}</Heading>,
  h4: ({ id, children }) => <Heading level={4} id={id}>{children}</Heading>,
  h5: ({ id, children }) => <Heading level={5} id={id}>{children}</Heading>,
  h6: ({ id, children }) => <Heading level={6} id={id}>{children}</Heading>,
  p: ({ children }) => <Typography component="p" variant="inherit" sx={{ mt: 0, mb: 2, fontSize: 'inherit', lineHeight: 'inherit', overflowWrap: 'anywhere' }}>{children}</Typography>,
  strong: ({ children }) => <Box component="strong" sx={{ fontWeight: 650 }}>{children}</Box>,
  em: ({ children }) => <Box component="em">{children}</Box>,
  a: ({ href, title, children }) => {
    const external = /^https?:\/\//i.test(href || '');
    return <MuiLink href={href} title={title} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} underline="always" sx={{ color: 'info.main', overflowWrap: 'anywhere', textDecorationThickness: '1px', textUnderlineOffset: '3px' }}>{children}</MuiLink>;
  },
  blockquote: ({ node, children }) => {
    const kind = node?.properties['data-callout'];
    if (kind === 'note' || kind === 'warning') return <Callout kind={kind}>{children}</Callout>;
    return <Box component="blockquote" sx={(theme) => ({
      m: '1.5rem 0', py: 1.25, px: 2, color: 'text.secondary',
      borderLeft: '3px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.text.primary, 0.025),
      '& > :first-child': { mt: 0 }, '& > :last-child': { mb: 0 },
    })}>{children}</Box>;
  },
  ul: ({ children, className }) => <Box component="ul" className={className} sx={{ mt: 0, mb: 2, pl: 3, '& > li': { pl: 0.25, mb: 0.65 }, '& ul, & ol': { mt: 0.75, mb: 0 }, '&.contains-task-list': { pl: 0.5 } }}>{children}</Box>,
  ol: ({ children, start, className }) => <Box component="ol" start={start} className={className} sx={{ mt: 0, mb: 2, pl: 3, '& > li': { pl: 0.25, mb: 0.65 }, '& ul, & ol': { mt: 0.75, mb: 0 }, '&.contains-task-list': { pl: 0.5 } }}>{children}</Box>,
  li: ({ children, className }) => <Box component="li" className={className} sx={{ lineHeight: 'inherit', overflowWrap: 'anywhere', '&.task-list-item': { listStyle: 'none' }, '& > p': { mb: 1 } }}>{children}</Box>,
  // GFM has already parsed checked/disabled state. Keep the input and rich siblings intact.
  input: ({ type, checked, disabled }) => <Box component="input" type={type} checked={checked} disabled={disabled} aria-label={checked ? 'Completed task' : 'Incomplete task'} sx={(theme) => ({ mr: 0.75, verticalAlign: 'middle', accentColor: theme.palette.primary.main, width: 15, height: 15 })} />,
  // A pre node, not a code node, is the boundary between inline code and a code block.
  pre: ({ node, children }) => <CodeBlock node={node}>{children}</CodeBlock>,
  code: ({ children, className }) => <Box component="code" className={className} sx={(theme) => ({
    px: 0.45, py: 0.15, borderRadius: 0.5, fontSize: '0.875em',
    fontFamily: 'var(--font-mono), ui-monospace, monospace', bgcolor: alpha(theme.palette.text.primary, 0.055),
    color: 'inherit', overflowWrap: 'anywhere',
  })}>{children}</Box>,
  table: ({ children }) => <TableContainer component={Paper} elevation={0} tabIndex={0} role="region" aria-label="Markdown table" sx={{ my: 2.5, width: '100%', maxWidth: '100%', border: 1, borderColor: 'divider', borderRadius: 1, overflowX: 'auto', backgroundImage: 'none' }}><Table size="small" sx={{ minWidth: 620, '& th, & td': { fontFamily: 'inherit', fontSize: '0.875rem', lineHeight: 1.65, px: 1.75, py: 1.25, borderColor: 'divider', verticalAlign: 'top', whiteSpace: 'normal', overflowWrap: 'anywhere' }, '& p': { mb: 0 } }}>{children}</Table></TableContainer>,
  thead: ({ children }) => <TableHead sx={(theme) => ({ bgcolor: alpha(theme.palette.text.primary, 0.045) })}>{children}</TableHead>,
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => <TableRow sx={{ '&:last-child td': { borderBottom: 0 } }}>{children}</TableRow>,
  th: ({ children, align, style }) => <TableCell component="th" scope="col" align={tableAlignment(align ?? style?.textAlign)} sx={{ color: 'text.primary', fontWeight: 650 }}>{children}</TableCell>,
  td: ({ children, align, style }) => <TableCell align={tableAlignment(align ?? style?.textAlign)} sx={{ color: 'text.primary' }}>{children}</TableCell>,
  // Images are phrasing elements, so they remain valid inside paragraphs or links.
  img: ({ src, alt, title }) => <Box component="img" src={src} alt={alt || ''} title={title} loading="lazy" sx={{ display: 'block', maxWidth: '100%', height: 'auto', my: 1.5, borderRadius: 1 }} />,
  hr: () => <Divider sx={{ my: 3, borderColor: 'divider' }} />,
  del: ({ children }) => <Box component="del" sx={{ color: 'text.secondary' }}>{children}</Box>,
};

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <Box className="markdown-content" sx={(theme) => ({
      minWidth: 0, color: 'text.primary', fontFamily: theme.typography.fontFamily,
      fontSize: { xs: '0.9375rem', md: '1rem' }, lineHeight: 1.8,
      '& > :last-child': { mb: 0 },
    })}>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm, remarkHeadingIds, remarkCallouts, remarkCodeSource]}
        rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={components}
      >{content}</ReactMarkdown>
    </Box>
  );
}
