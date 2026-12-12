"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminAction } from "@/lib/admin-auth";
import { getPrismaClient } from "@/lib/prisma";

const imageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const maximumImageSize = 5 * 1024 * 1024;
const idSchema = z.string().uuid();

class ImageValidationError extends Error {}

function storageConfig() {
  const projectUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;
  if (!projectUrl || !serviceKey || !bucket) {
    throw new Error(
      "Configurá SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y SUPABASE_STORAGE_BUCKET para subir fotos.",
    );
  }
  const parsedUrl = new URL(projectUrl);
  if (!["https:", "http:"].includes(parsedUrl.protocol)) {
    throw new Error("SUPABASE_URL debe usar HTTP o HTTPS.");
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(bucket)) {
    throw new Error("SUPABASE_STORAGE_BUCKET no es válido.");
  }
  return { baseUrl: parsedUrl.origin, serviceKey, bucket };
}

function encodedPath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function imageFile(value: FormDataEntryValue | null): File | null {
  if (!(value instanceof File) || value.size === 0) return null;
  if (!imageTypes.has(value.type) || value.size > maximumImageSize) {
    throw new ImageValidationError("Usá una foto JPG, PNG o WebP de hasta 5 MB.");
  }
  return value;
}

function imageFiles(values: FormDataEntryValue[]) {
  const files = values.filter(
    (value): value is File => value instanceof File && value.size > 0,
  );
  if (
    files.some(
      (file) => !imageTypes.has(file.type) || file.size > maximumImageSize,
    ) ||
    files.length > 5 ||
    files.reduce((total, file) => total + file.size, 0) > maximumImageSize
  ) {
    throw new ImageValidationError(
      "Subí hasta 5 fotos JPG, PNG o WebP que no superen 5 MB en total.",
    );
  }
  return files;
}

async function uploadImage(file: File, path: string) {
  const { baseUrl, serviceKey, bucket } = storageConfig();
  const response = await fetch(
    `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath(path)}`,
    {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": file.type,
        "x-upsert": "true",
      },
      body: Buffer.from(await file.arrayBuffer()),
    },
  );
  if (!response.ok) {
    throw new Error(`No se pudo subir la foto a Supabase Storage (${response.status}).`);
  }
  return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath(path)}`;
}

async function deleteStorageImage(publicUrl: string) {
  const projectUrl = process.env.SUPABASE_URL;
  if (!projectUrl || !publicUrl.startsWith(new URL(projectUrl).origin)) return;
  const { baseUrl, serviceKey, bucket } = storageConfig();
  const prefix = `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/`;
  if (!publicUrl.startsWith(prefix)) return;
  const path = publicUrl.slice(prefix.length).split("/").map(decodeURIComponent).join("/");
  const response = await fetch(
    `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}`,
    {
      method: "DELETE",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: [path] }),
    },
  );
  if (!response.ok) {
    throw new Error(`No se pudo borrar la foto de Supabase Storage (${response.status}).`);
  }
}

function finishContentSave(message: string): never {
  revalidatePath("/", "layout");
  revalidatePath("/admin/equipo");
  redirect(`/admin/equipo?ok=${encodeURIComponent(message)}`);
}

export async function saveProfessionalContentAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("team.manage");
  const parsed = z
    .object({
      id: idSchema,
      nombre: z.string().trim().min(2).max(150),
      area: z.enum(["KINESIOLOGIA", "PILATES"]),
      especialidades: z.string().trim().min(2).max(2000),
      fotoAlt: z.string().trim().max(300),
      esEjemplo: z.enum(["true", "false"]),
      quitarFoto: z.enum(["true", "false"]),
    })
    .safeParse({
      id: formData.get("id"),
      nombre: formData.get("nombre"),
      area: formData.get("area"),
      especialidades: formData.get("especialidades"),
      fotoAlt: formData.get("fotoAlt") ?? "",
      esEjemplo: formData.get("esEjemplo"),
      quitarFoto: formData.get("quitarFoto"),
    });
  if (!parsed.success) redirect("/admin/equipo?error=Revis%C3%A1+los+datos+del+profesional");

  const prisma = getPrismaClient();
  const current = await prisma.profesional.findUnique({
    where: { id: parsed.data.id },
  });
  if (!current) redirect("/admin/equipo?error=No+se+encontr%C3%B3+el+profesional");

  let file: File | null;
  try {
    file = imageFile(formData.get("foto"));
  } catch (error) {
    if (error instanceof ImageValidationError) {
      redirect(`/admin/equipo?error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }
  const newPhotoUrl = file
    ? await uploadImage(
        file,
        `equipo/${current.slug}/${randomUUID()}.${imageTypes.get(file.type)}`,
      )
    : null;

  await prisma.$transaction(async (tx) => {
    await tx.profesional.update({
      where: { id: current.id },
      data: {
        nombre: parsed.data.nombre,
        area: parsed.data.area,
        especialidades: parsed.data.especialidades,
        fotoAlt: parsed.data.fotoAlt || null,
        esEjemplo: parsed.data.esEjemplo === "true",
        ...(newPhotoUrl
          ? { fotoUrl: newPhotoUrl }
          : parsed.data.quitarFoto === "true"
            ? { fotoUrl: null }
            : {}),
      },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "CONTENIDO_PROFESIONAL_ACTUALIZADO",
        detalle: {
          profesionalId: current.id,
          slug: current.slug,
          nombre: parsed.data.nombre,
          fotoActualizada: Boolean(newPhotoUrl || parsed.data.quitarFoto === "true"),
        },
      },
    });
  });
  if (
    current.fotoUrl &&
    (newPhotoUrl || parsed.data.quitarFoto === "true")
  ) {
    await deleteStorageImage(current.fotoUrl);
  }
  finishContentSave("Profesional actualizado.");
}

