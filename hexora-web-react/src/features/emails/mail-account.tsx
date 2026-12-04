import { confirmMessage } from "@/components/confirmation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { EditingSurface, State } from "@/components/surfaces";
import { parseAccount } from "./contracts";
import { useMailDraft } from "./use-mail";
export function MailAccount() {
  const m = useMailDraft("account"),
    { text, t } = m;
  const [imapPassword, setImapPassword] = useState(""),
    [smtpPassword, setSmtpPassword] = useState("");
  const [invalid, setInvalid] = useState(false);
  const query = useQuery({
    queryKey: ["business", m.scope, "mail", "account"],
    queryFn: async ({ signal }) =>
      parseAccount(
        await m.api.request(`/mail/account?${m.params}`, { signal }),
        m.groupId,
      ),
    retry: false,
  });
  const defaults = {
    emailAddress: query.data?.emailAddress || "",
    displayName: query.data?.displayName || "",
    imapHost: query.data?.imapHost || "",
    imapPort: String(query.data?.imapPort || 993),
    imapUser: query.data?.imapUser || "",
    imapSecure: String(query.data?.imapSecure ?? true),
    smtpHost: query.data?.smtpHost || "",
    smtpPort: String(query.data?.smtpPort || 465),
    smtpUser: query.data?.smtpUser || "",
    smtpSecure: String(query.data?.smtpSecure ?? true),
  };
  const values = { ...defaults, ...m.values };
  async function save() {
    setInvalid(false);
    if (
      !z.email().safeParse(values.emailAddress.trim()).success ||
      !values.imapHost.trim() ||
      !values.smtpHost.trim() ||
      !values.imapUser.trim() ||
      !values.smtpUser.trim() ||
      [values.imapPort, values.smtpPort].some(
        (p) => !/^\d+$/.test(p) || Number(p) < 1 || Number(p) > 65535,
      ) ||
      (!query.data?.configured && (!imapPassword || !smtpPassword))
    ) {
      setInvalid(true);
      return;
    }
    if (
      !(await confirmMessage(text(
          "Verify these servers and save this business mailbox?",
          "¿Verificar estos servidores y guardar la cuenta de correo de la empresa?",
        ), "save"))
    )
      return;
    await m.run(
      async () => {
        parseAccount(
          await m.api.request("/mail/account", {
            method: "PUT",
            body: {
              ...values,
              groupId: m.groupId,
              imapPort: Number(values.imapPort),
              smtpPort: Number(values.smtpPort),
              imapSecure: values.imapSecure === "true",
              smtpSecure: values.smtpSecure === "true",
              ...(imapPassword ? { imapPassword } : {}),
              ...(smtpPassword ? { smtpPassword } : {}),
            },
          }),
          m.groupId,
        );
        setImapPassword("");
        setSmtpPassword("");
        m.reset();
      },
      text("Mailbox verified and saved.", "Cuenta verificada y guardada."),
    );
  }
  return (
    <EditingSurface className="mail-editor">
      <h2>{text("Email account", "Cuenta de correo")}</h2>
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <>
          <p>
            {query.data.configured
              ? text(
                  "Connected mailbox. Leave passwords empty to keep the current credentials.",
                  "Cuenta conectada. Deja las contraseñas vacías para conservar las actuales.",
                )
              : text(
                  "Connect this business’s IMAP and SMTP mailbox.",
                  "Conecta el buzón IMAP y SMTP de esta empresa.",
                )}
          </p>
          <fieldset disabled={m.draft?.busy || m.draft?.uncertain}>
            <div className="mail-form-grid">
              <label>
                {text("Email address", "Dirección de correo")}
                <input
                  type="email"
                  value={values.emailAddress}
                  onChange={(e) => m.change({ emailAddress: e.target.value })}
                />
              </label>
              <label>
                {text("Sender name", "Nombre del remitente")}
                <input
                  value={values.displayName}
                  onChange={(e) => m.change({ displayName: e.target.value })}
                />
              </label>
            </div>
            {(["imap", "smtp"] as const).map((protocol) => (
              <section key={protocol}>
                <h3>{protocol.toUpperCase()}</h3>
                <div className="mail-form-grid">
                  {(["Host", "Port", "User"] as const).map((field) => {
                    const key = `${protocol}${field}` as keyof typeof defaults;
                    return (
                      <label key={key}>
                        {protocol.toUpperCase()}{" "}
                        {field === "Host"
                          ? text("server", "servidor")
                          : field === "Port"
                            ? text("port", "puerto")
                            : text("username", "usuario")}
                        <input
                          value={values[key]}
                          type={field === "Port" ? "number" : "text"}
                          onChange={(e) => m.change({ [key]: e.target.value })}
                        />
                      </label>
                    );
                  })}
                  <label>
                    {protocol.toUpperCase()} {text("password", "contraseña")}
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={protocol === "imap" ? imapPassword : smtpPassword}
                      onChange={(e) => {
                        (protocol === "imap"
                          ? setImapPassword
                          : setSmtpPassword)(e.target.value);
                        m.change({});
                      }}
                    />
                  </label>
                </div>
                <label className="mail-check">
                  <input
                    type="checkbox"
                    checked={values[`${protocol}Secure`] === "true"}
                    onChange={(e) =>
                      m.change({
                        [`${protocol}Secure`]: String(e.target.checked),
                      })
                    }
                  />
                  {text("Implicit TLS", "TLS implícito")} (
                  {protocol.toUpperCase()})
                </label>
              </section>
            ))}
            <p>
              {text(
                "Passwords must be re-entered if you switch workspace tabs before saving.",
                "Debes volver a introducir las contraseñas si cambias de pestaña antes de guardar.",
              )}
            </p>
            <Button onClick={() => void save()}>
              {text("Verify and save", "Verificar y guardar")}
            </Button>
            {query.data.configured && (
              <Button
                variant="secondary"
                onClick={() =>
                  void m.run(
                    async () => {
                      z.object({ ok: z.literal(true) }).parse(
                        await m.api.request(`/mail/account/sync?${m.params}`, {
                          method: "POST",
                          body: { groupId: m.groupId },
                        }),
                      );
                    },
                    text("Mailbox synchronized.", "Buzón sincronizado."),
                    !!m.draft?.dirty,
                  )
                }
              >
                {text("Sync mailbox", "Sincronizar buzón")}
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={async () => {
                if ((await m.discard())) {
                  m.reset();
                  setImapPassword("");
                  setSmtpPassword("");
                  void query.refetch();
                }
              }}
            >
              {text(
                "Discard changes and reload",
                "Descartar cambios y recargar",
              )}
            </Button>
          </fieldset>
        </>
      )}
      {invalid && (
        <State error>
          {text(
            "Check the email, servers, usernames, ports and required passwords.",
            "Revisa el correo, servidores, usuarios, puertos y contraseñas obligatorias.",
          )}
        </State>
      )}
      {m.draft?.message && <p role="status">{m.draft.message}</p>}
      {m.draft?.busy && <p role="status">{t("loading")}</p>}
      {m.draft?.uncertain && (
        <Button
          onClick={async () => {
            if ((await m.discard())) {
              m.reset();
              void query.refetch();
            }
          }}
        >
          {text("Reload saved account", "Recargar cuenta guardada")}
        </Button>
      )}
    </EditingSurface>
  );
}
