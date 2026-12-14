"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeSanitize from "rehype-sanitize";
import { aiMathInputSanitizeSchema, aiMathSanitizeSchema, normalizeAIText } from "@/lib/ai-markdown";
import "katex/dist/katex.min.css";

export default function AIAnswer({ content }: { content: string }) {
  return (
    <div className="ai-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [rehypeSanitize, aiMathInputSanitizeSchema],
          rehypeKatex,
          [rehypeSanitize, aiMathSanitizeSchema],
        ]}
        skipHtml
      >
        {normalizeAIText(content).trim()}
      </ReactMarkdown>
    </div>
  );
}
