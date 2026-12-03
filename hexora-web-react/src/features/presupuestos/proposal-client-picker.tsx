import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { parseClients } from "@/features/clients/contracts";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
export function ProposalClientPicker({
  groupId,
  scope,
  disabled,
  selectedId,
  name,
  onSelect,
}: {
  groupId: string;
  scope: string;
  disabled: boolean;
  selectedId: string;
  name: string;
  onSelect: (id: string, name: string) => void;
}) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [manual, setManual] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPage(0);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);
  const clients = useQuery({
    queryKey: ["business", scope, "proposal-clients", query, page],
    enabled: !disabled && !manual,
    queryFn: async ({ signal }) =>
      parseClients(
        await api.request(
          `/clients?${new URLSearchParams({ groupId, q: query, limit: "51", skip: String(page * 50) })}`,
          { signal },
        ),
        groupId,
      ),
  });
  return (
    <fieldset className="proposal-client-picker" disabled={disabled}>
      <legend>{tr("Cliente", "Client")}</legend>
      {name && (
        <p>
          {tr("Cliente del presupuesto", "Proposal client")}:{" "}
          <strong>{name}</strong>
        </p>
      )}
      <div className="actions">
        <Button
          type="button"
          variant="ghost"
          aria-pressed={!manual}
          onClick={() => setManual(false)}
        >
          {tr("Buscar cliente", "Search clients")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={manual}
          onClick={() => setManual(true)}
        >
          {tr("Usar nombre manual", "Use manual name")}
        </Button>
      </div>
      {manual ? (
        <label>
          {tr("Nombre manual del cliente", "Manual client name")}
          <input value={name} onChange={(e) => onSelect("", e.target.value)} />
        </label>
      ) : (
        <>
          <label>
            {tr("Buscar cliente por nombre", "Search client by name")}
            <input value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          {clients.isError ? (
            <p role="alert">
              {tr(
                "No se pudieron cargar los clientes.",
                "Clients could not be loaded.",
              )}
              <Button type="button" onClick={() => void clients.refetch()}>
                {tr("Reintentar", "Retry")}
              </Button>
            </p>
          ) : clients.isFetching ? (
            <p role="status">{tr("Cargando…", "Loading…")}</p>
          ) : (
            <>
              <ul className="proposal-client-results">
                {clients.data?.slice(0, 50).map((client) => (
                  <li key={client.id}>
                    <Button
                      type="button"
                      variant="ghost"
                      aria-pressed={selectedId === client.id}
                      onClick={() => {
                        onSelect(
                          client.id,
                          client.billing?.legalName || client.name,
                        );
                        setSearch("");
                      }}
                    >
                      {client.name}
                    </Button>
                  </li>
                ))}
              </ul>
              {clients.data?.length === 0 && (
                <p>
                  {tr(
                    "Sin resultados. Puedes usar un nombre manual.",
                    "No results. You can use a manual name.",
                  )}
                </p>
              )}
              <div className="actions">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!page}
                  onClick={() => setPage(page - 1)}
                >
                  {tr("Anterior", "Previous")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={(clients.data?.length || 0) <= 50}
                  onClick={() => setPage(page + 1)}
                >
                  {tr("Siguiente", "Next")}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </fieldset>
  );
}
