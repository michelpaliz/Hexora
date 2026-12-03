import { Fragment } from "react";
/** Deliberately limited formatting: never interpret HTML or model-supplied links. */
export function AssistantText({ text }: { text: string }) {
  const inline = (line: string) => line.split(/(\*\*[^*]+\*\*)/g).map((part,i) => part.startsWith("**") ? <strong key={i}>{part.slice(2,-2)}</strong> : <Fragment key={i}>{part}</Fragment>);
  return <div className="assistant-prose">{text.split(/\n\s*\n/).map((block,i) => {
    const lines=block.split("\n");
    if(lines.every(line => /^[-*] /.test(line))) return <ul key={i}>{lines.map((line,j)=><li key={j}>{inline(line.slice(2))}</li>)}</ul>;
    if(lines.every(line => /^\d+\. /.test(line))) return <ol key={i}>{lines.map((line,j)=><li key={j}>{inline(line.replace(/^\d+\. /,""))}</li>)}</ol>;
    if(/^#{1,4} /.test(block) && lines.length === 1) return <h3 key={i}>{inline(block.replace(/^#{1,4} /,""))}</h3>;
    return <p key={i}>{inline(block)}</p>;
  })}</div>;
}
