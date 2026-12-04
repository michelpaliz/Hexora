import { useLocale } from "@/i18n";
import { EditingSurface } from "@/components/surfaces";
import type { DocumentForm } from "./document-contracts";
import "./issued-invoice-billing.css";
const common = [
  ["legalName", "Razón social", "Legal name"],
  ["taxId", "NIF / CIF", "Tax ID"],
  ["addressStreet", "Dirección", "Address"],
  ["addressCity", "Ciudad", "City"],
  ["addressProvince", "Provincia", "Province"],
  ["addressPostalCode", "Código postal", "Postal code"],
  ["addressCountry", "País", "Country"],
  ["email", "Correo electrónico", "Email"],
];
export function IssuedInvoiceBilling({
  form,
  onChange,
}: {
  form: DocumentForm;
  onChange: (patch: Partial<DocumentForm>) => void;
}) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const reassigned = form.clientId !== form.source?.clientId;
  return (
    <EditingSurface className="document-section issued-billing">
      <details>
        <summary>
          {tr("Datos fiscales de la factura", "Invoice billing details")}
        </summary>
        <p>
          {tr(
            "Estos cambios afectan solo a esta factura y se guardan con un motivo y confirmación. No modifican la ficha del cliente ni los datos de la empresa.",
            "These changes apply only to this invoice and are saved with a reason and confirmation. They do not change the client or business records.",
          )}
        </p>
        {(["clientSnapshot", "issuerSnapshot"] as const).map((key) => (
          <fieldset key={key} disabled={key === "clientSnapshot" && reassigned}>
            <legend>
              {key === "clientSnapshot"
                ? tr("Cliente", "Client")
                : tr("Emisor", "Issuer")}
            </legend>
            {key === "clientSnapshot" && reassigned ? (
              <p>
                {tr(
                  "Al guardar se usarán los datos fiscales del nuevo cliente. Después podrás corregirlos en esta factura.",
                  "Saving will use the new client’s billing details. You can then correct them on this invoice.",
                )}
              </p>
            ) : (
              <div className="issued-billing-grid">
                {[
                  ...common,
                  ...(key === "clientSnapshot"
                    ? [["phone", "Teléfono", "Phone"]]
                    : [
                        ["website", "Web", "Website"],
                        ["iban", "IBAN", "IBAN"],
                      ]),
                ].map(([field, es, en]) => (
                  <label key={field}>
                    {tr(es, en)}
                    <input
                      value={
                        typeof form[key]?.[field] === "string"
                          ? form[key][field]
                          : ""
                      }
                      onChange={(event) =>
                        onChange({
                          [key]: { ...form[key], [field]: event.target.value },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        ))}
      </details>
    </EditingSurface>
  );
}
