import { useLayoutEffect, useRef, useState } from "react";

/** Texto limitado a 2 linhas com "Ver mais" quando passar disso. */
const NewsText = ({ text }: { text: string }) => {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !open) setOverflow(el.scrollHeight > el.clientHeight + 1);
  }, [text, open]);
  if (!text) return null;
  return (
    <div className="px-4 pt-3">
      <p ref={ref} className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${open ? "" : "line-clamp-2"}`}>{text}</p>
      {(overflow || open) && (
        <button type="button" onClick={() => setOpen(v => !v)} className="mt-1 text-sm font-semibold text-primary">
          {open ? "Ver menos" : "Ver mais"}
        </button>
      )}
    </div>
  );
};
export default NewsText;
