import crypto from "crypto";
import path from "path";
import { mkdir, rm, writeFile } from "fs/promises";
import {
  MAX_IMAGE_BATCH_BYTES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGES_PER_POST,
} from "@/src/lib/media-limits";

export type MediaScope = "noticias" | "recados";

export {
  MAX_IMAGE_BATCH_BYTES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGES_PER_POST,
} from "@/src/lib/media-limits";
export { getStoredImageKeys } from "@/src/lib/image-keys";

function getMediaRoot() {
  const configuredRoot = process.env.MEDIA_STORAGE_DIR?.trim();
  return configuredRoot
    ? path.resolve(configuredRoot)
    : path.join(process.cwd(), "storage", "uploads");
}

export function getMediaDirectory(scope: MediaScope) {
  return path.join(getMediaRoot(), scope);
}

export function getMediaFilePath(
  scope: MediaScope,
  filename: string,
) {
  if (!filename || path.basename(filename) !== filename) {
    throw new Error("Nome de arquivo inválido.");
  }

  return path.join(getMediaDirectory(scope), filename);
}

export function getUploadedImages(formData: FormData) {
  const files = formData.getAll("imagens[]");
  const legacyImage = formData.get("imagem");

  const candidates =
    files.length > 0
      ? files
      : legacyImage instanceof File
        ? [legacyImage]
        : [];

  if (candidates.some((candidate) => !(candidate instanceof File))) {
    throw new Error("Um ou mais arquivos enviados são inválidos.");
  }

  return candidates.filter(
    (candidate): candidate is File =>
      candidate instanceof File && candidate.size > 0,
  );
}

export function getRetainedImageKeys(
  formData: FormData,
  existingKeys: string[],
) {
  if (formData.get("imagensMantidasDefinidas") !== "true") {
    return existingKeys;
  }

  const requestedKeys = new Set(
    formData
      .getAll("imagensMantidas[]")
      .filter((value): value is string => typeof value === "string"),
  );

  return existingKeys.filter((key) => requestedKeys.has(key));
}

export function validateImageCount(count: number) {
  if (count > MAX_IMAGES_PER_POST) {
    throw new Error(`É permitido enviar até ${MAX_IMAGES_PER_POST} imagens.`);
  }
}

export async function saveUploadedImages(
  files: File[],
  scope: MediaScope,
): Promise<string[]> {
  validateImageCount(files.length);

  const totalSize = files.reduce((total, file) => total + file.size, 0);

  if (totalSize > MAX_IMAGE_BATCH_BYTES) {
    throw new Error("O conjunto de imagens não pode ultrapassar 20 MB.");
  }

  for (const file of files) {
    if (!file.type.startsWith("image/")) {
      throw new Error("Todos os arquivos precisam ser imagens.");
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new Error("Cada imagem pode ter no máximo 5 MB.");
    }
  }

  if (files.length === 0) {
    return [];
  }

  const directory = getMediaDirectory(scope);
  await mkdir(directory, { recursive: true });

  const savedKeys: string[] = [];

  try {
    for (const file of files) {
      const extension =
        file.name.split(".").pop()?.toLowerCase() || "jpg";
      const safeExtension =
        extension.replace(/[^a-z0-9]/gi, "") || "jpg";
      const filename = [
        scope === "noticias" ? "noticia" : "recado",
        Date.now(),
        crypto.randomUUID().slice(0, 8),
      ].join("-") + `.${safeExtension}`;

      await writeFile(
        getMediaFilePath(scope, filename),
        Buffer.from(await file.arrayBuffer()),
      );
      savedKeys.push(filename);
    }
  } catch (error) {
    for (const filename of savedKeys) {
      try {
        await rm(getMediaFilePath(scope, filename), { force: true });
      } catch (cleanupError) {
        console.error("Erro ao limpar upload incompleto:", cleanupError);
      }
    }

    throw error;
  }

  return savedKeys;
}

export async function removeUploadedImages(
  filenames: string[],
  scope: MediaScope,
) {
  await Promise.all(
    [...new Set(filenames)].map((filename) =>
      rm(getMediaFilePath(scope, filename), { force: true }),
    ),
  );
}
