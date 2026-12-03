import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { RefreshCw, UserPlus } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { api } from "@/services/api";
import { entityId } from "@/services/contracts";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { IdentityAvatar } from "@/components/identity-avatar";
import { DataTable } from "@/components/data-table";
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
  const query = useQuery({
    queryKey: ["business", m.scope, "memberManagement"],
    enabled: m.canEdit,
    retry: false,
    queryFn: async ({ signal }) => {
      const [meta, profiles, invitations] = await Promise.all([
        api.request(`${m.base}/members`, { signal }),
        api.request(`${m.base}/members/profiles`, {
          method: "POST",
          body: {},
          signal,
        }),
        api.request(`/invitations/group/${encodeURIComponent(m.groupId)}`, {
          signal,
        }),
      ]);
      const membership = membersMetaSchema.parse(meta),
        users = z.array(memberSchema).parse(profiles);
      return {
        meta: membership,
        users: users.filter((u) => membership.userIds.includes(entityId(u))),
        invitations: parseInvitations(invitations, m.groupId),
      };
    },
  });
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
  const users = (query.data?.users || []).filter((u) =>
    [u.name, u.userName, u.email]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const invites = (query.data?.invitations || []).filter(
    (i) =>
      (!status || i.status.toLowerCase() === status) &&
      [i.email, i.userId, i.role]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  function action(
    path: string,
    method: string,
    body: unknown,
    question: string,
  ) {
    if (!confirm(question)) return;
    void m.run(async (signal) => {
      const result = await api.request(path, { method, body, signal });
      const delivery = z
        .object({
          delivery: z.object({ sent: z.boolean().optional() }).optional(),
        })
        .passthrough()
        .safeParse(result);
      if (delivery.success && delivery.data.delivery?.sent === false) {
        m.patch({
          message: tr(
            "Invitation saved, but email delivery failed.",
            "Invitación guardada, pero falló el envío del correo.",
          ),
        });
        throw Error("DELIVERY_FAILED");
      }
    });
  }
  if (!m.canEdit)
    return <State>{tr("Access denied.", "Acceso denegado.")}</State>;
  return (
    <TableWorkspaceLayout className="business-management">
      <h2>{tr("Members", "Miembros")}</h2>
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
        activeFilterCount={Number(!!search) + Number(!!status)}
        onClear={() => {
          setSearch("");
          setStatus("");
        }}
        actions={
          <ToolbarAction
            label={t("refresh")}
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
      {m.draft?.message && <p role="status">{m.draft.message}</p>}
      {m.draft?.uncertain && (
        <Button
          onClick={async () => {
            const result = await query.refetch();
            if (
              result.isSuccess &&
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
            void m.run(async (signal) => {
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
                      email: v.email.trim(),
                      role: v.role,
                    },
                    signal,
                  }),
                );
              m.patch({ values: {} });
              if (result.delivery?.sent === false)
                throw Error("DELIVERY_FAILED");
            });
          }}
        >
          <fieldset disabled={m.locked}>
            <legend>{tr("Invite member", "Invitar miembro")}</legend>
            <div className="business-management-fields">
              <label>
                {tr("Email", "Correo electrónico")}
                <input
                  type="email"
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
                {tr("Send invitation", "Enviar invitación")}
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
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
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
                <th>{tr("Actions", "Acciones")}</th>
              </tr>
            </thead>
            <tbody>
              {tab === "members"
                ? users.map((u) => {
                    const id = entityId(u),
                      role =
                        id === business.ownerId
                          ? "owner"
                          : query.data.meta.userRoles[id] || "",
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
                              name={u.name || u.userName || id}
                              photoUrl={u.photoUrl}
                            />
                            <span>
                              {u.name || u.userName || id}
                              <small>{u.email}</small>
                            </span>
                          </div>
                        </td>
                        <td>{roleLabel(role) || "—"}</td>
                        <td>{tr("Member", "Miembro")}</td>
                        <td>
                          {allowed && (
                            <div className="business-management-actions">
                              <select
                                aria-label={tr(
                                  `Role for ${u.name || u.userName}`,
                                  `Rol de ${u.name || u.userName}`,
                                )}
                                disabled={m.locked}
                                value={role}
                                onChange={(e) =>
                                  action(
                                    `${m.base}/users/${encodeURIComponent(id)}/role`,
                                    "PATCH",
                                    { role: e.target.value },
                                    tr(
                                      "Save this role change?",
                                      "¿Guardar este cambio de rol?",
                                    ),
                                  )
                                }
                              >
                                {roles.map((r) => (
                                  <option key={r} value={r}>
                                    {roleLabel(r)}
                                  </option>
                                ))}
                              </select>
                              <Button
                                variant="secondary"
                                disabled={m.locked}
                                onClick={() =>
                                  action(
                                    `${m.base}/users/${encodeURIComponent(id)}`,
                                    "DELETE",
                                    undefined,
                                    tr(
                                      "Remove this member from the business?",
                                      "¿Eliminar este miembro de la empresa?",
                                    ),
                                  )
                                }
                              >
                                {tr("Remove", "Eliminar")}
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                : invites.map((i) => {
                    const id = entityId(i),
                      pending = i.status.toLowerCase() === "pending",
                      allowed = roles.includes(i.role);
                    return (
                      <tr key={id}>
                        <td>
                          {i.email || i.userId}
                          <small>{i.sendingDate?.slice(0, 10)}</small>
                        </td>
                        <td>{roleLabel(i.role)}</td>
                        <td>
                          {statusLabel(i.status)}
                          <small>{i.expiresAt?.slice(0, 10)}</small>
                        </td>
                        <td>
                          {pending && allowed && (
                            <div className="business-management-actions">
                              <select
                                disabled={m.locked}
                                aria-label={tr(
                                  `Role for ${i.email}`,
                                  `Rol de ${i.email}`,
                                )}
                                value={i.role}
                                onChange={(e) =>
                                  action(
                                    `/invitations/${encodeURIComponent(id)}/role`,
                                    "PATCH",
                                    { role: e.target.value },
                                    tr(
                                      "Change the invitation role?",
                                      "¿Cambiar el rol de la invitación?",
                                    ),
                                  )
                                }
                              >
                                {roles.map((r) => (
                                  <option key={r} value={r}>
                                    {roleLabel(r)}
                                  </option>
                                ))}
                              </select>
                              <Button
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
                                  )
                                }
                              >
                                {tr("Resend", "Reenviar")}
                              </Button>
                              <Button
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
                                  )
                                }
                              >
                                {tr("Revoke", "Revocar")}
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </DataTable>
          {!(tab === "members" ? users : invites).length && (
            <State>{tr("No results.", "Sin resultados.")}</State>
          )}
        </div>
      )}
    </TableWorkspaceLayout>
  );
}
