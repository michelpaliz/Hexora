import { mailHtmlDocument } from "./contracts";
export function MailHtml({ html, title }: { html: string; title: string }) {
  return (
    <iframe
      className="mail-html-preview"
      sandbox=""
      referrerPolicy="no-referrer"
      title={title}
      srcDoc={mailHtmlDocument(html)}
    />
  );
}
