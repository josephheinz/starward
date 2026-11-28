import katex from "katex";
import "katex/dist/katex.min.css";

/** text with inline math between $…$, typeset by KaTeX; `text` transforms only the prose parts */
export function Rich({ children, text = (t) => t }: { children: string; text?: (t: string) => string }) {
  return (
    <>
      {children.split(/(\$[^$]+\$)/).map((part, i) =>
        part.startsWith("$") && part.endsWith("$") ? (
          <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(part.slice(1, -1), { throwOnError: false }) }} />
        ) : (
          <span key={i}>{text(part)}</span>
        ),
      )}
    </>
  );
}
