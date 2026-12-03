import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/services/api";
import { safeImage } from "@/lib/image-url";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { useProposal } from "./use-proposal";
import "./proposals.css";
const imageSchema = z.object({
  id: z.string(),
  groupId: z.string(),
  name: z.string(),
  url: z.string(),
  readUrl: z.string().nullish(),
  blobName: z.string(),
});
export type ProposalImage = z.infer<typeof imageSchema>;
export default function ProposalImages({
  onSelect,
}: {
  onSelect?: (image: ProposalImage) => void;
}) {
  const w = useProposal("proposalImages");
  const [name, setName] = useState("");
  const query = useQuery({
    queryKey: ["business", w.scope, "proposal-images"],
    enabled: w.canRead,
    queryFn: async ({ signal }) => {
      const result = z
        .object({ images: z.array(imageSchema) })
        .parse(
          await api.request(
            `/presupuestos/image-library/group/${encodeURIComponent(w.groupId)}`,
            { signal },
          ),
        );
      if (result.images.some((i) => i.groupId !== w.groupId))
        throw new Error("Image scope mismatch");
      return result.images;
    },
  });
  if (!w.canRead) return <State>{w.t("denied")}</State>;
  return (
    <section className="proposal-images">
      {!onSelect && (
        <h1 className="sr-only">
          {w.tr("Biblioteca de imágenes", "Image library")}
        </h1>
      )}
      <div className="proposal-toolbar">
        {w.allowed && (
          <>
            <label>
              {w.tr("Nombre de imagen", "Image name")}
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              {w.tr("Subir imagen", "Upload image")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={w.blocked}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (
                    file.size > 5 * 1024 * 1024 ||
                    !["image/png", "image/jpeg", "image/webp"].includes(
                      file.type,
                    )
                  ) {
                    w.patch({
                      message: w.tr(
                        "Usa JPG, PNG o WebP de hasta 5 MB.",
                        "Use JPG, PNG or WebP up to 5 MB.",
                      ),
                    });
                    return;
                  }
                  void w.mutate(
                    async () => {
                      const body = new FormData();
                      body.set("file", file);
                      if (name.trim()) body.set("name", name.trim());
                      const result = z
                        .object({ image: imageSchema })
                        .parse(
                          await api.request(
                            `/presupuestos/image-library/group/${encodeURIComponent(w.groupId)}`,
                            { method: "POST", body },
                          ),
                        );
                      if (result.image.groupId !== w.groupId)
                        throw new Error("Image scope mismatch");
                    },
                    w.tr(
                      "¿Guardar esta imagen en la biblioteca de la empresa?",
                      "Save this image to the business library?",
                    ),
                  );
                }}
              />
            </label>
          </>
        )}
        <Button
          variant="ghost"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          {w.t("refresh")}
        </Button>
      </div>
      {w.draft?.message && <p role="status">{w.draft.message}</p>}
      {query.isPending ? (
        <State>{w.t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {w.t("error")}
          <Button onClick={() => void query.refetch()}>{w.t("retry")}</Button>
        </State>
      ) : !query.data.length ? (
        <State>{w.tr("No hay imágenes.", "No images yet.")}</State>
      ) : (
        <ul className="proposal-image-grid">
          {query.data.map((image) => (
            <li key={image.id}>
              {safeImage(image.readUrl || image.url) && (
                <img
                  src={safeImage(image.readUrl || image.url)!}
                  alt={image.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              )}
              <strong>{image.name}</strong>
              <div className="actions">
                {onSelect && (
                  <Button disabled={w.blocked} onClick={() => onSelect(image)}>
                    {w.tr("Usar imagen", "Use image")}
                  </Button>
                )}
                {w.allowed && (
                  <Button
                    variant="ghost"
                    disabled={w.blocked}
                    onClick={() =>
                      void w.mutate(
                        async () => {
                          await api.request(
                            `/presupuestos/image-library/${encodeURIComponent(image.id)}`,
                            { method: "DELETE", responseType: "none" },
                          );
                        },
                        w.tr(
                          "¿Eliminar esta imagen de la biblioteca?",
                          "Delete this image from the library?",
                        ),
                      )
                    }
                  >
                    {w.tr("Eliminar", "Delete")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
