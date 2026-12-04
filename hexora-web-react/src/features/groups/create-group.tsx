import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Building2, X } from "lucide-react";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { businessSchema, entityId, type Business } from "@/services/contracts";
import { Button } from "@/components/ui/button";
import {
  ConversationalForm,
  type ConversationStep,
} from "@/components/conversational-form";
import {
  groupUpload,
  imageMime,
} from "@/features/dashboard/business-profile-contracts";
import {
  emptyGroupAnswers,
  groupAnswersSchema,
  groupCreationPayload,
  sectors,
  validInvitations,
  type GroupAnswers,
} from "./create-group-contracts";

const storedSchema = z.object({
  values: groupAnswersSchema,
  status: z.enum(["idle", "uncertain", "created"]),
  business: businessSchema.optional(),
});
type Saved = z.infer<typeof storedSchema>;
export default function CreateGroup({
  onClose,
  onOpen,
}: {
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const { user } = useSession(),
    { locale } = useLocale(),
    cache = useQueryClient();
  const userId = entityId(user),
    key = `hexora.react.create-group.${userId}`;
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const [saved, setSaved] = useState<Saved>(() => {
    try {
      const value = storedSchema.parse(
        JSON.parse(sessionStorage.getItem(key) || "null"),
      );
      if (value.business && value.business.ownerId !== userId) throw Error();
      return value;
    } catch {
      return { values: emptyGroupAnswers(locale), status: "idle" };
    }
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [photo, setPhoto] = useState<File | null>(null),
    [preview, setPreview] = useState("");
  const [photoError, setPhotoError] = useState(false),
    [picking, setPicking] = useState(false);
  const flight = useRef<AbortController | null>(null),
    dialog = useRef<HTMLDialogElement>(null),
    alive = useRef(true);
  const state = useRef(saved);
  state.current = saved;
  function persist(next: Saved) {
    state.current = next;
    setSaved(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Memory-only if storage is unavailable. */
    }
  }
  useEffect(() => {
    alive.current = true;
    const node = dialog.current!;
    node.showModal();
    return () => {
      alive.current = false;
      flight.current?.abort();
      node.close();
    };
  }, []);
  useEffect(() => {
    if (!photo) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (busy || state.current.values.name) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [busy]);
  useEffect(() => {
    const business = state.current.business;
    if (state.current.status === "created" && business)
      cache.setQueryData<Business[]>(["businesses", userId], (rows) => [
        ...(rows || []).filter((row) => entityId(row) !== entityId(business)),
        business,
      ]);
  }, [cache, userId]);
  const close = () => {
    void cache.invalidateQueries({ queryKey: ["businesses", userId] });
    onClose();
  };
  const update = (values: GroupAnswers) => {
    setError("");
    persist({ ...state.current, values });
  };
  const field = (
    v: GroupAnswers,
    change: (v: GroupAnswers) => void,
    key: Exclude<keyof GroupAnswers, "invitations">,
    label: string,
    type = "text",
    required = false,
  ) => (
    <label>
      {label}
      {required ? " *" : ""}
      <input
        name={key}
        type={type}
        required={required}
        value={v[key]}
        onChange={(e) => change({ ...v, [key]: e.target.value })}
      />
    </label>
  );
  const required = (keys: (keyof GroupAnswers)[]) => (v: GroupAnswers) =>
    keys.some((key) => !String(v[key]).trim())
      ? tr("Completa los campos obligatorios.", "Complete the required fields.")
      : undefined;
  const none = tr("Sin añadir", "Not added");
  const steps: ConversationStep<GroupAnswers>[] = [
    {
      id: "name",
      question: tr(
        "¿Cómo quieres llamar a tu grupo?",
        "What would you like to call your group?",
      ),
      description: tr(
        "Usa un nombre fácil de reconocer. Podrás completar el resto de la configuración a continuación.",
        "Choose a name that is easy to recognize. You can complete the rest of the setup below.",
      ),
      validate: required(["name"]),
      summary: (v) => v.name,
      render: (v, c) =>
        field(v, c, "name", tr("Nombre del grupo", "Group name"), "text", true),
    },
    {
      id: "sector",
      question: tr(
        "¿A qué se dedica tu negocio?",
        "What does your business do?",
      ),
      description: tr(
        "Esto nos ayuda a adaptar algunas opciones y textos de tu espacio de trabajo.",
        "This helps us tailor some options and wording in your workspace.",
      ),
      validate: (v) =>
        v.sector && !sectors.some((s) => s[0] === v.sector)
          ? tr("Selecciona un sector válido.", "Select a valid sector.")
          : undefined,
      summary: (v) =>
        sectors.find((s) => s[0] === v.sector)?.[locale === "es" ? 1 : 2] ||
        none,
      skip: (v) => ({ ...v, sector: "", activities: "" }),
      render: (v, c) => (
        <div className="conversation-cards">
          {sectors.map(([id, es, en]) => (
            <Button
              type="button"
              variant="secondary"
              key={id}
              aria-pressed={v.sector === id}
              onClick={() => c({ ...v, sector: id })}
            >
              {locale === "es" ? es : en}
            </Button>
          ))}
        </div>
      ),
    },
    {
      id: "activities",
      when: (v) => !!v.sector,
      question: tr("¿Qué servicios ofreces?", "Which services do you offer?"),
      description: tr(
        "Escribe los servicios principales separados por comas. Este dato es opcional.",
        "Enter your main services separated by commas. This is optional.",
      ),
      validate: (v) => {
        const a = v.activities
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
        return a.length > 12 || a.some((x) => x.length > 80)
          ? tr(
              "Máximo 12 actividades de 80 caracteres.",
              "Use up to 12 activities of 80 characters.",
            )
          : undefined;
      },
      summary: (v) => v.activities || none,
      skip: (v) => ({ ...v, activities: "" }),
      render: (v, c) =>
        field(
          v,
          c,
          "activities",
          tr(
            "Actividades separadas por comas",
            "Activities separated by commas",
          ),
        ),
    },
    {
      id: "description",
      question: tr(
        "¿Quieres añadir una descripción?",
        "Would you like to add a description?",
      ),
      description: tr(
        "Añade una breve presentación para que tu equipo entienda el propósito del grupo.",
        "Add a short introduction so your team understands the purpose of this group.",
      ),
      validate: (v) =>
        v.description.length > 4000
          ? tr("Máximo 4000 caracteres.", "Use up to 4000 characters.")
          : undefined,
      summary: (v) => v.description || none,
      skip: (v) => ({ ...v, description: "" }),
      render: (v, c) => (
        <label>
          {tr("Descripción", "Description")}
          <textarea
            maxLength={4000}
            value={v.description}
            onChange={(e) => c({ ...v, description: e.target.value })}
          />
        </label>
      ),
    },
    {
      id: "legal",
      question: tr(
        "¿Cuáles son tus datos fiscales?",
        "What are your legal details?",
      ),
      description: tr(
        "Los usaremos en tus facturas y documentos. Comprueba que coincidan con tus datos oficiales.",
        "We will use these details on invoices and documents. Make sure they match your official records.",
      ),
      validate: required(["legalName", "taxId"]),
      summary: (v) => `${v.legalName}\n${v.taxId}`,
      render: (v, c) => (
        <>
          {field(
            v,
            c,
            "legalName",
            tr("Razón social", "Legal name"),
            "text",
            true,
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={() => c({ ...v, legalName: v.name })}
          >
            {tr("Usar el nombre del grupo", "Use group name")}
          </Button>
          {field(
            v,
            c,
            "taxId",
            tr("CIF / NIF / VAT", "Tax ID / VAT number"),
            "text",
            true,
          )}
        </>
      ),
    },
    {
      id: "country",
      question: tr(
        "¿En qué país está tu negocio?",
        "Which country is your business in?",
      ),
      description: tr(
        "El país determina parte del formato de la dirección y de tus documentos.",
        "The country determines parts of your address and document formats.",
      ),
      validate: required(["addressCountry"]),
      summary: (v) => v.addressCountry,
      render: (v, c) => (
        <label>
          {tr("País", "Country")} *
          <input
            list="group-countries"
            value={v.addressCountry}
            required
            onChange={(e) => c({ ...v, addressCountry: e.target.value })}
          />
          <datalist id="group-countries">
            {[
              "España",
              "Spain",
              "Portugal",
              "France",
              "United Kingdom",
              "United States",
              "México",
              "Argentina",
              "Colombia",
              "Deutschland",
              "Italia",
            ].map((country) => (
              <option key={country} value={country} />
            ))}
          </datalist>
          <small>
            {tr("Busca o escribe tu país.", "Search or type your country.")}
          </small>
        </label>
      ),
    },
    {
      id: "address",
      question: tr(
        "¿Cuál es la dirección fiscal?",
        "What is your billing address?",
      ),
      description: tr(
        "Introduce la dirección asociada a tu actividad fiscal.",
        "Enter the address associated with your business registration.",
      ),
      validate: required(["addressStreet", "addressCity", "addressPostalCode"]),
      summary: (v) =>
        `${v.addressStreet}\n${v.addressPostalCode} ${v.addressCity} ${v.addressProvince}`,
      render: (v, c) => (
        <>
          {field(
            v,
            c,
            "addressStreet",
            tr("Dirección", "Street address"),
            "text",
            true,
          )}
          <div className="conversation-fields">
            {field(v, c, "addressCity", tr("Ciudad", "City"), "text", true)}
            {field(
              v,
              c,
              "addressPostalCode",
              tr("Código postal", "Postal code"),
              "text",
              true,
            )}
            {field(
              v,
              c,
              "addressProvince",
              tr("Provincia (opcional)", "Region (optional)"),
            )}
          </div>
        </>
      ),
    },
    {
      id: "contact",
      question: tr(
        "¿Cómo pueden contactar con tu negocio?",
        "How can people contact your business?",
      ),
      description: tr(
        "Estos datos son opcionales, pero facilitan que clientes y proveedores se pongan en contacto contigo.",
        "These details are optional, but make it easier for customers and suppliers to contact you.",
      ),
      validate: (v) =>
        v.email && !z.email().safeParse(v.email.trim()).success
          ? tr("Introduce un correo válido.", "Enter a valid email address.")
          : undefined,
      summary: (v) => [v.email, v.website].filter(Boolean).join("\n") || none,
      skip: (v) => ({ ...v, email: "", website: "" }),
      render: (v, c) => (
        <>
          {field(
            v,
            c,
            "email",
            tr("Correo del negocio", "Business email"),
            "email",
          )}
          {field(v, c, "website", tr("Página web", "Website"))}
        </>
      ),
    },
    {
      id: "invoicing",
      question: tr(
        "¿Qué valores usarán tus facturas?",
        "Which defaults should invoices use?",
      ),
      description: tr(
        "Serán los valores iniciales al crear una factura. Podrás cambiarlos en cada documento.",
        "These will be the starting values for new invoices. You can change them on each document.",
      ),
      validate: () => undefined,
      summary: (v) =>
        `${v.currency} · ${v.vatRate}% · ${v.language === "es" ? "Español" : "English"}`,
      render: (v, c) => (
        <div className="conversation-fields">
          <label>
            {tr("Moneda", "Currency")}
            <select
              value={v.currency}
              onChange={(e) =>
                c({
                  ...v,
                  currency: e.target.value as GroupAnswers["currency"],
                })
              }
            >
              {["EUR", "USD", "GBP"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            {tr("IVA predeterminado", "Default VAT")}
            <select
              value={v.vatRate}
              onChange={(e) =>
                c({ ...v, vatRate: e.target.value as GroupAnswers["vatRate"] })
              }
            >
              {["0", "4", "10", "21"].map((x) => (
                <option key={x} value={x}>
                  {x}%
                </option>
              ))}
            </select>
          </label>
          <label>
            {tr("Idioma de las facturas", "Invoice language")}
            <select
              value={v.language}
              onChange={(e) =>
                c({ ...v, language: e.target.value as "en" | "es" })
              }
            >
              <option value="es">Español</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      ),
    },
    {
      id: "logo",
      question: tr(
        "¿Quieres añadir un logotipo?",
        "Would you like to add a logo?",
      ),
      description: tr(
        "El logotipo aparecerá en tus documentos. Puedes añadirlo ahora o hacerlo más tarde.",
        "Your logo will appear on your documents. You can add it now or later.",
      ),
      validate: () =>
        picking
          ? tr(
              "Espera a que termine la imagen.",
              "Wait for the image to finish.",
            )
          : undefined,
      summary: () => photo?.name || none,
      skip: (v) => {
        setPhoto(null);
        return v;
      },
      render: () => (
        <>
          {preview && (
            <img
              className="conversation-logo"
              src={preview}
              alt={tr("Vista previa del logotipo", "Logo preview")}
            />
          )}
          <label>
            {tr("Logotipo (opcional)", "Logo (optional)")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setPicking(true);
                try {
                  await imageMime(file, false);
                  if (alive.current) {
                    setPhoto(file);
                    setError("");
                  }
                } catch {
                  if (alive.current)
                    setError(
                      tr(
                        "Selecciona una imagen PNG, JPEG o WebP válida de hasta 10 MB.",
                        "Choose a valid PNG, JPEG or WebP image up to 10 MB.",
                      ),
                    );
                } finally {
                  if (alive.current) setPicking(false);
                }
              }}
            />
          </label>
          <small>
            {tr(
              "La imagen se conserva solo mientras esta ventana está abierta.",
              "The image is kept only while this window is open.",
            )}
          </small>
        </>
      ),
    },
    {
      id: "members",
      question: tr(
        "¿Quieres invitar a tu equipo?",
        "Would you like to invite your team?",
      ),
      description: tr(
        "Añade personas ahora o continúa sin invitaciones. Podrás gestionarlas después.",
        "Invite people now or continue without invitations. You can manage them later.",
      ),
      validate: (v) =>
        validInvitations(v)
          ? undefined
          : tr(
              "Introduce correos válidos y sin duplicados, o elimina las filas vacías.",
              "Enter valid, unique emails or remove empty rows.",
            ),
      summary: (v) =>
        v.invitations.map((i) => `${i.email} (${i.role})`).join("\n") || none,
      skip: (v) => ({ ...v, invitations: [] }),
      render: (v, c) => (
        <>
          {v.invitations.map((invite, i) => (
            <div className="conversation-invite" key={i}>
              <label>
                {tr("Correo de invitación", "Invitation email")} {i + 1}
                <input
                  type="email"
                  value={invite.email}
                  onChange={(e) =>
                    c({
                      ...v,
                      invitations: v.invitations.map((x, n) =>
                        n === i ? { ...x, email: e.target.value } : x,
                      ),
                    })
                  }
                />
              </label>
              <label>
                {tr("Rol", "Role")} {i + 1}
                <select
                  value={invite.role}
                  onChange={(e) =>
                    c({
                      ...v,
                      invitations: v.invitations.map((x, n) =>
                        n === i
                          ? { ...x, role: e.target.value as typeof x.role }
                          : x,
                      ),
                    })
                  }
                >
                  <option value="member">{tr("Miembro", "Member")}</option>
                  <option value="co-admin">
                    {tr("Co-administrador", "Co-admin")}
                  </option>
                  <option value="admin">{tr("Administrador", "Admin")}</option>
                </select>
              </label>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  c({
                    ...v,
                    invitations: v.invitations.filter((_, n) => n !== i),
                  })
                }
              >
                {tr("Eliminar invitación", "Remove invitation")} {i + 1}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            disabled={v.invitations.length >= 25}
            onClick={() =>
              c({
                ...v,
                invitations: [...v.invitations, { email: "", role: "member" }],
              })
            }
          >
            {tr("Añadir invitación", "Add invitation")}
          </Button>
        </>
      ),
    },
  ];
  async function uploadPhoto(business: Business, signal: AbortSignal) {
    if (!photo) return;
    const id = entityId(business),
      mimeType = await imageMime(photo, false);
    const sas = groupUpload(
      await api.request(`/blob/groups/${encodeURIComponent(id)}/upload-sas`, {
        method: "POST",
        body: { mimeType, strategy: "versioned" },
        signal,
      }),
      id,
    );
    const response = await fetch(sas.uploadUrl, {
      method: "PUT",
      body: photo,
      credentials: "omit",
      headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": mimeType },
      signal,
    });
    if (!response.ok) throw Error("Image upload failed");
    await api.request(`/groups/${encodeURIComponent(id)}/photo`, {
      method: "PATCH",
      body: { blobName: sas.blobName },
      responseType: "none",
      signal,
    });
  }
  async function submit() {
    if (flight.current || picking || state.current.status === "uncertain")
      return;
    const controller = new AbortController();
    flight.current = controller;
    setBusy(true);
    setError("");
    let created = state.current.business;
    try {
      if (!created) {
        const body = groupCreationPayload(state.current.values, userId);
        persist({ ...state.current, status: "uncertain" });
        created = businessSchema.parse(
          await api.request("/groups", {
            method: "POST",
            body,
            signal: controller.signal,
          }),
        );
        if (created.ownerId !== userId) throw Error("Invalid owner");
        if (!alive.current) return;
        persist({ ...state.current, status: "created", business: created });
        cache.setQueryData<Business[]>(["businesses", userId], (rows) => [
          ...(rows || []).filter((row) => entityId(row) !== entityId(created!)),
          created!,
        ]);
      }
      await uploadPhoto(created, controller.signal);
      if (alive.current) setPhotoError(false);
    } catch (failure) {
      if (!alive.current) return;
      if (created && state.current.status === "created") {
        setPhotoError(true);
        setError(
          tr(
            "El grupo está creado, pero no se pudo guardar la imagen. Puedes reintentar o continuar sin ella.",
            "The group is created, but the image could not be saved. Retry or continue without it.",
          ),
        );
      } else if (
        failure instanceof ApiError &&
        [400, 401, 403, 409, 422].includes(failure.status)
      ) {
        persist({ ...state.current, status: "idle" });
        setError(
          tr(
            "No se pudo crear el grupo. Revisa los datos y tus permisos.",
            "The group could not be created. Review your details and permissions.",
          ),
        );
      } else if (state.current.status === "idle")
        setError(
          tr(
            "Revisa los datos antes de crear el grupo.",
            "Review the fields before creating the group.",
          ),
        );
      else
        setError(
          tr(
            "No se ha podido confirmar el resultado. Comprueba tus grupos antes de volver a crear uno.",
            "The result could not be confirmed. Check your groups before creating another.",
          ),
        );
    } finally {
      flight.current = null;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="conversation-dialog"
      aria-labelledby="create-group-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <header className="conversation-dialog-header">
        <div>
          <h1 id="create-group-title">
            <Building2 size={20} aria-hidden="true" />{" "}
            {tr("Crear grupo", "Create group")}
          </h1>
          <p>{tr("Asistente de configuración", "Setup guide")}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={busy}
          onClick={close}
          aria-label={tr("Cerrar", "Close")}
          title={tr("Cerrar", "Close")}
        >
          <X size={20} />
        </Button>
      </header>
      <div className="conversation-dialog-body">
        <p>
          {tr(
            "Tus respuestas se conservan en esta sesión del navegador. La imagen no se guarda en el borrador.",
            "Your answers are retained in this browser session. The image is not saved in the draft.",
          )}
        </p>
        {error && <p role="alert">{error}</p>}
        {saved.status === "created" && saved.business ? (
          <section>
            <h2>
              {tr("Grupo creado", "Group created")}: {saved.business.name}
            </h2>
            {saved.values.invitations.length > 0 && (
              <p>
                {tr(
                  "Las invitaciones se han incluido en la solicitud. Esto no confirma su entrega.",
                  "Invitations were included in the request. This does not confirm delivery.",
                )}
              </p>
            )}
            {photoError && photo && (
              <Button disabled={busy} onClick={() => void submit()}>
                {tr("Reintentar imagen", "Retry image")}
              </Button>
            )}
            <Button
              disabled={busy}
              onClick={() => {
                try {
                  sessionStorage.removeItem(key);
                } catch {
                  /* no storage */
                }
                onOpen(entityId(saved.business!));
                onClose();
              }}
            >
              {tr("Abrir grupo", "Open group")}
            </Button>
          </section>
        ) : (
          <>
            {saved.status === "uncertain" && !busy && (
              <p role="alert">
                {tr(
                  "Creación pendiente de verificar. No se volverá a enviar esta solicitud. Cierra y comprueba la lista de grupos.",
                  "Creation needs verification. This request will not be sent again. Close and check your group list.",
                )}
              </p>
            )}
            <ConversationalForm
              steps={steps}
              values={saved.values}
              onChange={update}
              locked={busy || saved.status === "uncertain"}
              onConfirm={() => void submit()}
              confirmLabel={tr(
                "Confirmar y crear grupo",
                "Confirm and create group",
              )}
            />
          </>
        )}
        {busy && <p role="status">{tr("Guardando…", "Saving…")}</p>}
      </div>
    </dialog>
  );
}