export async function savePublicServiceAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("team.manage");
  const parsed = z
    .object({
      id: idSchema,
      titulo: z.string().trim().min(2).max(150),
      descripcion: z.string().trim().min(2).max(5000),
      alt: z.string().trim().max(300),
    })
    .safeParse({
      id: formData.get("id"),
      titulo: formData.get("titulo"),
      descripcion: formData.get("descripcion"),
      alt: formData.get("alt") ?? "",
    });
  if (!parsed.success) redirect("/admin/equipo?error=Revis%C3%A1+el+servicio");

  let files: File[];
  try {
    files = imageFiles(formData.getAll("fotos"));
  } catch (error) {
    if (error instanceof ImageValidationError) {
      redirect(`/admin/equipo?error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }
  if (files.length && !parsed.data.alt) {
    redirect("/admin/equipo?error=Agreg%C3%A1+texto+alternativo+para+las+fotos");
  }
  const prisma = getPrismaClient();
  const service = await prisma.servicioPublico.findUnique({
    where: { id: parsed.data.id },
    include: { fotos: { select: { orden: true } } },
  });
  if (!service) redirect("/admin/equipo?error=No+se+encontr%C3%B3+el+servicio");

  const uploadedPhotos = await Promise.all(
    files.map(async (file, index) => ({
      fotoUrl: await uploadImage(
        file,
        `servicios/${service.slug}/${randomUUID()}.${imageTypes.get(file.type)}`,
      ),
      alt: parsed.data.alt,
      orden:
        Math.max(-1, ...service.fotos.map((photo) => photo.orden)) + index + 1,
    })),
  );

  await prisma.$transaction(async (tx) => {
    await tx.servicioPublico.update({
      where: { id: service.id },
      data: { titulo: parsed.data.titulo, descripcion: parsed.data.descripcion },
    });
    if (uploadedPhotos.length) {
      await tx.servicioFoto.createMany({
        data: uploadedPhotos.map((photo) => ({
          ...photo,
          servicioId: service.id,
        })),
      });
    }
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "CONTENIDO_SERVICIO_ACTUALIZADO",
        detalle: {
          servicioId: service.id,
          slug: service.slug,
          titulo: parsed.data.titulo,
          fotosAgregadas: uploadedPhotos.length,
        },
      },
    });
  });
  finishContentSave("Servicio actualizado.");
}

export async function deleteServicePhotoAction(formData: FormData): Promise<never> {
  const actor = await requireAdminAction("team.manage");
  const id = idSchema.safeParse(formData.get("fotoId"));
  if (!id.success) redirect("/admin/equipo?error=Foto+no+v%C3%A1lida");

  const prisma = getPrismaClient();
  const photo = await prisma.servicioFoto.findUnique({ where: { id: id.data } });
  if (!photo) redirect("/admin/equipo?error=No+se+encontr%C3%B3+la+foto");
  await deleteStorageImage(photo.fotoUrl);
  await prisma.$transaction(async (tx) => {
    await tx.servicioFoto.delete({ where: { id: photo.id } });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "FOTO_SERVICIO_ELIMINADA",
        detalle: { servicioId: photo.servicioId, fotoId: photo.id },
      },
    });
  });
  finishContentSave("Foto eliminada.");
}
