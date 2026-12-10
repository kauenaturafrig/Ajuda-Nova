// src/app/admin/authenticated/noticias/noticias-client.tsx
"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import { LoadingOverlay } from "@/src/components/ui/loading-overlay";
import { categoriaCores } from "@/src/lib/categoria-cor";
import {
  ArrowLeft,
  Newspaper,
  Plus,
  UploadCloud,
  Calendar,
  Edit3,
  Trash2,
  X,
  Check,
  MapPin,
  Lock,
  ClipboardCheck,
  Info,
  Search,
} from "lucide-react";
import type { AppUserRole } from "@/src/types/user";
import {
  MAX_IMAGE_BATCH_BYTES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGES_PER_POST,
} from "@/src/lib/media-limits";

type PendingImage = {
  file: File;
  preview: string;
};

interface Noticia {
  id: number;
  titulo: string;
  conteudo: string;
  imagem: string | null | undefined;
  imagens: string[];
  createdAt: string | Date;
  updatedAt?: string | Date;
  unidadeId?: number | null;
  categorias: Categoria[];
}

interface Categoria {
  id: number;
  nome: string;
  slug: string;
  cor?: string | null;
}

interface Props {
  initialNoticias: Noticia[];
  initialCategorias: Categoria[];
  userRoles: AppUserRole[];
}

function getImageUrl(filename: string) {
  return `/admin/api/uploads/noticias/${filename}`;
}

