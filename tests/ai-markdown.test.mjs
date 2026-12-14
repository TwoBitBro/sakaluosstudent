import assert from "node:assert/strict";
import { describe, it } from "node:test";
import rehypeKatex from "rehype-katex";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { aiMathInputSanitizeSchema, aiMathSanitizeSchema, normalizeAIText } from "../src/lib/ai-markdown.ts";

async function render(markdown) {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype)
    .use(rehypeSanitize, aiMathInputSanitizeSchema)
    .use(rehypeKatex)
    .use(rehypeSanitize, aiMathSanitizeSchema)
    .use(rehypeStringify)
    .process(normalizeAIText(markdown));
  return String(file);
}

describe("AI Markdown and math rendering", () => {
  it("renders the reported inline pressure expressions as KaTeX", async () => {
    const html = await render("Blood pressure is $60\\text{ mmHg}$, then $32\\text{ mmHg}$, $10\\text{ mmHg}$, and $18\\text{ mmHg}$.");
    assert.equal((html.match(/class="katex"/g) || []).length, 4);
    assert.equal((html.match(/<mn>(?:60|32|10|18)<\/mn>/g) || []).length, 4);
    assert.equal((html.match(/<mtext>/g) || []).length, 4);
  });

  it("supports alternate delimiters, display math, fractions, and scientific symbols", async () => {
    const html = await render(String.raw`Inline \( \sqrt{2} \) and \( \alpha \times 10^3 \).` + "\n\n" +
      String.raw`$$\frac{a}{b} = \int_0^1 x\,dx$$` + "\n\n" + String.raw`\[E = mc^2\]`);
    assert.match(html, /class="katex-display"/);
    assert.match(html, /<mfrac>/);
    assert.match(html, /<msqrt>/);
    assert.match(html, /<msup>/);
    assert.match(html, /<mi>α<\/mi>/);
    assert.match(html, /<mo>×<\/mo>/);
  });

  it("renders mathematical MCQ options, chemistry, lists, and tables in mixed explanations", async () => {
    const html = await render([
      "## Practice questions",
      "",
      "1. Choose the value of $\\frac{1}{2}$:",
      "   - A. $\\sqrt{2}$",
      "   - B. $\\sum_{i=1}^{n} i$",
      "",
      "| Topic | Equation |",
      "| --- | --- |",
      "| Chemistry | $2H_2 + O_2 \\rightarrow 2H_2O$ |",
      "",
      "$$F = ma$$",
      "",
      "Use **units** carefully and compare $60\\text{ mmHg}$ with $32\\text{ mmHg}$.",
      ...Array.from({ length: 20 }, (_, index) => `Step ${index + 1}: conserve energy with $E = mc^2$ while checking each unit.`),
    ].join("\n"));
    assert.match(html, /<h2>Practice questions<\/h2>/);
    assert.match(html, /<table>/);
    assert.match(html, /<strong>units<\/strong>/);
    assert.match(html, /class="katex-display"/);
    assert.match(html, /<mfrac>/);
    assert.match(html, /<msqrt>/);
    assert.match(html, /<mtext>/);
    assert.match(html, /<mo>→<\/mo>/);
    assert.match(html, /<span class="katex-mathml">/);
  });

  it("keeps literal math-like text in code and safely removes unsafe HTML", async () => {
    const html = await render([
      "Inline code: `$60\\\\text{ mmHg}$`",
      "",
      "```text",
      "$$E = mc^2$$",
      "\\\\(x + 1\\\\)",
      "```",
      "",
      "<script>alert(1)</script><img src=x onerror=alert(1)>",
      '<span style="color:red" onclick="alert(1)">unsafe inline html</span>',
    ].join("\n"));
    assert.match(html, /<code>\$60\\\\text\{ mmHg\}\$<\/code>/);
    assert.match(html, /<code class="language-text">\$\$E = mc\^2\$\$/);
    assert.equal(html.includes("<script"), false);
    assert.equal(html.includes("onerror"), false);
    assert.equal(html.includes("color:red"), false);
    assert.equal(html.includes("onclick"), false);
    assert.equal((html.match(/class="katex"/g) || []).length, 0);
  });

  it("gracefully renders malformed math and reprocesses completed streamed expressions", async () => {
    await assert.doesNotReject(render("A malformed expression: $\\frac{1}$"));
    assert.equal((await render("Streaming: $\\frac{a}")).includes('class="katex"'), false);
    assert.equal((await render("Streaming: $\\frac{a}{b}$")).includes('class="katex"'), true);
  });

  it("normalizes alternate delimiters without modifying code blocks", () => {
    const text = String.raw`Value \(x^2\).` + "\n\n" + "```tex\n" + String.raw`\[x^2\]` + "\n```";
    const normalized = normalizeAIText(text);
    assert.match(normalized, /\$x\^2\$/);
    assert.match(normalized, /```\n?tex\n\\\[x\^2\\\]\n```/);
  });
});
