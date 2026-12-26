import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renders post text. Raw HTML in the text is never executed. */
export default function Prose({ text }: { text: string }) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        remarkRehypeOptions={{ footnoteLabel: "Notes", footnoteLabelProperties: {} }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