export default function NoticiasClient({
  initialNoticias,
  initialCategorias,
  userRoles,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [noticias, setNoticias] = useState<Noticia[]>(initialNoticias);
  const [categorias] = useState<Categoria[]>(initialCategorias);
  const [filtroCategoria, setFiltroCategoria] = useState<number | "todas">("todas");
  const [search, setSearch] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pendentesCount, setPendentesCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingImagesRef = useRef<PendingImage[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const router = useRouter();

  const isOwner = userRoles.includes("OWNER");
  const isAdmin = userRoles.includes("ADMIN");
  const isNewsOnly =
    userRoles.includes("NEWSONLY");
  const isNewsAdmin =
    userRoles.includes("NEWSADMIN");
  const isMessageNews =
    userRoles.includes("MESSAGENEWS");

  const isSolicitante =
    isNewsOnly &&
    !isOwner &&
    !isAdmin &&
    !isNewsAdmin &&
    !isMessageNews;

  const podeRevisarSolicitacoes =
    isOwner ||
    isAdmin ||
    isNewsAdmin ||
    isMessageNews;

  const [formData, setFormData] = useState({
    titulo: "",
    conteudo: "",
    categoriaIds: [] as number[],
  });

  const updatePendingImages = (images: PendingImage[]) => {
    pendingImagesRef.current = images;
    setPendingImages(images);
  };

  const clearPendingImages = () => {
    pendingImagesRef.current.forEach(({ preview }) =>
      URL.revokeObjectURL(preview),
    );
    updatePendingImages([]);
  };

  useEffect(
    () => () =>
      pendingImagesRef.current.forEach(({ preview }) =>
        URL.revokeObjectURL(preview),
      ),
    [],
  );

  useEffect(() => {
    setLoading(false);
  }, []);

  useEffect(() => {
    fetch("/admin/api/noticias/solicitacoes?status=PENDENTE")
      .then((r) => r.json())
      .then((data) => setPendentesCount(Array.isArray(data) ? data.length : 0))
      .catch(() => { });
  }, []);

  const refreshNoticias = useCallback(async () => {
    const res = await fetch("/admin/api/noticias", { cache: "no-store" });
    const data = await res.json();
    setNoticias(Array.isArray(data) ? data : []);
    router.refresh();
  }, [router]);

  const toggleCategoria = (id: number) => {
    setFormData((prev) => ({
      ...prev,
      categoriaIds: prev.categoriaIds.includes(id)
        ? prev.categoriaIds.filter((categoriaId) => categoriaId !== id)
        : [...prev.categoriaIds, id],
    }));
  };

  const handleEdit = (noticia: Noticia) => {
    clearPendingImages();
    setExistingImages(
      noticia.imagens?.length
        ? noticia.imagens
        : noticia.imagem
          ? [noticia.imagem]
          : [],
    );
    setEditingId(noticia.id);
    setFormOpen(true);
    setFormData({
      titulo: noticia.titulo,
      conteudo: noticia.conteudo,
      categoriaIds: (noticia.categorias ?? []).map((categoria) => categoria.id),
    });
  };

  const handleCreate = () => {
    clearPendingImages();
    setExistingImages([]);
    setEditingId(null);
    setFormData({
      titulo: "",
      conteudo: "",
      categoriaIds: [],
    });
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setExistingImages([]);
    clearPendingImages();
    setFormData({
      titulo: "",
      conteudo: "",
      categoriaIds: [],
    });
  };

  const handleDelete = async (id: number) => {
    if (isSolicitante) {
      if (!confirm("Isso enviará uma solicitação de exclusão para aprovação. Deseja continuar?")) return;

      setDeletingId(id);
      try {
        const fd = new FormData();
        fd.append("tipo", "DELETE");
        fd.append("noticiaId", id.toString());

        const res = await fetch("/admin/api/noticias/solicitacoes", {
          method: "POST",
          body: fd,
        });

        if (!res.ok) {
          const error = await res.json();
          alert(`Erro: ${error.error || "Falha ao solicitar exclusão"}`);
          return;
        }

        alert("✅ Solicitação de exclusão enviada! Aguarde a aprovação de um administrador.");
      } catch {
        alert("Erro de conexão");
      } finally {
        setDeletingId(null);
      }
      return;
    }

    if (!confirm("Confirmar exclusão?")) return;

    setDeletingId(id);
    try {
      const res = await fetch(`/admin/api/noticias/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const error = await res.json();
        alert(`Erro: ${error.error || "Falha ao excluir"}`);
        return;
      }
      setNoticias((prev) => prev.filter((n) => n.id !== id));
      router.refresh();
    } catch {
      alert("Erro ao excluir");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    if (!formData.titulo?.trim() || !formData.conteudo?.trim()) {
      alert("Título e conteúdo são obrigatórios!");
      setSaving(false);
      return;
    }

    try {
      const fd = new FormData();
      fd.append("titulo", formData.titulo);
      fd.append("conteudo", formData.conteudo);
      formData.categoriaIds.forEach((id) =>
        fd.append("categoriaIds[]", id.toString()),
      );
      fd.append("imagensMantidasDefinidas", "true");
      existingImages.forEach((filename) =>
        fd.append("imagensMantidas[]", filename),
      );
      pendingImages.forEach(({ file }) =>
        fd.append("imagens[]", file),
      );

      let url = "/admin/api/noticias";
      let method = editingId ? "PUT" : "POST";

      if (isSolicitante) {
        url = "/admin/api/noticias/solicitacoes";
        method = "POST";
        fd.append("tipo", editingId ? "UPDATE" : "CREATE");
        if (editingId) {
          fd.append("noticiaId", editingId.toString());
        }
      } else if (editingId) {
        fd.append("id", editingId.toString());
      }

      const res = await fetch(url, { method, body: fd });

      if (!res.ok) {
        const error = await res.json();
        alert(`Erro: ${error.error || "Falha ao salvar"}`);
        return;
      }

      setFormData({
        titulo: "",
        conteudo: "",
        categoriaIds: [],
      });
      setExistingImages([]);
      clearPendingImages();
      setEditingId(null);
      setFormOpen(false);

      if (isSolicitante) {
        alert("✅ Solicitação enviada! Aguarde a aprovação de um administrador.");
        return;
      }

      await refreshNoticias();
    } catch {
      alert("Erro de conexão");
    } finally {
      setSaving(false);
    }
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragIn = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }, []);

  const handleDragOut = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }, []);

  const handleImageUpload = useCallback(
    (files: File[]) => {
      const validFiles = files.filter(
        (file) =>
          file.type.startsWith("image/") &&
          file.size <= MAX_IMAGE_SIZE_BYTES,
      );

      if (validFiles.length !== files.length) {
        alert("Selecione imagens de até 5 MB cada.");
      }

      const currentImages = pendingImagesRef.current;
      const totalImages =
        existingImages.length + currentImages.length + validFiles.length;
      const totalBytes =
        currentImages.reduce((sum, image) => sum + image.file.size, 0) +
        validFiles.reduce((sum, file) => sum + file.size, 0);

      if (totalImages > MAX_IMAGES_PER_POST) {
        alert(`É permitido usar até ${MAX_IMAGES_PER_POST} imagens.`);
        return;
      }

      if (totalBytes > MAX_IMAGE_BATCH_BYTES) {
        alert("O conjunto de imagens novas não pode ultrapassar 20 MB.");
        return;
      }

      updatePendingImages([
        ...currentImages,
        ...validFiles.map((file) => ({
          file,
          preview: URL.createObjectURL(file),
        })),
      ]);
    },
    [existingImages.length],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      handleImageUpload(Array.from(e.dataTransfer.files));
    },
    [handleImageUpload]
  );

  const handleImageChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      handleImageUpload(Array.from(e.target.files ?? []));
      e.target.value = "";
    },
    [handleImageUpload]
  );

  const removePendingImage = (index: number) => {
    const images = pendingImagesRef.current;
    const removed = images[index];
    if (removed) URL.revokeObjectURL(removed.preview);
    updatePendingImages(images.filter((_, itemIndex) => itemIndex !== index));
  };

  const termoBusca = search
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  const noticiasVisiveis = noticias.filter((noticia) => {
    const correspondeCategoria =
      filtroCategoria === "todas" ||
      (noticia.categorias ?? []).some(
        (categoria) => categoria.id === filtroCategoria,
      );
    const textoBusca = [
      noticia.titulo,
      noticia.conteudo,
      ...(noticia.categorias ?? []).map((categoria) => categoria.nome),
    ]
      .join(" ")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    return correspondeCategoria && textoBusca.includes(termoBusca);
  });

  return (
    <>
      {loading && <LoadingOverlay show={true} />}
      {saving && <LoadingOverlay show={true} />}

      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mb-7 flex flex-col gap-5 rounded-2xl border border-gray-100 bg-white/80 p-5 shadow-sm dark:border-neutral-800 dark:bg-[#111a2d]/80 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => router.back()}
                className="h-10 w-10 rounded-xl text-gray-500 hover:text-gray-900 dark:hover:text-white border border-gray-100 dark:border-neutral-800 bg-white dark:bg-neutral-900/40 shadow-sm"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div className="flex items-center gap-2">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Newspaper size={22} />
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
                  Gerenciar Notícias
                </h1>
              </div>
            </div>
            <p className="pl-14 text-sm text-gray-500 dark:text-gray-400">
              {isSolicitante
                ? "Envie solicitações de notícias para aprovação."
                : "Publique informativos, avisos gerais e comunicados internos na plataforma."}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-2 shrink-0 sm:justify-end">
            <Button
              type="button"
              onClick={handleCreate}
              className="h-11 gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Nova Notícia
            </Button>

            {(podeRevisarSolicitacoes || isSolicitante) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push("/admin/authenticated/noticias/solicitacoes")}
                className="relative h-10 gap-2 rounded-xl border-gray-200 px-4 text-sm font-semibold dark:border-neutral-800"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                {isSolicitante ? "Minhas Solicitações" : "Solicitações"}
                {pendentesCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-blue-600 text-white text-[9px] font-bold rounded-full h-4 min-w-4 px-1 flex items-center justify-center">
                    {pendentesCount}
                  </span>
                )}
              </Button>
            )}
          </div>
        </div>

        {formOpen && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="noticia-form-title"
          >
            <button
              type="button"
              aria-label="Fechar formulário de notícia"
              onClick={handleCloseForm}
              disabled={saving}
              className="absolute inset-0 bg-black/50 backdrop-blur-md disabled:cursor-not-allowed"
            />
            <section className="relative z-10 mb-0 max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-gray-100 bg-white p-5 shadow-2xl dark:border-neutral-800/80 dark:bg-[#111a2d] sm:p-7">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-neutral-800/60 pb-4 mb-6">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <div>
                <h2 id="noticia-form-title" className="text-lg font-bold text-gray-900 dark:text-white">
                  {editingId
                    ? isSolicitante
                      ? "Solicitar Edição de Notícia"
                      : "Editar Notícia Selecionada"
                    : isSolicitante
                      ? "Solicitar Nova Notícia"
                      : "Escrever Nova Notícia"}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Defina o título, conteúdo e adicione uma imagem de destaque opcional.
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleCloseForm}
              disabled={saving}
              aria-label="Fechar formulário de notícia"
              className="h-9 w-9 shrink-0 rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-neutral-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {isSolicitante && (
            <div className="flex items-start gap-2 p-3 mb-5 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 text-[11px] text-blue-700 dark:text-blue-400">
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              Suas alterações são enviadas como solicitação e só aparecem após aprovação.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Título da Notícia</label>
                  <Input
                    value={formData.titulo}
                    onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
                    placeholder="Escreva um título chamativo e direto..."
                    className="h-12 rounded-xl border-gray-200 text-sm dark:border-neutral-800"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Corpo da Publicação</label>
                  <textarea
                    value={formData.conteudo}
                    onChange={(e) => setFormData({ ...formData, conteudo: e.target.value })}
                    placeholder="Digite o conteúdo detalhado da notícia aqui..."
                    rows={7}
                    className="flex w-full resize-y rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                      Categorias
                    </label>
                    <span className="text-[10px] text-gray-400">
                      {formData.categoriaIds.length > 0
                        ? `${formData.categoriaIds.length} selecionada(s)`
                        : "Opcional"}
                    </span>
                  </div>
                  {categorias.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 px-3 py-3 text-[11px] text-gray-400 dark:border-neutral-800">
                      Nenhuma categoria ativa cadastrada.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {categorias.map((categoria) => {
                        const selecionada = formData.categoriaIds.includes(categoria.id);
                        const cores = categoriaCores(categoria.cor);

                        return (
                          <button
                            key={categoria.id}
                            type="button"
                            onClick={() => toggleCategoria(categoria.id)}
                            aria-pressed={selecionada}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              selecionada
                                ? ""
                                : "border-gray-200 text-gray-500 hover:border-gray-300 dark:border-neutral-800 dark:text-gray-400"
                            }`}
                            style={
                              selecionada
                                ? {
                                    backgroundColor: cores.soft,
                                    color: cores.solid,
                                    borderColor: cores.border,
                                  }
                                : undefined
                            }
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: cores.solid }}
                            />
                            {categoria.nome}
                            {selecionada && <Check className="h-3 w-3" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                  Imagens da Notícia
                </label>
                <div
                  className={`relative border-2 border-dashed rounded-xl p-5 text-center transition-all duration-200 h-[198px] flex flex-col justify-center items-center ${dragActive
                      ? "border-blue-400 bg-blue-50/20 dark:bg-blue-950/10"
                      : "border-gray-200 dark:border-neutral-800 hover:border-blue-400/60 hover:bg-gray-50/50 dark:hover:bg-neutral-800/40"
                    }`}
                  onDragEnter={handleDragIn}
                  onDragLeave={handleDragOut}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                  />

                  <div className="relative z-10 pointer-events-none flex flex-col items-center justify-center">
                    <UploadCloud className="w-8 h-8 mb-2 text-gray-400" />
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
                      {dragActive ? "Solte as imagens aqui" : "Arraste ou clique para adicionar"}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      Até {MAX_IMAGES_PER_POST} imagens, 5 MB cada (20 MB por envio)
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-gray-400">
                  A primeira imagem será usada como destaque.
                </p>
                {(existingImages.length > 0 || pendingImages.length > 0) && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {existingImages.map((filename, index) => (
                      <div key={filename} className="relative aspect-video overflow-hidden rounded-lg border dark:border-neutral-800">
                        <img
                          src={getImageUrl(filename)}
                          alt={`Imagem existente ${index + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setExistingImages((images) =>
                              images.filter((image) => image !== filename),
                            )
                          }
                          aria-label={`Remover imagem ${index + 1}`}
                          className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-red-600 shadow"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {pendingImages.map((image, index) => (
                      <div key={`${image.file.name}-${index}`} className="relative aspect-video overflow-hidden rounded-lg border dark:border-neutral-800">
                        <img
                          src={image.preview}
                          alt={`Nova imagem ${index + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removePendingImage(index)}
                          aria-label={`Remover nova imagem ${index + 1}`}
                          className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-red-600 shadow"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 dark:border-neutral-800/60 sm:flex-row sm:justify-end">
              {editingId && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleCloseForm}
                  className="h-10 w-full rounded-xl text-xs font-semibold sm:w-48 bg-red-600 hover:bg-red-700 text-white shadow-md shadow-red-500/10"
                >
                  Cancelar Edição
                </Button>
              )}
              <Button
                type="submit"
                disabled={saving}
                className="w-full sm:w-48 h-10 gap-2 rounded-xl text-xs font-semibold bg-blue-500 hover:bg-blue-600 text-white shadow-md shadow-blue-500/10"
              >
                {saving ? "Salvando..." : editingId ? "Atualizar Notícia" : "Publicar Notícia"}
              </Button>
            </div>
          </form>
            </section>
          </div>
        )}

        <div className="space-y-4">
          <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-3 rounded-full bg-blue-500" />
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Feed de Publicações Ativas</h3>
              <span className="text-xs text-gray-400">
                {noticiasVisiveis.length} de {noticias.length}
              </span>
            </div>
            <div className="relative w-full sm:max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Pesquisar notícias..."
                aria-label="Pesquisar notícias"
                className="h-10 rounded-xl border-gray-200 pl-9 text-sm dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/40 dark:text-white shadow-sm"
              />
            </div>
          </div>

          {categorias.length > 0 && (
            <div className="flex flex-wrap gap-2 px-1">
              <button
                type="button"
                onClick={() => setFiltroCategoria("todas")}
                aria-pressed={filtroCategoria === "todas"}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filtroCategoria === "todas"
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-gray-200 text-gray-600 hover:border-blue-300 dark:border-neutral-800 dark:text-gray-400"
                }`}
              >
                Todas
              </button>
              {categorias.map((categoria) => {
                const ativa = filtroCategoria === categoria.id;
                const cores = categoriaCores(categoria.cor);

                return (
                  <button
                    key={categoria.id}
                    type="button"
                    onClick={() => setFiltroCategoria(categoria.id)}
                    aria-pressed={ativa}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      ativa
                        ? ""
                        : "border-gray-200 text-gray-600 hover:border-gray-300 dark:border-neutral-800 dark:text-gray-400"
                    }`}
                    style={
                      ativa
                        ? {
                            backgroundColor: cores.soft,
                            color: cores.solid,
                            borderColor: cores.border,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: cores.solid }}
                    />
                    {categoria.nome}
                  </button>
                );
              })}
            </div>
          )}

          {noticiasVisiveis.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-neutral-900/20 rounded-2xl border border-gray-100 dark:border-neutral-800/80">
              <Newspaper className="w-8 h-8 text-gray-300 dark:text-neutral-700 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-gray-800 dark:text-gray-200">
                {noticias.length === 0
                  ? "Nenhuma notícia registrada"
                  : "Nenhuma notícia encontrada"}
              </h4>
              <p className="text-xs text-gray-400 dark:text-gray-500 max-w-xs mx-auto mt-0.5">
                {noticias.length === 0
                  ? "Clique em “Nova Notícia” para criar sua primeira publicação."
                  : "Ajuste a pesquisa ou selecione outra categoria."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {noticiasVisiveis.map((noticia) => {
                const isDeleting = deletingId === noticia.id;
                const imageKeys = noticia.imagens?.length
                  ? noticia.imagens
                  : noticia.imagem
                    ? [noticia.imagem]
                    : [];

                return (
                  <div
                    key={noticia.id}
                    className="p-5 bg-white dark:bg-neutral-900/40 rounded-2xl border border-gray-100 dark:border-neutral-800/80 relative flex flex-col justify-between transition-all hover:shadow-sm hover:border-gray-200/60 dark:hover:border-neutral-800 group"
                  >
                    {isDeleting && (
                      <div className="absolute inset-0 bg-white/90 dark:bg-neutral-950/90 backdrop-blur-sm flex items-center justify-center rounded-2xl z-20 border border-blue-500/20">
                        <div className="flex items-center gap-2.5 bg-white dark:bg-neutral-900 p-4 rounded-xl shadow-md border border-gray-100 dark:border-neutral-800">
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent" />
                          <p className="font-bold text-xs text-gray-800 dark:text-gray-100">Removendo registro...</p>
                        </div>
                      </div>
                    )}

                    <div className={isDeleting ? "opacity-40 blur-xs pointer-events-none" : ""}>
                      <div className="flex items-center justify-between gap-4 mb-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-400 dark:text-gray-500">
                          <Calendar className="w-3.5 h-3.5 text-blue-500/70" />
                          {new Date(noticia.createdAt).toLocaleDateString("pt-BR")}
                        </div>

                        <div className="flex items-center gap-1 shadow-sm rounded-lg border border-gray-100 dark:border-neutral-800/60 bg-gray-50/50 dark:bg-neutral-900/60 p-0.5">
                          <Button
                            onClick={() => handleEdit(noticia)}
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 rounded-md text-gray-500 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-neutral-800"
                            disabled={isDeleting}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            onClick={() => handleDelete(noticia.id)}
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 rounded-md text-gray-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-white dark:hover:bg-neutral-800"
                            disabled={isDeleting}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-4 items-start">
                        {imageKeys.length > 0 && (
                          <div
                            className={`grid w-full shrink-0 gap-2 sm:w-56 ${
                              imageKeys.length === 1 ? "grid-cols-1" : "grid-cols-2"
                            }`}
                          >
                            {imageKeys.map((filename, index) => (
                              <div
                                key={filename}
                                className="relative aspect-video overflow-hidden rounded-xl border border-gray-150 bg-gray-50 shadow-inner dark:border-neutral-800 dark:bg-neutral-950"
                              >
                                <img
                                  src={getImageUrl(filename)}
                                  alt={`${noticia.titulo} - imagem ${index + 1}`}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-gray-900 dark:text-white leading-snug break-words group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors">
                            {noticia.titulo}
                          </h4>
                          {(noticia.categorias ?? []).length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {noticia.categorias.map((categoria) => {
                                const cores = categoriaCores(categoria.cor);
                                return (
                                  <span
                                    key={categoria.id}
                                    className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                                    style={{
                                      backgroundColor: cores.soft,
                                      color: cores.solid,
                                    }}
                                  >
                                    {categoria.nome}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed break-words whitespace-pre-wrap">
                            {noticia.conteudo}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}