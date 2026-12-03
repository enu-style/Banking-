import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { monaco } from '@/components/compiler/monacoSetup';
import { LANGUAGE_ID, THEME_ID } from '@/components/compiler/banklangLanguage';
import { Skeleton } from '@/components/ui/skeleton';

const OPTIONS = {
  fontFamily: '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace',
  fontSize: 14,
  lineHeight: 22,
  lineNumbers: 'on',
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  automaticLayout: true,
  tabSize: 2,
  wordWrap: 'on',
  padding: { top: 12, bottom: 12 },
  renderLineHighlight: 'line',
  fixedOverflowWidgets: true,
  ariaLabel: 'BankLang source code editor',
  quickSuggestions: { other: true, comments: false, strings: false },
  suggestOnTriggerCharacters: true,
};

/**
 * The code editor.
 *   markers   red and yellow underlines: [{ startLineNumber, startColumn, endLineNumber, endColumn, message, severity }]
 *   onCompile / onRun   called by Ctrl+Enter and Ctrl+Shift+Enter
 * A parent can call ref.goTo(line, column) to jump to an error.
 */
export const BankLangEditor = forwardRef(function BankLangEditor({ value, onChange, markers = [], onCompile, onRun }, ref) {
  const editorRef = useRef(null);
  const callbacks = useRef({ onCompile, onRun });
  callbacks.current = { onCompile, onRun }; // always the latest handlers, without re-registering the shortcuts
  const [ready, setReady] = useState(false);

  useImperativeHandle(
    ref,
    () => ({
      goTo(line, column = 1) {
        const editor = editorRef.current;
        if (!editor) return;
        editor.revealLineInCenter(line);
        editor.setPosition({ lineNumber: line, column });
        editor.focus();
      },
      focus() {
        editorRef.current?.focus();
      },
    }),
    []
  );

  function handleMount(editor) {
    editorRef.current = editor;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => callbacks.current.onCompile?.());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => callbacks.current.onRun?.());
    setReady(true);
  }

  // Show the markers whenever they change.
  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (!model) return;
    monaco.editor.setModelMarkers(
      model,
      'banklang',
      markers.map((marker) => ({
        ...marker,
        severity: marker.severity === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
      }))
    );
  }, [markers, ready]);

  return (
    <Editor
      height="100%"
      language={LANGUAGE_ID}
      theme={THEME_ID}
      value={value}
      onChange={(next) => onChange(next ?? '')}
      onMount={handleMount}
      options={OPTIONS}
      loading={<Skeleton className="h-full w-full rounded-none" />}
    />
  );
});
