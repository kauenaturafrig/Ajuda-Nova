//src/app/admin/api/noticias/route.ts
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/src/lib/prisma";
import {
  getRetainedImageKeys,
  getStoredImageKeys,
  getUploadedImages,
  removeUploadedImages,
  saveUploadedImages,
  validateImageCount,
} from "@/src/lib/media-storage";
import {
  getApiUser,
  hasAnyApiRole,
  hasApiRole,
} from "@/src/lib/api-permissions";
import { PAGE_ROLES } from "@/src/lib/role-permissions";

export const dynamic = "force-dynamic";

const noCacheHeaders = {
  "Cache-Control":
    "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

function parseCategoryIds(formData: FormData) {
  return [
    ...new Set(
      formData
        .getAll("categoriaIds[]")
        .map((value) => Number(value))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  ];
}

async function categoryIdsExist(categoryIds: number[]) {
  const count = await prisma.categoria.count({
    where: { id: { in: categoryIds } },
  });

  return count === categoryIds.length;
}

async function logAudit(
  noticiaId: number,
  userId: string,
  userName: string,
  action: string,
  oldData: unknown = null,
  newData: unknown = null,
) {
  await prisma.noticiaAudit.create({
    data: {
      noticiaId,
      userId,
      userNome: userName,
      acao: action,
      dadosAntigos: oldData
        ? JSON.parse(JSON.stringify(oldData))
        : null,
      dadosNovos: newData
        ? JSON.parse(JSON.stringify(newData))
        : null,
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const user = await getApiUser(req);

    if (
      user &&
      !hasAnyApiRole(
        user,
        PAGE_ROLES.noticias,
      )
    ) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    }

    const noticias =
      await prisma.noticia.findMany({
        orderBy: {
          createdAt: "desc",
        },
        include: {
          categorias: {
            orderBy: { ordem: "asc" },
            select: { id: true, nome: true, slug: true, cor: true },
          },
        },
      });

    return NextResponse.json(
      noticias,
      {
        headers: noCacheHeaders,
      },
    );
  } catch (error) {
    console.error(
      "GET /admin/api/noticias error:",
      error,
    );

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  let uploadedImages: string[] = [];

  try {
    const user = await getApiUser(req);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const canCreate =
      hasApiRole(user, "OWNER") ||
      hasApiRole(user, "NEWSADMIN") ||
      hasApiRole(user, "MESSAGENEWS");

    if (!canCreate) {
      return NextResponse.json(
        {
          error:
            "Apenas OWNER, NEWSADMIN ou MESSAGENEWS podem criar notícias diretamente.",
        },
        { status: 403 },
      );
    }

    const formData = await req.formData();
    const categoriaIds = parseCategoryIds(formData);

    if (!(await categoryIdsExist(categoriaIds))) {
      return NextResponse.json(
        { error: "Uma ou mais categorias não existem." },
        { status: 400 },
      );
    }

    const titulo = String(
      formData.get("titulo") ?? "",
    ).trim();

    const conteudo = String(
      formData.get("conteudo") ?? "",
    ).trim();

    if (!titulo || !conteudo) {
      return NextResponse.json(
        {
          error:
            "Título e conteúdo são obrigatórios.",
        },
        { status: 400 },
      );
    }

    uploadedImages = await saveUploadedImages(
      getUploadedImages(formData),
      "noticias",
    );

    const noticia =
      await prisma.noticia.create({
        data: {
          titulo,
          conteudo,
          imagem: uploadedImages[0] ?? null,
          imagens: uploadedImages,
          categorias: {
            connect: categoriaIds.map((id) => ({ id })),
          },
        },
        include: {
          categorias: {
            orderBy: { ordem: "asc" },
            select: { id: true, nome: true, slug: true, cor: true },
          },
        },
      });
    uploadedImages = [];

    await logAudit(
      noticia.id,
      user.id,
      user.name || "Usuário",
      "CREATE",
      null,
      {
        id: noticia.id,
        titulo: noticia.titulo,
        conteudo: noticia.conteudo,
        imagem: noticia.imagem,
        imagens: noticia.imagens,
        categoriaIds,
      },
    );
    return NextResponse.json(
      noticia,
      {
        headers: noCacheHeaders,
      },
    );
  } catch (error) {
    if (uploadedImages.length > 0) {
      await removeUploadedImages(uploadedImages, "noticias");
    }

    console.error(
      "POST /admin/api/noticias error:",
      error,
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Internal server error",
      },
      { status: 500 },
    );
  }
}

export async function PUT(req: NextRequest) {
  let uploadedImages: string[] = [];

  try {
    const user = await getApiUser(req);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const canUpdate =
      hasApiRole(user, "OWNER") ||
      hasApiRole(user, "NEWSADMIN") ||
      hasApiRole(user, "MESSAGENEWS");

    if (!canUpdate) {
      return NextResponse.json(
        {
          error:
            "Apenas OWNER, NEWSADMIN ou MESSAGENEWS podem editar notícias diretamente.",
        },
        { status: 403 },
      );
    }

    const formData = await req.formData();
    const categoriaIds = parseCategoryIds(formData);

    if (!(await categoryIdsExist(categoriaIds))) {
      return NextResponse.json(
        { error: "Uma ou mais categorias não existem." },
        { status: 400 },
      );
    }

    const id = Number(formData.get("id"));

    const titulo = String(
      formData.get("titulo") ?? "",
    ).trim();

    const conteudo = String(
      formData.get("conteudo") ?? "",
    ).trim();

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !titulo ||
      !conteudo
    ) {
      return NextResponse.json(
        {
          error:
            "ID, título e conteúdo são obrigatórios.",
        },
        { status: 400 },
      );
    }

    const noticiaAntes =
      await prisma.noticia.findUnique({
        where: {
          id,
        },
        include: {
          categorias: {
            select: { id: true },
          },
        },
      });

    if (!noticiaAntes) {
      return NextResponse.json(
        {
          error:
            "Notícia não encontrada.",
        },
        { status: 404 },
      );
    }

    const imagensAntigas = getStoredImageKeys(
      noticiaAntes.imagens,
      noticiaAntes.imagem,
    );
    uploadedImages = await saveUploadedImages(
      getUploadedImages(formData),
      "noticias",
    );

    const contractDefined =
      formData.get("imagensMantidasDefinidas") === "true";
    let imagens = contractDefined
      ? getRetainedImageKeys(formData, imagensAntigas)
      : imagensAntigas;

    if (!contractDefined && uploadedImages.length > 0) {
      imagens = [];
    } else if (
      !contractDefined &&
      formData.get("removerImagem") === "true"
    ) {
      imagens = [];
    }

    imagens = [...imagens, ...uploadedImages];
    validateImageCount(imagens.length);
    const imagem = imagens[0] ?? null;

    const noticiaDepois =
      await prisma.noticia.update({
        where: {
          id,
        },
        data: {
          titulo,
          conteudo,
          imagem,
          imagens,
          categorias: {
            set: categoriaIds.map((categoriaId) => ({
              id: categoriaId,
            })),
          },
        },
        include: {
          categorias: {
            orderBy: { ordem: "asc" },
            select: { id: true, nome: true, slug: true, cor: true },
          },
        },
      });

    uploadedImages = [];
    await removeUploadedImages(
      imagensAntigas.filter((filename) => !imagens.includes(filename)),
      "noticias",
    );

    await logAudit(
      noticiaDepois.id,
      user.id,
      user.name || "Usuário",
      "UPDATE",
      {
        titulo: noticiaAntes.titulo,
        conteudo: noticiaAntes.conteudo,
        imagem: noticiaAntes.imagem,
        imagens: imagensAntigas,
        categoriaIds: noticiaAntes.categorias.map((categoria) => categoria.id),
      },
      {
        titulo: noticiaDepois.titulo,
        conteudo: noticiaDepois.conteudo,
        imagem: noticiaDepois.imagem,
        imagens,
        categoriaIds,
      },
    );

    return NextResponse.json(
      noticiaDepois,
      {
        headers: noCacheHeaders,
      },
    );
  } catch (error) {
    if (uploadedImages.length > 0) {
      await removeUploadedImages(uploadedImages, "noticias");
    }

    console.error(
      "PUT /admin/api/noticias error:",
      error,
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Internal server error",
      },
      { status: 500 },
    );
  }
}