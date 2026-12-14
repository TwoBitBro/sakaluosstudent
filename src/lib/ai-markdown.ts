import { defaultSchema } from "rehype-sanitize";

const mathMarkupTags = [
  "math", "semantics", "mrow", "mi", "mn", "mo", "mtext", "mspace", "mfrac", "msup", "msub",
  "msubsup", "msqrt", "mroot", "mover", "munder", "munderover", "mtable", "mtr", "mtd",
  "menclose", "mfenced", "mpadded", "mphantom", "mstyle", "mlabeledtr", "annotation",
  "mglyph", "mmultiscripts", "mprescripts", "none", "ms", "maligngroup", "malignmark",
] as const;

const schema = defaultSchema;

export const aiMathInputSanitizeSchema = {
  ...schema,
  attributes: {
    ...schema.attributes,
    code: [...(schema.attributes?.code ?? []), ["className", "math-inline", "math-display"]],
  },
};

export const aiMathSanitizeSchema = {
  ...schema,
  tagNames: [...(schema.tagNames ?? []), ...mathMarkupTags],
  attributes: {
    ...schema.attributes,
    div: [...(schema.attributes?.div ?? []), ["className", "katex-display"]],
    span: [...(schema.attributes?.span ?? []), ["className", /^[a-z][a-z0-9-]*$/], "style", "aria-hidden"],
    math: [["xmlns", "http://www.w3.org/1998/Math/MathML"], ["display", "block"]],
    annotation: [["encoding", "application/x-tex"]],
    mspace: ["width", "height", "depth", "mathbackground", "mathcolor"],
    mo: ["accent", "fence", "separator", "stretchy", "symmetric", "largeop", "movablelimits", "lspace", "rspace"],
    mtable: ["columnalign", "rowalign", "columnspacing", "rowspacing"],
    mtr: ["rowalign"],
    mtd: ["columnalign", "rowalign", "columnspan", "rowspan"],
  },
};

export function normalizeAIText(text: string) {
  const codeSegments: string[] = [];
  const protectedText = text.replace(/(`{3,}|~{3,})[\s\S]*?\1|(`+)[^\n]*?\2/g, (code) => {
    const index = codeSegments.push(code) - 1;
    return `\uE000${index}\uE001`;
  });
  const normalized = protectedText
    .replace(/\$\$([^\n]+?)\$\$/g, (_match, equation: string) => `\n$$\n${equation.trim()}\n$$\n`)
    .replace(/\\\[([\s\S]*?)\\\]/g, (_match, equation: string) => `\n$$\n${equation.trim()}\n$$\n`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_match, equation: string) => `$${equation.trim()}$`);

  return normalized.replace(/\uE000(\d+)\uE001/g, (_match, index: string) => codeSegments[Number(index)]);
}
