import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { RefreshCw, UserPlus, X } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { api } from "@/services/api";
import { entityId } from "@/services/contracts";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { IdentityAvatar } from "@/components/identity-avatar";
import { DataTable } from "@/components/data-table";
import { RowActions } from "@/components/row-actions";
import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import {
  CompactPageToolbar,
  ToolbarAction,
} from "@/components/compact-page-toolbar";
import { useBusinessManagement } from "./use-business-management";
import {
  memberSchema,
  membersMetaSchema,
  parseInvitations,
  canManageMember,
  assignableRoles,
} from "./business-management-contracts";
import "./business-management.css";
export function BusinessMembers() {
  const m = useBusinessManagement("businessMembers"),
    { tr, t } = m,
    { business } = useBusiness();
  const tab = m.view.tab || "members",
    search = m.view.search || "",
    status = m.view.status || "";
  const setTab = (v: string) => m.setView("tab", v),
    setSearch = (v: string) => m.setView("search", v),
    setStatus = (v: string) => m.setView("status", v);
  const memberQuery = useQuery({
    queryKey: ["business", m.scope, "memberManagement"],
    enabled: m.canEdit,
    retry: false,
    queryFn: async ({ signal }) => {
      const [meta, profiles] = await Promise.all([
        api.request(`${m.base}/members`, { signal }),
        api.request(`${m.base}/members/profiles`, {
          method: "POST",
          body: {},
          signal,
        }),
      ]);
      const membership = membersMetaSchema.parse(meta),
        users = z.array(memberSchema).parse(profiles);
      if (membership.groupId !== m.groupId)
        throw new Error("Business mismatch");
      const byId = new Map(users.map((u) => [entityId(u), u]));
      return {
        meta: membership,
        users: [...new Set(membership.userIds)].map(
          (id) =>
            byId.get(id) || {
              id,
              name: null,
              userName: null,
              email: null,
              photoUrl: null,
            },
        ),
      };
    },
  });
  const invitationQuery = useQuery({
    queryKey: ["business", m.scope, "invitationManagement"],
    enabled: m.canEdit,
    retry: false,
    queryFn: async ({ signal }) =>
      parseInvitations(
        await api.request(
          `/invitations/group/${encodeURIComponent(m.groupId)}`,
          { signal },
        ),
        m.groupId,
      ),
  });
  const query = tab === "members" ? memberQuery : invitationQuery;
  const refresh = () =>
    Promise.all([memberQuery.refetch(), invitationQuery.refetch()]);
  const roles = assignableRoles(m.role || ""),
    v = m.draft?.values || {};
  const roleLabel = (role: string) =>
    ({
      owner: tr("Owner", "Propietario"),
      admin: tr("Administrator", "Administrador"),
      "co-admin": tr("Co-administrator", "Coadministrador"),
      member: tr("Member", "Miembro"),
    })[role] || role;
  const statusLabel = (s: string) =>
    ({
      pending: tr("Pending", "Pendiente"),
      accepted: tr("Accepted", "Aceptada"),
      declined: tr("Declined", "Rechazada"),
      expired: tr("Expired", "Caducada"),
      revoked: tr("Revoked", "Revocada"),
    })[s.toLowerCase()] || s;
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const users = (memberQuery.data?.users || []).filter((u) =>
    normalize([u.name, u.userName, u.email, entityId(u)].join(" ")).includes(
      normalize(search),
    ),
  );
  const invites = (invitationQuery.data || []).filter(
    (i) =>
      (!status || i.status.toLowerCase() === status) &&
      normalize([i.email, i.userId, roleLabel(i.role)].join(" ")).includes(
        normalize(search),
      ),
  );
  const deliveryWarning = tr(
    "Invitation saved, but email delivery failed. Review it and use Resend; do not create another invitation.",
    "Invitación guardada, pero falló el correo. Revísala y utiliza Reenviar; no crees otra invitación.",
  );
  function editRole(id: string, role: string, name: string, mode: string) {
    if (m.locked || (m.draft?.dirty && !confirm(t("docLeave")))) return;
    m.patch({ values: { mode, id, role, name }, dirty: false, message: "" });
  }
  function action(
    path: string,
    method: string,
    body: unknown,
    question: string,
    success: string,
  ) {
    if (m.locked) return;
    if (!confirm(question)) return;
    void m.run(
      async (signal) => {
        const result = await api.request(path, { method, body, signal });
        const delivery = z
          .object({
            delivery: z.object({ sent: z.boolean().optional() }).optional(),
          })
          .passthrough()
          .safeParse(result);
        if (delivery.success && delivery.data.delivery?.sent === false) {
          return { warning: deliveryWarning };
        }
      },
      false,
      success,
    );
  }
  if (m.accessLoading) return <State>{t("loading")}</State>;
  if (m.accessError)
    return (
      <State error>
        {tr("Unable to check your access.", "No se pudo comprobar tu acceso.")}
        <Button onClick={() => void m.retryAccess()}>{t("retry")}</Button>
      </State>
    );
  if (!m.canEdit)
    return <State>{tr("Access denied.", "Acceso denegado.")}</State>;
  return (
    <TableWorkspaceLayout
      className="business-management business-members"
      fullHeight={!v.mode}
    >
      <h2>{tr("Members", "Miembros")}</h2>
      <p className="business-members-help">
        {tr(
          "Invite people to join this business. You can change their business role or remove their access; account details are managed by each person.",
          "Invita a personas a esta empresa. Puedes cambiar su rol o retirar su acceso; cada persona gestiona los datos de su cuenta.",
        )}
      </p>
      <CompactPageToolbar
        tabs={
          <div className="section-tabs">
            {["members", "invitations"].map((key) => (
              <Button
                variant="ghost"
                key={key}
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
              >
                {key === "members"
                  ? tr("Members", "Miembros")
                  : tr("Invitations", "Invitaciones")}
              </Button>
            ))}
          </div>
        }
        search={
          <input
            aria-label={tr(
              "Search members or invitations",
              "Buscar miembros o invitaciones",
            )}
            placeholder={tr("Search name or email…", "Buscar nombre o correo…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
        filters={
          tab === "invitations" ? (
            <select
              aria-label={tr("Invitation status", "Estado de la invitación")}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">
                {tr("All statuses", "Todos los estados")}
              </option>
              {["pending", "accepted", "declined", "expired", "revoked"].map(
                (s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ),
              )}
            </select>
          ) : null
        }
        activeFilterCount={
          Number(!!search) + Number(tab === "invitations" && !!status)
        }
        onClear={() => {
          setSearch("");
          setStatus("");
        }}
        actions={
          <ToolbarAction
            label={t("refresh")}
            disabled={query.isFetching || !!m.draft?.busy}
            onClick={() => void query.refetch()}
          >
            <RefreshCw size={18} />
          </ToolbarAction>
        }
        primary={
          <Button
            disabled={m.locked || !roles.length}
            onClick={() => {
              if (!m.draft?.dirty || confirm(t("docLeave")))
                m.patch({
                  values: { mode: "invite", email: "", role: roles[0] },
                  dirty: false,
                  message: "",
                });
            }}
          >
            <UserPlus size={18} />
            {tr("Invite member", "Invitar miembro")}
          </Button>
        }
      />
      {m.notice && (
        <div
          className={`business-member-toast ${m.notice.tone}`}
          role={m.notice.tone === "error" ? "alert" : "status"}
        >
          <span>{m.notice.message}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={tr("Dismiss notification", "Cerrar notificación")}
            onClick={m.dismissNotice}
          >
            <X size={18} />
          </Button>
        </div>
      )}
      {m.draft?.message && (
        <p
          className="business-members-feedback"
          role={m.notice ? undefined : "status"}
        >
          {m.draft.message}
        </p>
      )}
      {(v.mode === "memberRole" || v.mode === "invitationRole") && (
        <form
          className="business-management-form table-workspace-editor"
          onSubmit={(e) => {
            e.preventDefault();
            if (m.locked || !roles.includes(v.role)) return;
            const targetRole =
              v.mode === "memberRole"
                ? memberQuery.data?.meta.userRoles[v.id]
                : invitationQuery.data?.find((i) => entityId(i) === v.id)?.role;
            if (
              !targetRole ||
              !canManageMember(
                m.role || "",
                targetRole,
                m.userId,
                v.id,
                business.ownerId,
              )
            ) {
              m.patch({
                message: tr(
                  "This role can no longer be edited. Refresh the list and review permissions.",
                  "Ya no se puede editar este rol. Actualiza la lista y revisa los permisos.",
                ),
              });
              return;
            }
            if (
              !confirm(
                tr(
                  `Change the role for ${v.name} to ${roleLabel(v.role)}?`,
                  `¿Cambiar el rol de ${v.name} a ${roleLabel(v.role)}?`,
                ),
              )
            )
              return;
            void m.run(
              async (signal) => {
                await api.request(
                  v.mode === "memberRole"
                    ? `${m.base}/users/${encodeURIComponent(v.id)}/role`
                    : `/invitations/${encodeURIComponent(v.id)}/role`,
                  { method: "PATCH", body: { role: v.role }, signal },
                );
                m.patch({ values: {}, dirty: false });
              },
              false,
              tr("Role updated.", "Rol actualizado."),
            );
          }}
        >
          <fieldset disabled={m.locked}>
            <legend>
              {tr("Edit role", "Editar rol")} · {v.name}
            </legend>
            <div className="business-management-fields">
              <label>
                {tr("Role", "Rol")}
                <select
                  autoFocus
                  value={v.role}
                  onChange={(e) => m.update("role", e.target.value)}
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {roleLabel(role)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="business-management-actions">
              <Button type="submit" disabled={!m.draft?.dirty}>
                {m.draft?.busy
                  ? tr("Saving…", "Guardando…")
                  : tr("Save role", "Guardar rol")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (!m.draft?.dirty || confirm(t("docLeave")))
                    m.patch({ values: {}, dirty: false });
                }}
              >
                {tr("Cancel", "Cancelar")}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {m.draft?.uncertain && (
        <Button
          onClick={async () => {
            const results = await refresh();
            if (
              results.every((result) => result.isSuccess) &&
              confirm(
                tr(
                  "I have reviewed the members and invitations. Enable changes again?",
                  "He revisado los miembros e invitaciones. ¿Volver a habilitar los cambios?",
                ),
              )
            )
              m.patch({ uncertain: false });
          }}
        >
          {tr("Review result", "Revisar resultado")}
        </Button>
      )}
      {v.mode === "invite" && (
        <form
          className="business-management-form table-workspace-editor"
          onSubmit={(e) => {
            e.preventDefault();
            if (m.locked) return;
            const email = String(v.email || "")
              .trim()
              .toLowerCase();
            if (!z.email().safeParse(email).success) {
              m.patch({
                message: tr(
                  "Enter a valid email address.",
                  "Introduce un correo electrónico válido.",
                ),
              });
              return;
            }
            if (
              memberQuery.data?.users.some(
                (u) => u.email?.toLowerCase() === email,
              ) ||
              invitationQuery.data?.some(
                (i) =>
                  i.email?.toLowerCase() === email &&
                  i.status.toLowerCase() === "pending",
              )
            ) {
              m.patch({
                message: tr(
                  "This person is already a member or has a pending invitation. Review the lists before sending again.",
                  "Esta persona ya es miembro o tiene una invitación pendiente. Revisa las listas antes de volver a enviar.",
                ),
              });
              return;
            }
            if (
              !roles.includes(v.role) ||
              !confirm(
                tr(
                  `Send an invitation to ${v.email}?`,
                  `¿Enviar una invitación a ${v.email}?`,
                ),
              )
            )
              return;
            void m.run(
              async (signal) => {
                const result = z
                  .object({
                    delivery: z
                      .object({ sent: z.boolean().optional() })
                      .optional(),
                  })
                  .passthrough()
                  .parse(
                    await api.request("/invitations", {
                      method: "POST",
                      body: {
                        groupId: m.groupId,
                        email,
                        role: v.role,
                      },
                      signal,
                    }),
                  );
                // A successful HTTP response must still belong to this business.
                parseInvitations([result], m.groupId);
                m.patch({ values: {} });
                setTab("invitations");
                setSearch("");
                setStatus("");
                if (result.delivery?.sent === false)
                  return { warning: deliveryWarning };
              },
              false,
              tr(
                "Invitation created. The person must accept it to become a member.",
                "Invitación creada. La persona debe aceptarla para ser miembro.",
              ),
            );
          }}
        >
          <fieldset disabled={m.locked}>
            <legend>{tr("Invite member", "Invitar miembro")}</legend>
            <div className="business-management-fields">
              <label>
                {tr("Email", "Correo electrónico")}
                <input
                  type="email"
                  autoComplete="email"
                  autoFocus
                  maxLength={254}
                  required
                  value={v.email}
                  onChange={(e) => m.update("email", e.target.value)}
                />
              </label>
              <label>
                {tr("Role", "Rol")}
                <select
                  value={v.role}
                  onChange={(e) => m.update("role", e.target.value)}
                >
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {roleLabel(r)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="business-management-actions">
              <Button type="submit">
                {m.draft?.busy
                  ? tr("Sending…", "Enviando…")
                  : tr("Send invitation", "Enviar invitación")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (!m.draft?.dirty || confirm(t("docLeave")))
                    m.patch({ values: {}, dirty: false });
                }}
              >
                {tr("Cancel", "Cancelar")}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {m.draft?.busy && (
        <p role="status">
          {tr(
            "Saving changes… Please wait.",
            "Guardando cambios… Espera un momento.",
          )}
        </p>
      )}
      {query.isError && query.data && (
        <p role="alert">
          {tr(
            "Refresh failed. Showing the last loaded data; refresh before making further changes.",
            "No se pudo actualizar. Se muestran los últimos datos cargados; actualiza antes de realizar más cambios.",
          )}
        </p>
      )}
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError && !query.data ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <div className="table-scroll">
          <DataTable>
            <thead>
              <tr>
                <th>{tr("Name / email", "Nombre / correo")}</th>
                <th>{tr("Role", "Rol")}</th>
                <th>{tr("Status", "Estado")}</th>
                <th data-column="actions">{tr("Actions", "Acciones")}</th>
              </tr>
            </thead>
            <tbody>
              {tab === "members"
                ? users.map((u) => {
                    const id = entityId(u),
                      role =
                        id === business.ownerId
                          ? "owner"
                          : memberQuery.data?.meta.userRoles[id] || "",
                      allowed = canManageMember(
                        m.role || "",
                        role,
                        m.userId,
                        id,
                        business.ownerId,
                      );
                    return (
                      <tr key={id}>
                        <td>
                          <div className="business-member-identity">
                            <IdentityAvatar
                              kind="person"
                              name={
                                u.name ||
                                u.userName ||
                                u.email ||
                                tr("Member", "Miembro")
                              }
                              photoUrl={u.photoUrl}
                            />
                            <span>
                              {u.name ||
                                u.userName ||
                                u.email ||
                                tr(
                                  "Profile unavailable",
                                  "Perfil no disponible",
                                )}
                              <small>
                                {u.email ||
                                  tr(
                                    "No email available",
                                    "Correo no disponible",
                                  )}
                              </small>
                            </span>
                          </div>
                        </td>
                        <td>{roleLabel(role) || "—"}</td>
                        <td>
                          {id === m.userId
                            ? tr("You", "Tú")
                            : tr("Active", "Activo")}
                        </td>
                        <td data-column="actions">
                          {allowed && (
                            <RowActions name={u.name || u.email || id}>
                              <Button
                                role="menuitem"
                                variant="ghost"
                                disabled={m.locked}
                                onClick={() =>
                                  editRole(
                                    id,
                                    role,
                                    u.name || u.email || id,
                                    "memberRole",
                                  )
                                }
                              >
                                {tr("Edit role", "Editar rol")}
                              </Button>
                              <Button
                                role="menuitem"
                                variant="secondary"
                                disabled={m.locked}
                                onClick={() =>
                                  action(
                                    `${m.base}/users/${encodeURIComponent(id)}`,
                                    "DELETE",
                                    undefined,
                                    tr(
                                      `Remove ${u.name || u.email || id} from this business? They will lose access. Their account will remain.`,
                                      `¿Retirar a ${u.name || u.email || id} de esta empresa? Perderá el acceso. Su cuenta se conservará.`,
                                    ),
                                    tr(
                                      "Member removed from the business.",
                                      "Miembro retirado de la empresa.",
                                    ),
                                  )
                                }
                              >
                                {tr("Remove", "Eliminar")}
                              </Button>
                            </RowActions>
                          )}
                        </td>
                      </tr>
                    );
                  })
                : invites.map((i) => {
                    const id = entityId(i),
                      pending = i.status.toLowerCase() === "pending",
                      expired = i.status.toLowerCase() === "expired",
                      allowed = roles.includes(i.role);
                    return (
                      <tr key={id}>
                        <td>
                          {i.email ||
                            i.userId ||
                            tr(
                              "Recipient unavailable",
                              "Destinatario no disponible",
                            )}
                          {i.sendingDate && (
                            <small>
                              {tr("Created", "Creada")}:{" "}
                              {i.sendingDate.slice(0, 10)}
                            </small>
                          )}
                        </td>
                        <td>{roleLabel(i.role)}</td>
                        <td>
                          {statusLabel(i.status)}
                          {i.expiresAt && (
                            <small>
                              {tr("Expires", "Caduca")}:{" "}
                              {i.expiresAt.slice(0, 10)}
                            </small>
                          )}
                          {i.meta?.deliveryStatus === "failed" && (
                            <small className="business-member-delivery-error">
                              {tr(
                                "Email failed · use Resend",
                                "Error de correo · utiliza Reenviar",
                              )}
                            </small>
                          )}
                        </td>
                        <td data-column="actions">
                          {(pending || expired) && allowed && (
                            <RowActions name={i.email || i.userId || id}>
                              {pending && (
                                <Button
                                  role="menuitem"
                                  variant="ghost"
                                  disabled={m.locked}
                                  onClick={() =>
                                    editRole(
                                      id,
                                      i.role,
                                      i.email || i.userId || id,
                                      "invitationRole",
                                    )
                                  }
                                >
                                  {tr("Edit role", "Editar rol")}
                                </Button>
                              )}
                              <Button
                                role="menuitem"
                                variant="secondary"
                                disabled={m.locked}
                                onClick={() =>
                                  action(
                                    `/invitations/${encodeURIComponent(id)}/resend`,
                                    "POST",
                                    {},
                                    tr(
                                      "Resend this invitation?",
                                      "¿Reenviar esta invitación?",
                                    ),
                                    tr(
                                      "Invitation resend completed. Check the recipient's inbox.",
                                      "Reenvío de invitación completado. Revisa la bandeja del destinatario.",
                                    ),
                                  )
                                }
                              >
                                {tr("Resend", "Reenviar")}
                              </Button>
                              <Button
                                role="menuitem"
                                variant="secondary"
                                disabled={m.locked}
                                onClick={() =>
                                  action(
                                    `/invitations/${encodeURIComponent(id)}/revoke`,
                                    "POST",
                                    {},
                                    tr(
                                      "Revoke this invitation? It can no longer be accepted.",
                                      "¿Revocar esta invitación? Ya no se podrá aceptar.",
                                    ),
                                    tr(
                                      "Invitation revoked.",
                                      "Invitación revocada.",
                                    ),
                                  )
                                }
                              >
                                {tr("Revoke", "Revocar")}
                              </Button>
                            </RowActions>
                          )}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </DataTable>
          {!(tab === "members" ? users : invites).length && (
            <State>
              {search || (tab === "invitations" && status)
                ? tr(
                    "No matches. Clear the filters or try another name or email.",
                    "No hay coincidencias. Borra los filtros o prueba otro nombre o correo.",
                  )
                : tab === "invitations"
                  ? tr(
                      "No invitations yet. Invite a member to get started.",
                      "Todavía no hay invitaciones. Invita a un miembro para empezar.",
                    )
                  : tr(
                      "No members to display. Refresh to reload this business.",
                      "No hay miembros que mostrar. Actualiza para recargar esta empresa.",
                    )}
            </State>
          )}
        </div>
      )}
      {query.isSuccess && (
        <div className="business-members-count">
          {tab === "members"
            ? tr(
                `${users.length} of ${memberQuery.data?.users.length ?? 0} members`,
                `${users.length} de ${memberQuery.data?.users.length ?? 0} miembros`,
              )
            : tr(
                `${invites.length} of ${invitationQuery.data?.length ?? 0} invitations`,
                `${invites.length} de ${invitationQuery.data?.length ?? 0} invitaciones`,
              )}
        </div>
      )}
    </TableWorkspaceLayout>
  );
}
