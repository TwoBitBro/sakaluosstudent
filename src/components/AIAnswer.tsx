"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

export function normalizeAIText(text: string) {
  return text
    .replace(/\\\[([\s\S]*?)\\\]/g, (_match, equation) => `\n$$\n${equation.trim()}\n$$\n`)
    .replace(/\\\((.*?)\\\)/g, (_match, equation) => `$${equation.trim()}$`)
    .replace(/^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i, "$1")
    .trim();
}

export default function AIAnswer({ content }: { content: string }) {
  return (
    <div className="ai-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeKatex]}
        skipHtml
      >
        {normalizeAIText(content)}
      </ReactMarkdown>
    </div>
  );
}
