import { confirmMessage } from "@/components/confirmation";
import { ProposalSeasons, seasonKeys } from "./proposal-seasons";
import { RowActions } from "@/components/row-actions";
import {
  RichTextField,
  RichTextScope,
  RichTextToolbar,
  type RichTextCapabilities,
} from "@/components/rich-text/rich-text-editor";
import { useState, type ReactNode } from "react";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { proposalVariables, type ProposalContent } from "./template-contracts";
import ProposalImages from "./proposal-images";
/** Long fields additionally support explicit line breaks, as before. */
const multilineCapabilities: RichTextCapabilities = {
  bold: true,
  italic: true,
  lineBreak: true,
  variables: true,
};
export function ProposalContentFields(
  props: Parameters<typeof ContentFields>[0],
) {
  return (
    <RichTextScope>
      <ContentFields {...props} />
    </RichTextScope>
  );
}
function ContentFields({
  content,
  onChange,
  disabled,
  panel,
  clientManaged = false,
  configExtra,
}: {
  content: ProposalContent;
  onChange: (content: ProposalContent) => void;
  disabled: boolean;
  clientManaged?: boolean;
  panel?: "base" | "data" | "sections" | "images";
  /** Compact controls shown beside name/watermark (e.g. default template). */
  configExtra?: ReactNode;
}) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const [images, setImages] = useState(false);
  const patch = (p: Partial<ProposalContent>) => onChange({ ...content, ...p });
  const variables = proposalVariables(content);
  return (
    <fieldset className="proposal-fields" disabled={disabled}>
      <div
        hidden={!!panel && panel !== "base"}
        className="proposal-field-panel"
      >
        <div className="proposal-config-row">
          {(
            [
              ["name", tr("Nombre", "Name")],
              ["watermark", tr("Marca de agua", "Watermark")],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                value={String(content[key] || "")}
                onChange={(e) => patch({ [key]: e.target.value })}
              />
            </label>
          ))}
          {configExtra}
        </div>
        <section
          className="proposal-document-editor"
          aria-label={tr("Contenido del documento", "Document content")}
        >
          {panel && (
            <RichTextToolbar
              className="proposal-sticky-toolbar"
              variables={variables}
            />
          )}
          <RichTextField
            label={tr("Título", "Title")}
            value={content.title}
            onChange={(title) => patch({ title })}
          />
          <RichTextField
            label={tr("Subtítulo", "Subtitle")}
            value={content.subtitle}
            onChange={(subtitle) => patch({ subtitle })}
          />
          <RichTextField
            label={tr("Introducción", "Introduction")}
            value={content.intro}
            onChange={(intro) => patch({ intro })}
            capabilities={multilineCapabilities}
            minRows={3}
            maxRows={16}
          />
        </section>
      </div>
      <div
        hidden={!!panel && panel !== "data"}
        className="proposal-field-panel"
      >
        <details open>
          <summary>{tr("Datos del documento", "Document fields")}</summary>
          <div className="proposal-fields-grid">
            {proposalVariables(content)
              .filter(
                (key) =>
                  !(
                    panel &&
                    (seasonKeys.includes(key) ||
                      key === "SERVICIO_MANTENIMIENTO" ||
                      (clientManaged && key === "CLIENTE"))
                  ),
              )
              .map((key) => {
                const metadata = content.variableFields?.find(
                  (f) => f.key === key,
                );
                const value =
                  content.variables[key] ?? metadata?.resolvedValue ?? "";
                if (value != null && typeof value === "object")
                  return (
                    <label key={key}>
                      {metadata?.label ||
                        (
                          {
                            TOTAL_MENSUAL: tr(
                              "Importe mensual (opcional)",
                              "Monthly amount (optional)",
                            ),
                            IMPORTE_MENSUAL: tr(
                              "Importe mensual (opcional)",
                              "Monthly amount (optional)",
                            ),
                          } as Record<string, string>
                        )[key] ||
                        key}
                      <textarea
                        readOnly
                        value={JSON.stringify(value, null, 2)}
                        aria-label={`${key} · ${tr("Configuración conservada", "Preserved configuration")}`}
                      />
                    </label>
                  );
                return (
                  <label key={key}>
                    {metadata?.label ||
                      (
                        {
                          TOTAL_MENSUAL: tr(
                            "Importe mensual (opcional)",
                            "Monthly amount (optional)",
                          ),
                          IMPORTE_MENSUAL: tr(
                            "Importe mensual (opcional)",
                            "Monthly amount (optional)",
                          ),
                        } as Record<string, string>
                      )[key] ||
                      key}
                    <input
                      disabled={
                        disabled ||
                        !!metadata?.isAutomatic ||
                        !!metadata?.calculation ||
                        !!content.computedVariables?.[key]
                      }
                      value={String(value)}
                      onChange={(e) =>
                        patch({
                          variables: {
                            ...content.variables,
                            [key]: e.target.value,
                          },
                        })
                      }
                    />
                  </label>
                );
              })}
          </div>
        </details>
        {panel && (
          <ProposalSeasons
            content={content}
            onChange={onChange}
            disabled={disabled}
          />
        )}
        <label>
          {tr("Diseño de página", "Page layout")}
          <select
            value={String(content.pageLayout || "garden_pool")}
            onChange={(e) => patch({ pageLayout: e.target.value })}
          >
            <option value="garden_pool">
              {tr("Jardín y piscina", "Garden and pool")}
            </option>
            <option value="cleaning_three_page">
              {tr("Limpieza · tres páginas", "Cleaning · three pages")}
            </option>
            {content.pageLayout &&
            !["garden_pool", "cleaning_three_page"].includes(
              String(content.pageLayout),
            ) ? (
              <option value={String(content.pageLayout)}>
                {String(content.pageLayout)}
              </option>
            ) : null}
          </select>
        </label>
        <details>
          <summary>{tr("Cabecera", "Header")}</summary>
          <div className="proposal-fields-grid">
            {["website", "instagram", "logoUrl"].map((key) => (
              <label key={key}>
                {key === "website"
                  ? tr("Sitio web", "Website")
                  : key === "logoUrl"
                    ? tr("URL del logotipo", "Logo URL")
                    : "Instagram"}
                <input
                  value={String(content.header[key] || "")}
                  onChange={(e) =>
                    patch({
                      header: { ...content.header, [key]: e.target.value },
                    })
                  }
                />
              </label>
            ))}
          </div>
        </details>
      </div>
      <div
        hidden={!!panel && panel !== "sections"}
        className="proposal-field-panel"
      >
        {panel === "sections" && (
          <RichTextToolbar
            className="proposal-sticky-toolbar proposal-section-toolbar"
            variables={variables}
          />
        )}
        <div className="proposal-section-heading">
          <h2>{tr("Secciones", "Sections")}</h2>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              patch({
                sections: [
                  ...content.sections,
                  {
                    key: crypto.randomUUID(),
                    title: "",
                    body: "",
                    items: [],
                    enabled: true,
                    order: content.sections.length + 1,
                  },
                ],
              })
            }
          >
            {tr("Añadir sección", "Add section")}
          </Button>
        </div>
        {content.sections.map((section, index) => {
          const edit = (value: Partial<typeof section>) =>
            patch({
              sections: content.sections.map((s, i) =>
                i === index ? { ...s, ...value } : s,
              ),
            });
          const move = (offset: number) => {
            const next = [...content.sections];
            [next[index], next[index + offset]] = [
              next[index + offset],
              next[index],
            ];
            patch({ sections: next.map((s, i) => ({ ...s, order: i + 1 })) });
          };
          const computed = Array.isArray(section.table?.computedColumns)
            ? (section.table.computedColumns as {
                targetIndex: number;
                readOnly?: boolean;
              }[])
            : [];
          return (
            <details
              className="proposal-section"
              key={section.key}
              open={!section.title}
            >
              <summary>
                {section.title || tr("Nueva sección", "New section")}
              </summary>
              <div className="actions">
                <label className="proposal-checkbox">
                  <input
                    type="checkbox"
                    checked={section.enabled}
                    onChange={(e) => edit({ enabled: e.target.checked })}
                  />
                  {tr("Incluir", "Include")}
                </label>
                <ProposalActions
                  label={section.title || tr("Nueva sección", "New section")}
                  actions={[
                    {
                      label: tr("Subir", "Move up"),
                      disabled: disabled || !index,
                      onSelect: () => move(-1),
                    },
                    {
                      label: tr("Bajar", "Move down"),
                      disabled:
                        disabled || index === content.sections.length - 1,
                      onSelect: () => move(1),
                    },
                    {
                      label: tr("Eliminar sección", "Remove section"),
                      destructive: true,
                      disabled,
                      onSelect: async () => {
                        if (
                          (await confirmMessage(tr(
                              "¿Eliminar esta sección del borrador?",
                              "Remove this section from the draft?",
                            ), "delete"))
                        )
                          patch({
                            sections: content.sections.filter(
                              (_, i) => i !== index,
                            ),
                          });
                      },
                    },
                  ]}
                />
              </div>
              <div className="proposal-document-editor">
                <RichTextField
                  label={tr("Título de sección", "Section title")}
                  value={section.title}
                  onChange={(title) => edit({ title })}
                />
                <RichTextField
                  label={tr("Contenido", "Content")}
                  value={section.body}
                  onChange={(body) => edit({ body })}
                  capabilities={multilineCapabilities}
                  minRows={3}
                  maxRows={16}
                />
              </div>
              {panel ? (
                <div className="proposal-list-items">
                  <h3>{tr("Elementos de la lista", "List items")}</h3>
                  {section.items.map((item, itemIndex) => (
                    <div key={itemIndex} className="proposal-list-item">
                      <input
                        aria-label={`${tr("Elemento", "Item")} ${itemIndex + 1} · ${section.title}`}
                        value={item}
                        onChange={(e) =>
                          edit({
                            items: section.items.map((v, i) =>
                              i === itemIndex ? e.target.value : v,
                            ),
                          })
                        }
                      />
                      <ProposalActions
                        label={`${tr("Elemento", "Item")} ${itemIndex + 1}`}
                        actions={[
                          {
                            label: tr("Subir", "Move up"),
                            disabled: disabled || !itemIndex,
                            onSelect: () => {
                              const items = [...section.items];
                              [items[itemIndex - 1], items[itemIndex]] = [
                                items[itemIndex],
                                items[itemIndex - 1],
                              ];
                              edit({ items });
                            },
                          },
                          {
                            label: tr("Bajar", "Move down"),
                            disabled:
                              disabled ||
                              itemIndex === section.items.length - 1,
                            onSelect: () => {
                              const items = [...section.items];
                              [items[itemIndex + 1], items[itemIndex]] = [
                                items[itemIndex],
                                items[itemIndex + 1],
                              ];
                              edit({ items });
                            },
                          },
                          {
                            label: tr("Eliminar elemento", "Remove item"),
                            destructive: true,
                            disabled,
                            onSelect: () =>
                              edit({
                                items: section.items.filter(
                                  (_, i) => i !== itemIndex,
                                ),
                              }),
                          },
                        ]}
                      />
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => edit({ items: [...section.items, ""] })}
                  >
                    {tr("Añadir elemento", "Add item")}
                  </Button>
                </div>
              ) : (
                <label>
                  {tr(
                    "Lista (un elemento por línea)",
                    "List (one item per line)",
                  )}
                  <textarea
                    value={section.items.join("\n")}
                    onChange={(e) =>
                      edit({ items: e.target.value.split("\n") })
                    }
                  />
                </label>
              )}
              {!section.table && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    edit({
                      table: {
                        columns: [
                          tr("Concepto", "Description"),
                          tr("Valor", "Value"),
                        ],
                        rows: [["", ""]],
                      },
                    })
                  }
                >
                  {tr("Añadir tabla", "Add table")}
                </Button>
              )}
              {section.table && (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        {section.table.columns.map((col, i) => (
                          <th key={i}>
                            <input
                              aria-label={`${tr("Columna", "Column")} ${i + 1}`}
                              value={col}
                              onChange={(e) =>
                                edit({
                                  table: {
                                    ...section.table!,
                                    columns: section.table!.columns.map(
                                      (v, j) => (i === j ? e.target.value : v),
                                    ),
                                  },
                                })
                              }
                            />
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, r) => (
                        <tr key={r}>
                          {section.table!.columns.map((col, c) => (
                            <td key={c}>
                              <input
                                aria-label={`${section.title} · ${r + 1} · ${col}`}
                                value={row[c] || ""}
                                disabled={
                                  disabled ||
                                  computed.some(
                                    (rule) =>
                                      rule.targetIndex === c &&
                                      rule.readOnly !== false,
                                  )
                                }
                                onChange={(e) =>
                                  edit({
                                    table: {
                                      ...section.table!,
                                      rows: section.table!.rows.map(
                                        (values, i) =>
                                          i === r
                                            ? section.table!.columns.map(
                                                (_, j) =>
                                                  j === c
                                                    ? e.target.value
                                                    : values[j] || "",
                                              )
                                            : values,
                                      ),
                                    },
                                  })
                                }
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      edit({
                        table: {
                          ...section.table!,
                          rows: [
                            ...section.table!.rows,
                            section.table!.columns.map(() => ""),
                          ],
                        },
                      })
                    }
                  >
                    {tr("Añadir fila", "Add row")}
                  </Button>
                </div>
              )}
            </details>
          );
        })}
      </div>
      <div
        hidden={!!panel && panel !== "images"}
        className="proposal-field-panel"
      >
        <details open={panel === "images" || undefined}>
          <summary>{tr("Imágenes del documento", "Document images")}</summary>
          {content.images.map((image, index) => (
            <div className="proposal-image-setting" key={image.slot}>
              <label className="proposal-checkbox">
                <input
                  type="checkbox"
                  checked={image.enabled}
                  onChange={(e) =>
                    patch({
                      images: content.images.map((v, i) =>
                        i === index ? { ...v, enabled: e.target.checked } : v,
                      ),
                    })
                  }
                />
                {image.label || image.slot}
              </label>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  patch({
                    images: content.images.filter((_, i) => i !== index),
                  })
                }
              >
                {tr("Quitar", "Remove")}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            onClick={() => setImages((v) => !v)}
          >
            {tr("Elegir de biblioteca", "Choose from library")}
          </Button>
          {images && (
            <ProposalImages
              onSelect={(image) => {
                patch({
                  images: [
                    ...content.images,
                    {
                      slot: `image_${crypto.randomUUID()}`,
                      label: image.name,
                      blobName: image.blobName,
                      url: image.url,
                      enabled: true,
                    },
                  ],
                });
                setImages(false);
              }}
            />
          )}
        </details>
      </div>
    </fieldset>
  );
}

function ProposalActions({
  label,
  actions,
}: {
  label: string;
  actions: {
    label: string;
    disabled?: boolean;
    destructive?: boolean;
    onSelect: () => void;
  }[];
}) {
  return (
    <RowActions name={label}>
      {actions.map((action) => (
        <Button
          type="button"
          variant="ghost"
          role="menuitem"
          key={action.label}
          disabled={action.disabled}
          data-destructive={action.destructive || undefined}
          onClick={action.onSelect}
        >
          {action.label}
        </Button>
      ))}
    </RowActions>
  );
}
