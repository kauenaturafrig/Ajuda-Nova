//src/app/admin/api/noticias/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/src/lib/prisma";
import {
  getStoredImageKeys,
  removeUploadedImages,
} from "@/src/lib/media-storage";
import {
  getApiUser,
  hasApiRole,
} from "@/src/lib/api-permissions";

export const dynamic = "force-dynamic";

const noCacheHeaders = {
  "Cache-Control":
    "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

export async function DELETE(
  req: NextRequest,
  {
    params,
  }: {
    params: Promise<{ id: string }>;
  },
) {
  try {
    const user = await getApiUser(req);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const canDelete =
      hasApiRole(user, "OWNER") ||
      hasApiRole(user, "NEWSADMIN") ||
      hasApiRole(user, "MESSAGENEWS");

    if (!canDelete) {
      return NextResponse.json(
        {
          error:
            "Apenas OWNER, NEWSADMIN ou MESSAGENEWS podem excluir notícias diretamente.",
        },
        { status: 403 },
      );
    }

    const { id } = await params;
    const noticiaId = Number(id);

    if (
      !Number.isInteger(noticiaId) ||
      noticiaId <= 0
    ) {
      return NextResponse.json(
        { error: "ID inválido." },
        { status: 400 },
      );
    }

    const noticia =
      await prisma.noticia.findUnique({
        where: {
          id: noticiaId,
        },
        include: {
          categorias: {
            select: { id: true },
          },
        },
      });

    if (!noticia) {
      return NextResponse.json(
        {
          error:
            "Notícia não encontrada.",
        },
        { status: 404 },
      );
    }

    await prisma.noticiaAudit.create({
      data: {
        noticiaId,
        userId: user.id,
        userNome: user.name || "Usuário",
        acao: "DELETE",
        dadosAntigos: {
          titulo: noticia.titulo,
          conteudo: noticia.conteudo,
          imagem: noticia.imagem,
          imagens: getStoredImageKeys(
            noticia.imagens,
            noticia.imagem,
          ),
          categoriaIds: noticia.categorias.map((categoria) => categoria.id),
        },
      },
    });

    await removeUploadedImages(
      getStoredImageKeys(noticia.imagens, noticia.imagem),
      "noticias",
    );

    await prisma.noticia.delete({
      where: {
        id: noticiaId,
      },
    });

    return NextResponse.json(
      { success: true },
      {
        headers: noCacheHeaders,
      },
    );
  } catch (error) {
    console.error(
      "DELETE /admin/api/noticias/[id] error:",
      error,
    );

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}