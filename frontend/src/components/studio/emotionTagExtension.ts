import { Node, mergeAttributes } from '@tiptap/core';
import type { JSONContent } from '@tiptap/react';
import { INLINE_TAG_CATALOG } from '../../../../shared';

const TAG_BY_SYNTAX = new Map(
  INLINE_TAG_CATALOG.map((tag) => [tag.syntax.toLowerCase(), tag])
);

const TAG_TOKEN_PATTERN = /(\[[A-Za-z0-9 _.-]{1,32}\])/g;

export interface EmotionTagAttrs {
  syntax: string;
  label: string;
  category: 'vocal' | 'pause';
}

export const EmotionTagNode = Node.create({
  name: 'emotionTag',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      syntax: { default: '[pause]' },
      label: { default: 'Pause' },
      category: { default: 'pause' },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-emotion-tag]',
        getAttrs: (el) => {
          if (!(el instanceof HTMLElement)) return false;
          const syntax = (el.getAttribute('data-emotion-tag') || '').trim();
          const matched = TAG_BY_SYNTAX.get(syntax.toLowerCase());
          if (!matched) return false;
          return {
            syntax: matched.syntax,
            label: matched.label,
            category: matched.category,
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const syntax = String(HTMLAttributes.syntax || '[pause]');
    const label = String(HTMLAttributes.label || syntax.replace(/\[|\]/g, ''));
    const category = HTMLAttributes.category === 'vocal' ? 'vocal' : 'pause';

    return [
      'span',
      mergeAttributes({
        'data-emotion-tag': syntax,
        class: `voicey-tag-chip ${category === 'pause' ? 'is-pause' : 'is-vocal'}`,
        contenteditable: 'false',
      }),
      label,
    ];
  },

  renderText({ node }) {
    return String(node.attrs.syntax || '');
  },
});

export function parseCanonicalTextToDoc(text: string): JSONContent {
  const lines = (text || '').split('\n');
  const content: JSONContent[] = lines.map((line) => {
    const inlineContent: JSONContent[] = [];
    const parts = line.split(TAG_TOKEN_PATTERN);

    for (const part of parts) {
      if (!part) continue;
      const tag = TAG_BY_SYNTAX.get(part.toLowerCase().replace(/\s+/g, ' '));
      if (tag) {
        inlineContent.push({
          type: 'emotionTag',
          attrs: {
            syntax: tag.syntax,
            label: tag.label,
            category: tag.category,
          },
        });
      } else {
        inlineContent.push({ type: 'text', text: part });
      }
    }

    return inlineContent.length > 0
      ? { type: 'paragraph', content: inlineContent }
      : { type: 'paragraph' };
  });

  return {
    type: 'doc',
    content: content.length > 0 ? content : [{ type: 'paragraph' }],
  };
}

export function serializeDocToCanonicalText(doc: JSONContent | null | undefined): string {
  const paragraphs = Array.isArray(doc?.content) ? doc.content : [];
  return paragraphs
    .map((para) => {
      const nodes = Array.isArray(para.content) ? para.content : [];
      return nodes
        .map((node) => {
          if (node.type === 'emotionTag') {
            return String(node.attrs?.syntax || '');
          }
          if (node.type === 'hardBreak') {
            return '\n';
          }
          return typeof node.text === 'string' ? node.text : '';
        })
        .join('');
    })
    .join('\n');
}
