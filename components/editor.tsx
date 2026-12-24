"use client";

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';
import { ListNode, ListItemNode } from '@lexical/list';
import { CodeNode } from '@lexical/code';
import { LinkNode } from '@lexical/link';
import { $generateHtmlFromNodes, $generateNodesFromDOM } from '@lexical/html';
import { $getRoot, $insertNodes, EditorState, HISTORY_MERGE_TAG, LexicalEditor } from 'lexical';
import { cn } from '@/lib/utils';

// Toolbar imports
import {
  FORMAT_TEXT_COMMAND,
  FORMAT_ELEMENT_COMMAND,
  UNDO_COMMAND,
  REDO_COMMAND,
} from 'lexical';
import {
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  REMOVE_LIST_COMMAND,
} from '@lexical/list';
import { $setBlocksType } from '@lexical/selection';
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text';
import { $getSelection, $isRangeSelection, $createParagraphNode } from 'lexical';

interface EditorProps {
  onChange: (value: string) => void;
  value: string;
}

const theme = {
  paragraph: 'mb-2',
  heading: {
    h1: 'text-2xl font-bold mb-4',
    h2: 'text-xl font-bold mb-3',
    h3: 'text-lg font-bold mb-2',
    h4: 'text-base font-bold mb-2',
    h5: 'text-sm font-bold mb-1',
    h6: 'text-xs font-bold mb-1',
  },
  list: {
    ul: 'list-disc ml-4 mb-2',
    ol: 'list-decimal ml-4 mb-2',
    listitem: 'mb-1',
  },
  text: {
    bold: 'font-bold',
    italic: 'italic',
    underline: 'underline',
    strikethrough: 'line-through',
    code: 'bg-gray-100 px-1 rounded font-mono text-sm',
  },
  quote: 'border-l-4 border-gray-300 pl-4 italic my-4',
  code: 'bg-gray-900 text-gray-100 p-4 rounded font-mono text-sm block my-4',
};

function ToolbarPlugin() {
  const t = useTranslations('reports.editor');
  const [editor] = useLexicalComposerContext();

  const buttonStyle = 'rounded-sm px-3 py-1 text-sm font-medium ring-offset-background transition-colors hover:bg-primary/90 hover:text-white focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-muted text-muted-foreground';

  const formatHeading = (headingSize: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6') => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        $setBlocksType(selection, () => $createHeadingNode(headingSize));
      }
    });
  };

  const formatParagraph = () => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        $setBlocksType(selection, () => $createParagraphNode());
      }
    });
  };

  const formatQuote = () => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        $setBlocksType(selection, () => $createQuoteNode());
      }
    });
  };

  return (
    <div className="control-group">
      <div className="flex flex-wrap gap-2 mb-4">
        {/* Text Formatting */}
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'bold')}
          className={buttonStyle}
        >
          {t('bold')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'italic')}
          className={buttonStyle}
        >
          {t('italic')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'strikethrough')}
          className={buttonStyle}
        >
          {t('strike')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'underline')}
          className={buttonStyle}
        >
          {t('underline')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'code')}
          className={buttonStyle}
        >
          {t('code')}
        </button>

        {/* Paragraph & Headings */}
        <button
          type="button"
          onClick={formatParagraph}
          className={buttonStyle}
        >
          {t('paragraph')}
        </button>
        {(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((heading) => (
          <button
            key={heading}
            type="button"
            onClick={() => formatHeading(heading)}
            className={buttonStyle}
          >
            {heading.toUpperCase()}
          </button>
        ))}

        {/* Lists */}
        <button
          type="button"
          onClick={() => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined)}
          className={buttonStyle}
        >
          {t('bulletList')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined)}
          className={buttonStyle}
        >
          {t('orderedList')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined)}
          className={buttonStyle}
        >
          {t('removeList')}
        </button>

        {/* Quote */}
        <button
          type="button"
          onClick={formatQuote}
          className={buttonStyle}
        >
          {t('blockquote')}
        </button>

        {/* Alignment */}
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, 'left')}
          className={buttonStyle}
        >
          {t('left')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, 'center')}
          className={buttonStyle}
        >
          {t('center')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, 'right')}
          className={buttonStyle}
        >
          {t('right')}
        </button>

        {/* Undo/Redo */}
        <button
          type="button"
          onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
          className={buttonStyle}
        >
          {t('undo')}
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
          className={buttonStyle}
        >
          {t('redo')}
        </button>
      </div>
      <div className="border-b border-muted-foreground mb-4" />
    </div>
  );
}

// Plugin to sync external HTML content into the editor
function ExternalContentPlugin({ value }: { value: string }) {
  const [editor] = useLexicalComposerContext();

  // The tag keeps OnChangePlugin quiet: text put here by the form is not an
  // edit, even when Lexical writes the same HTML in another way.
  useEffect(() => {
    if (value) {
      editor.update(() => {
        const root = $getRoot();
        const currentContent = $generateHtmlFromNodes(editor);
        
        // Only update if the external value is different from current editor content
        if (currentContent !== value) {
          const parser = new DOMParser();
          const dom = parser.parseFromString(value, 'text/html');
          const nodes = $generateNodesFromDOM(editor, dom);
          root.clear();
          $insertNodes(nodes);
        }
      }, { tag: HISTORY_MERGE_TAG });
    } else {
      // The form was reset to empty. A doctor who deletes his text leaves an
      // empty paragraph, not an empty value.
      editor.update(() => {
        const root = $getRoot();
        if (root.getTextContent() !== '') root.clear().append($createParagraphNode());
      }, { tag: HISTORY_MERGE_TAG });
    }
  }, [editor, value]);

  return null;
}

function onError(error: Error) {
  console.error('Lexical Error:', error);
}

export const Editor = ({ onChange, value }: EditorProps) => {
  const t = useTranslations('reports.editor');
  const initialConfig = {
    namespace: 'ReportEditor',
    theme,
    onError,
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, CodeNode, LinkNode],
  };

  const handleChange = (editorState: EditorState, editor: LexicalEditor) => {
    editor.update(() => {
      const html = $generateHtmlFromNodes(editor);
      if (html !== value) {
        onChange(html);
      }
    });
  };

  return (
    <div className="bg-white rounded-md border border-input p-4">
      <LexicalComposer initialConfig={initialConfig}>
        <ToolbarPlugin />
        <div className="relative">
          <RichTextPlugin
            contentEditable={
              <ContentEditable className="lexical-editor min-h-[200px] outline-none prose prose-sm sm:prose-base max-w-none" />
            }
            placeholder={
              <div className="absolute top-0 left-0 text-gray-400 pointer-events-none">
                {t('placeholder')}
              </div>
            }
            ErrorBoundary={LexicalErrorBoundary}
          />
        </div>
        <HistoryPlugin />
        <ListPlugin />
        <OnChangePlugin onChange={handleChange} ignoreSelectionChange />
        <ExternalContentPlugin value={value} />
      </LexicalComposer>
    </div>
  );
};
