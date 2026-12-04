import { mailHtmlDocument } from "./contracts";
export function MailHtml({
  html,
  title,
  remoteImages = false,
}: {
  html: string;
  title: string;
  remoteImages?: boolean;
}) {
  return (
    <iframe
      className="mail-html-preview"
      sandbox=""
      referrerPolicy="no-referrer"
      title={title}
      srcDoc={mailHtmlDocument(html, remoteImages)}
    />
  );
}
