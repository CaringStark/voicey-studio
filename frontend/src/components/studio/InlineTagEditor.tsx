import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  INLINE_TAG_CATALOG,
  getSupportedTagsForEngine,
  type InlineTagOption,
  type TtsEngineId,
} from '../../../../shared';
import { EmotionTagPopover } from './EmotionTagPopover';
import {
  EmotionTagNode,
  parseCanonicalTextToDoc,
  serializeDocToCanonicalText,
} from './emotionTagExtension';

export interface InlineTagEditorHandle {
  insertTag: (syntax: string) => void;
  focus: () => void;
}

interface InlineTagEditorProps {
  value: string;
  engine: TtsEngineId;
  placeholder?: string;
  disabled?: boolean;
  onChange: (nextText: string) => void;
  onFocus?: () => void;
  onSubmitShortcut?: () => void;
}

const TAG_BY_SYNTAX = new Map(
  INLINE_TAG_CATALOG.map((tag) => [tag.syntax.toLowerCase(), tag])
);

interface BracketTriggerState {
  from: number;
  to: number;
  query: string;
}

function detectBracketTrigger(
  stateTextBeforeCursor: string,
  cursorPos: number
): BracketTriggerState | null {
  const match = stateTextBeforeCursor.match(/\[([A-Za-z0-9 _.-]{0,24})$/);
  if (!match) return null;
  const query = match[1] ?? '';
  return {
    from: cursorPos - match[0].length,
    to: cursorPos,
    query,
  };
}

export const InlineTagEditor = forwardRef<InlineTagEditorHandle, InlineTagEditorProps>(
  function InlineTagEditor(
    {
      value,
      engine,
      placeholder = 'Write your line… Type [ to insert emotion tags or pauses',
      disabled = false,
      onChange,
      onFocus,
      onSubmitShortcut,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const lastEmittedRef = useRef<string>(value);
    const onSubmitRef = useRef(onSubmitShortcut);
    const triggerRef = useRef<BracketTriggerState | null>(null);
    const [trigger, setTrigger] = useState<BracketTriggerState | null>(null);
    const [activeIndex, setActiveIndex] = useState(0);

    useEffect(() => {
      onSubmitRef.current = onSubmitShortcut;
    }, [onSubmitShortcut]);

    useEffect(() => {
      triggerRef.current = trigger;
    }, [trigger]);

    const supportedTags = useMemo(() => getSupportedTagsForEngine(engine), [engine]);
    const filteredTags = useMemo(() => {
      const q = (trigger?.query ?? '').trim().toLowerCase();
      if (!q) return supportedTags;
      return supportedTags.filter(
        (t) =>
          t.label.toLowerCase().includes(q) ||
          t.syntax.toLowerCase().includes(q)
      );
    }, [supportedTags, trigger?.query]);

    const filteredRef = useRef(filteredTags);
    const activeIndexRef = useRef(activeIndex);
    useEffect(() => {
      filteredRef.current = filteredTags;
    }, [filteredTags]);
    useEffect(() => {
      activeIndexRef.current = activeIndex;
    }, [activeIndex]);

    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: false,
          blockquote: false,
          bulletList: false,
          orderedList: false,
          listItem: false,
          codeBlock: false,
          code: false,
          bold: false,
          italic: false,
          strike: false,
          underline: false,
          horizontalRule: false,
          link: false,
        }),
        EmotionTagNode,
      ],
      content: parseCanonicalTextToDoc(value),
      editable: !disabled,
      editorProps: {
        attributes: {
          class: 'focus:outline-none',
          'aria-label': 'Dialogue block script',
          'data-placeholder': placeholder,
        },
        handleKeyDown: (_view, event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            onSubmitRef.current?.();
            return true;
          }

          const currentTrigger = triggerRef.current;
          const items = filteredRef.current;
          if (!currentTrigger) return false;

          if (event.key === 'ArrowDown' && items.length > 0) {
            event.preventDefault();
            setActiveIndex((prev) => (prev + 1) % items.length);
            return true;
          }
          if (event.key === 'ArrowUp' && items.length > 0) {
            event.preventDefault();
            setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
            return true;
          }
          if (event.key === 'Enter' && items.length > 0) {
            event.preventDefault();
            const picked = items[activeIndexRef.current] ?? items[0];
            if (picked && editor) {
              editor
                .chain()
                .focus()
                .insertContentAt(
                  { from: currentTrigger.from, to: currentTrigger.to },
                  [
                    {
                      type: 'emotionTag',
                      attrs: {
                        syntax: picked.syntax,
                        label: picked.label,
                        category: picked.category,
                      },
                    },
                    { type: 'text', text: ' ' },
                  ]
                )
                .run();
              setTrigger(null);
              setActiveIndex(0);
            }
            return true;
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            setTrigger(null);
            return true;
          }
          return false;
        },
      },
      onFocus: () => {
        onFocus?.();
      },
      onUpdate: ({ editor: instance }) => {
        const canonical = serializeDocToCanonicalText(instance.getJSON());
        if (canonical !== lastEmittedRef.current) {
          lastEmittedRef.current = canonical;
          onChange(canonical);
        }

        const { from, empty } = instance.state.selection;
        if (!empty) {
          setTrigger(null);
          return;
        }
        const $from = instance.state.selection.$from;
        const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\uFFFC');
        const nextTrigger = detectBracketTrigger(textBefore, from);
        if (nextTrigger) {
          setTrigger(nextTrigger);
          setActiveIndex(0);
        } else {
          setTrigger(null);
        }
      },
    });

    useEffect(() => {
      if (!editor) return;
      const current = serializeDocToCanonicalText(editor.getJSON());
      if (value === current) {
        lastEmittedRef.current = value;
        return;
      }
      lastEmittedRef.current = value;
      editor.commands.setContent(parseCanonicalTextToDoc(value), { emitUpdate: false });
      setTrigger(null);
    }, [editor, value]);

    useEffect(() => {
      if (!editor) return;
      // emitUpdate=false prevents toggling editable from firing onUpdate with stale text.
      editor.setEditable(!disabled, false);
    }, [disabled, editor]);

    useEffect(() => {
      if (!editor) return;
      const dom = editor.view.dom as HTMLElement;
      dom.setAttribute('data-placeholder', placeholder);
      const firstP = dom.querySelector('p');
      if (firstP) {
        if (!value.trim()) {
          firstP.classList.add('is-empty');
          firstP.setAttribute('data-placeholder', placeholder);
        } else {
          firstP.classList.remove('is-empty');
        }
      }
    }, [editor, placeholder, value]);

    const applyTagSelection = (tag: InlineTagOption) => {
      if (!editor) return;
      const currentTrigger = triggerRef.current;
      const content = [
        {
          type: 'emotionTag',
          attrs: {
            syntax: tag.syntax,
            label: tag.label,
            category: tag.category,
          },
        },
        { type: 'text', text: ' ' },
      ];

      if (currentTrigger) {
        editor
          .chain()
          .focus()
          .insertContentAt({ from: currentTrigger.from, to: currentTrigger.to }, content)
          .run();
      } else {
        editor.chain().focus().insertContent(content).run();
      }
      setTrigger(null);
      setActiveIndex(0);
    };

    useImperativeHandle(
      ref,
      () => ({
        insertTag(syntax: string) {
          const matched = TAG_BY_SYNTAX.get(syntax.toLowerCase());
          if (!matched || !editor) return;
          editor
            .chain()
            .focus()
            .insertContent([
              {
                type: 'emotionTag',
                attrs: {
                  syntax: matched.syntax,
                  label: matched.label,
                  category: matched.category,
                },
              },
              { type: 'text', text: ' ' },
            ])
            .run();
        },
        focus() {
          editor?.commands.focus();
        },
      }),
      [editor]
    );

    return (
      <div ref={containerRef} className="voicey-tiptap relative">
        <EditorContent editor={editor} />
        <EmotionTagPopover
          open={Boolean(trigger) && !disabled}
          anchorRef={containerRef}
          engine={engine}
          filterQuery={trigger?.query ?? ''}
          activeIndex={activeIndex}
          onSelectTag={applyTagSelection}
          onClose={() => setTrigger(null)}
        />
      </div>
    );
  }
);
