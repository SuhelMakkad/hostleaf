'use client';

import type { OnMount } from '@monaco-editor/react';
import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import dynamic from 'next/dynamic';
import { Skeleton } from '@workspace/ui/components/skeleton';

// `ssr: false` is only legal inside a Client Component (this file). The editor
// core is fetched at runtime by @monaco-editor/react's loader, so it never
// bloats the server bundle and only loads on this route.
const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

export function MonacoPane({
  path,
  value,
  language,
  onChange,
  onSave,
}: {
  /**
   * Path of the file being edited. Passed to Monaco as the model `path` so each
   * open file gets its own text model — and therefore its own undo stack and
   * view state. Without it the library reuses a single model for every file and
   * an undo after switching tabs reverts to the previous file's content.
   */
  path: string;
  value: string;
  language: string;
  onChange: (value: string) => void;
  /** Invoked on Cmd/Ctrl+S from inside the editor. */
  onSave: () => void;
}) {
  const { resolvedTheme } = useTheme();

  // Monaco's addCommand captures its closure at mount; route it through a ref so
  // the keybinding always calls the latest save handler (current draft/path).
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  const handleMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => onSaveRef.current());
  };

  return (
    <Editor
      path={path}
      value={value}
      language={language}
      theme={resolvedTheme === 'dark' ? 'vs-dark' : 'light'}
      onChange={(next) => onChange(next ?? '')}
      onMount={handleMount}
      loading={<Skeleton className="size-full rounded-none" />}
      height="100%"
      options={{
        minimap: { enabled: false },
        fontSize: 13,
        tabSize: 2,
        scrollBeyondLastLine: false,
        automaticLayout: true,
      }}
    />
  );
}
