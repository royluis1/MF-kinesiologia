import Image from "next/image";
import {
  deleteServicePhotoAction,
  saveProfessionalContentAction,
  savePublicServiceAction,
} from "@/app/admin/owner-content-actions";
import { getPrismaClient } from "@/lib/prisma";
import styles from "../admin.module.css";

type SearchParams = {
  error?: string | string[];
  ok?: string | string[];
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PublicContentSection({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [params, professionals, services] = await Promise.all([
    searchParams,
    getPrismaClient().profesional.findMany({
      where: { activo: true },
      orderBy: { orden: "asc" },
    }),
    getPrismaClient().servicioPublico.findMany({
      include: { fotos: { orderBy: { orden: "asc" } } },
      orderBy: { slug: "asc" },
    }),
  ]);

  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Solo para el dueño</p>
        <h1 className={styles.title}>Contenido público</h1>
        <p className={styles.muted}>
          Las fotos se guardan en el bucket público configurado en Supabase Storage. Los cambios se reflejan en el sitio.
        </p>
      </header>
      {first(params.error) ? <p className={styles.errorMessage} role="alert">{first(params.error)}</p> : null}
      {first(params.ok) ? <p className={styles.successMessage} role="status">{first(params.ok)}</p> : null}

      <section className={styles.stack}>
        <h2>Equipo</h2>
        {professionals.map((professional) => (
          <form
            action={saveProfessionalContentAction}
            className={styles.card}
            encType="multipart/form-data"
            key={professional.id}
          >
            <h3>{professional.nombre}</h3>
            <input name="id" type="hidden" value={professional.id} />
            <div className={styles.formRow}>
              <label className={styles.field}>Nombre
                <input defaultValue={professional.nombre} maxLength={150} name="nombre" required />
              </label>
              <label className={styles.field}>Área
                <select defaultValue={professional.area} name="area">
                  <option value="KINESIOLOGIA">Kinesiología</option>
                  <option value="PILATES">Pilates</option>
                </select>
              </label>
              <label className={styles.field}>¿Es ejemplo TODO?
                <select defaultValue={String(professional.esEjemplo)} name="esEjemplo">
                  <option value="true">Sí, mostrar aviso TODO</option>
                  <option value="false">No, contenido confirmado</option>
                </select>
              </label>
            </div>
            <label className={styles.field}>Especialidades
              <textarea defaultValue={professional.especialidades} maxLength={2000} name="especialidades" required />
            </label>
            {professional.fotoUrl ? (
              <div className={styles.photoPreview}>
                <Image
                  alt={professional.fotoAlt ?? `Foto de ${professional.nombre}`}
                  height={120}
                  src={professional.fotoUrl}
                  width={120}
                />
                <span>Foto actual</span>
              </div>
            ) : <p className={styles.muted}>Todavía no tiene foto.</p>}
            <label className={styles.field}>Subir otra foto (JPG, PNG o WebP; hasta 5 MB)
              <input accept="image/jpeg,image/png,image/webp" name="foto" type="file" />
            </label>
            <label className={styles.field}>Texto alternativo
              <input defaultValue={professional.fotoAlt ?? ""} maxLength={300} name="fotoAlt" />
            </label>
            {professional.fotoUrl ? (
              <label className={styles.field}>Foto
                <select defaultValue="false" name="quitarFoto">
                  <option value="false">Mantener la foto actual</option>
                  <option value="true">Eliminar la foto actual</option>
                </select>
              </label>
            ) : <input name="quitarFoto" type="hidden" value="false" />}
            <button className={styles.primaryButton} type="submit">Guardar profesional</button>
          </form>
        ))}
        {!professionals.length ? <p className={styles.muted}>No hay profesionales cargados.</p> : null}
      </section>

      <section className={styles.stack}>
        <h2>Servicios y rehabilitaciones</h2>
        {services.map((service) => (
          <article className={styles.card} key={service.id}>
            <form action={savePublicServiceAction} encType="multipart/form-data" className={styles.stack}>
              <input name="id" type="hidden" value={service.id} />
              <h3>{service.titulo}</h3>
              <label className={styles.field}>Título
                <input defaultValue={service.titulo} maxLength={150} name="titulo" required />
              </label>
              <label className={styles.field}>Descripción
                <textarea defaultValue={service.descripcion} maxLength={5000} name="descripcion" required />
              </label>
              <label className={styles.field}>Agregar fotos (hasta 5 MB en total)
                <input accept="image/jpeg,image/png,image/webp" multiple name="fotos" type="file" />
              </label>
              <label className={styles.field}>Texto alternativo para las fotos nuevas
                <input maxLength={300} name="alt" />
              </label>
              <button className={styles.primaryButton} type="submit">Guardar servicio y agregar fotos</button>
            </form>
            {service.fotos.length ? (
              <ul className={styles.photoGallery}>
                {service.fotos.map((photo) => (
                  <li className={styles.photoCard} key={photo.id}>
                    <Image alt={photo.alt} height={140} src={photo.fotoUrl} width={180} />
                    <span>{photo.alt}</span>
                    <form action={deleteServicePhotoAction}>
                      <input name="fotoId" type="hidden" value={photo.id} />
                      <button className={styles.secondaryButton} type="submit">Eliminar foto</button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : <p className={styles.muted}>Todavía no hay fotos propias cargadas.</p>}
          </article>
        ))}
        {!services.length ? <p className={styles.muted}>No hay servicios cargados.</p> : null}
      </section>
    </section>
  );
}
