"use client";
import { useEffect, useState } from "react";
import Editor, { loader } from "@monaco-editor/react";

loader.config({ paths: { vs: "/monaco/vs" } });

type CodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
  language: string;
  height?: string;
  readOnly?: boolean;
};

const MONACO_LANGUAGE_MAP: Record<string, string> = {
  cpp: "cpp",
  "c++": "cpp",
  c: "c",
  java: "java",
  javascript: "javascript",
  js: "javascript",
  typescript: "typescript",
  python: "python",
  py: "python",
};

export function CodeEditor({
  value,
  onChange,
  language,
  height = "420px",
  readOnly = false,
}: CodeEditorProps) {
  const [mounted, setMounted] = useState(false);
  const monacoLang = MONACO_LANGUAGE_MAP[language.toLowerCase()] ?? "cpp";

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        style={{
          height,
          border: "1px solid var(--border-color, #27272a)",
          borderRadius: 10,
          background: "#1e1e1e",
          color: "#a1a1aa",
          display: "grid",
          placeItems: "center",
          fontSize: 13,
        }}
      >
        Initializing editor…
      </div>
    );
  }

  return (
    <div
      style={{
        border: "1px solid var(--border-color, #27272a)",
        borderRadius: 10,
        overflow: "hidden",
        background: "#1e1e1e",
      }}
    >
      <Editor
        height={height}
        language={monacoLang}
        value={value}
        theme="vs-dark"
        loading={
          <div style={{ color: "#a1a1aa", fontSize: 13, padding: 16 }}>
            Loading Monaco Editor…
          </div>
        }
        onChange={(next) => onChange(next ?? "")}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 14,
          lineHeight: 22,
          tabSize: 4,
          insertSpaces: true,
          autoClosingBrackets: "always",
          autoClosingQuotes: "always",
          autoClosingOvertype: "always",
          autoSurround: "languageDefined",
          autoIndent: "full",
          formatOnType: true,
          matchBrackets: "always",
          bracketPairColorization: { enabled: true },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          wordWrap: "on",
          suggestOnTriggerCharacters: true,
          quickSuggestions: true,
          padding: { top: 12, bottom: 12 },
        }}
      />
    </div>
  );
}
