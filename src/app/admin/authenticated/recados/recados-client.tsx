// src/app/admin/authenticated/recados/recados-client.tsx
"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { AppUserRole } from "@/src/types/user";
import Image from "next/image";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import { LoadingOverlay } from "@/src/components/ui/loading-overlay";
import { categoriaCores } from "@/src/lib/categoria-cor";
import {
  ArrowLeft,
  Megaphone,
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
  Plus,
  Search,
} from "lucide-react";
import {
  MAX_IMAGE_BATCH_BYTES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGES_PER_POST,
} from "@/src/lib/media-limits";

type PendingImage = {
  file: File;
  preview: string;
};

interface Categoria {
  id: number;
  nome: string;
  slug: string;
  cor?: string | null;
}

interface Recado {
  id: number;
  titulo: string;
  conteudo: string;
  imagem?: string;
  imagens: string[];
  unidadeId: number;
  unidadeIds: number[];
  unidade: { id: number; nome: string };
  categorias: Categoria[];
  createdAt: string | Date;
  updatedAt?: string | Date;
}

interface Unidade {
  id: number;
  nome: string;
}

interface Props {
  initialRecados: Recado[];
  initialUnidades: Unidade[];
  initialCategorias: Categoria[];
  userRoles: AppUserRole[];
  userUnidadeId: number | null;
}

function getImageUrl(filename: string) {
  return `/admin/api/uploads/recados/${filename}`;
}

/* Pequeno selo colorido de categoria */
function CategoriaTag({ categoria }: { categoria: Categoria }) {
  const cores = categoriaCores(categoria.cor);
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
      style={{ backgroundColor: cores.soft, color: cores.solid }}
    >
      {categoria.nome}
    </span>
  );
}

export default function RecadosClient({
  initialRecados,
  initialUnidades,
  initialCategorias,
  userRoles,
  userUnidadeId,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [recados, setRecados] = useState<Recado[]>(initialRecados);
  const [unidades] = useState<Unidade[]>(initialUnidades);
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
  const isMessageOnly =
    userRoles.includes("MESSAGEONLY");
  const isMessageAdmin =
    userRoles.includes("MESSAGEADMIN");
  const isMessageNews =
    userRoles.includes("MESSAGENEWS");

  const isSolicitante =
    isMessageOnly &&
    !isOwner &&
    !isAdmin &&
    !isMessageAdmin &&
    !isMessageNews;
  const isUnidadeRestrita = !isOwner && !isMessageNews;
  const podeRevisarSolicitacoes =
    isOwner ||
    isAdmin ||
    isMessageAdmin ||
    isMessageNews;

  const [formData, setFormData] = useState({
    titulo: "",
    conteudo: "",
    unidadeIds:
      isUnidadeRestrita && userUnidadeId
        ? [userUnidadeId]
        : ([] as number[]),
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
  const [selectedUnidades, setSelectedUnidades] = useState<Record<number, boolean>>(
    isUnidadeRestrita && userUnidadeId
      ? { [userUnidadeId]: true }
      : {}
  );

  useEffect(() => {
    setLoading(false);
  }, []);

  useEffect(() => {
    fetch("/admin/api/recados/solicitacoes?status=PENDENTE")
      .then((r) => r.json())
      .then((data) => setPendentesCount(Array.isArray(data) ? data.length : 0))
      .catch(() => { });
  }, []);

  const handleCheckboxChange = (unidadeId: number) => {
    setSelectedUnidades((prev) => {
      const newState = { ...prev, [unidadeId]: !prev[unidadeId] };

      setFormData((prevForm) => ({
        ...prevForm,
        unidadeIds: Object.keys(newState)
          .filter((id) => newState[Number(id)])
          .map(Number),
      }));

      return newState;
    });
  };

  const toggleCategoria = (id: number) => {
    setFormData((prev) => ({
      ...prev,
      categoriaIds: prev.categoriaIds.includes(id)
        ? prev.categoriaIds.filter((c) => c !== id)
        : [...prev.categoriaIds, id],
    }));
  };

  const canManageRecado = useCallback(
    (recado: Recado) => {
      if (isOwner || isMessageNews) return true;
      const ehMultiUnidade = recado.unidadeIds.length > 1;
      const ehSuaUnidade = recado.unidadeId === userUnidadeId;
      return !ehMultiUnidade && ehSuaUnidade;
    },
    [isOwner, isMessageNews, userUnidadeId]
  );

  const resetForm = () => {
    setFormOpen(false);
    setFormData({
      titulo: "",
      conteudo: "",
      unidadeIds: [],
      categoriaIds: [],
    });
    setExistingImages([]);
    clearPendingImages();
    setEditingId(null);
    setSelectedUnidades(
      isUnidadeRestrita && userUnidadeId
        ? { [userUnidadeId]: true }
        : {}
    );
  };

  const handleEdit = (recado: Recado) => {
    if (!canManageRecado(recado)) {
      alert("⛔ Você só pode editar recados da sua própria unidade!");
      return;
    }

    clearPendingImages();
    setExistingImages(
      recado.imagens?.length
        ? recado.imagens
        : recado.imagem
          ? [recado.imagem]
          : [],
    );
    setEditingId(recado.id);
    setFormOpen(true);

    const ids = recado.unidadeIds.length > 0 ? recado.unidadeIds : [recado.unidadeId];
    setFormData({
      titulo: recado.titulo,
      conteudo: recado.conteudo,
      unidadeIds: ids,
      categoriaIds: (recado.categorias ?? []).map((c) => c.id),
    });

    const selected: Record<number, boolean> = {};
    ids.forEach((id) => {
      selected[id] = true;
    });
    setSelectedUnidades(selected);
  };

  const handleCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const handleDelete = async (id: number) => {
    const recado = recados.find((r) => r.id === id);

    if (recado && !canManageRecado(recado)) {
      alert("⛔ Você só pode excluir recados da sua própria unidade!");
      return;
    }

    if (isSolicitante) {
      if (!confirm("Isso enviará uma solicitação de exclusão para aprovação. Deseja continuar?")) return;

      setDeletingId(id);
      try {
        const fd = new FormData();
        fd.append("tipo", "DELETE");
        fd.append("recadoId", id.toString());

        const res = await fetch("/admin/api/recados/solicitacoes", {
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
      const res = await fetch(`/admin/api/recados/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const error = await res.json();
        alert(`Erro: ${error.error || "Falha ao excluir"}`);
        return;
      }
      setRecados((prev) => prev.filter((r) => r.id !== id));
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

    const currentUnidadeIds = Object.keys(selectedUnidades)
      .filter((id) => selectedUnidades[Number(id)])
      .map(Number);

    if (!formData.titulo?.trim() || !formData.conteudo?.trim() || currentUnidadeIds.length === 0) {
      alert("Título, conteúdo e pelo menos 1 unidade são obrigatórios!");
      setSaving(false);
      return;
    }

    try {
      const fd = new FormData();
      fd.append("titulo", formData.titulo);
      fd.append("conteudo", formData.conteudo);
      currentUnidadeIds.forEach((id) => fd.append("unidadeIds[]", id.toString()));
      formData.categoriaIds.forEach((id) => fd.append("categoriaIds[]", id.toString()));
      fd.append("imagensMantidasDefinidas", "true");
      existingImages.forEach((filename) =>
        fd.append("imagensMantidas[]", filename),
      );
      pendingImages.forEach(({ file }) =>
        fd.append("imagens[]", file),
      );

      let url = "/admin/api/recados";
      let method = editingId ? "PUT" : "POST";

      if (isSolicitante) {
        url = "/admin/api/recados/solicitacoes";
        method = "POST";
        fd.append("tipo", editingId ? "UPDATE" : "CREATE");
        if (editingId) {
          fd.append("recadoId", editingId.toString());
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

      resetForm();

      if (isSolicitante) {
        alert("✅ Solicitação enviada! Aguarde a aprovação de um administrador para que ela apareça no mural.");
        return;
      }

      const refreshed = await fetch("/admin/api/recados").then((r) => r.json());
      setRecados(
        Array.isArray(refreshed)
          ? refreshed.map((r: any) => ({
            ...r,
            imagem: r.imagem || undefined,
            imagens: Array.isArray(r.imagens) ? r.imagens : r.imagem ? [r.imagem] : [],
            unidade: r.unidade,
            unidadeIds: r.unidadeIds || [],
            categorias: r.categorias || [],
          }))
          : []
      );

      router.refresh();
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
  const recadosVisiveis = recados.filter((recado) => {
    const correspondeCategoria =
      filtroCategoria === "todas" ||
      (recado.categorias ?? []).some(
        (categoria) => categoria.id === filtroCategoria,
      );
    const textoBusca = [
      recado.titulo,
      recado.conteudo,
      ...(recado.categorias ?? []).map((categoria) => categoria.nome),
      ...unidades
        .filter((unidade) =>
          recado.unidadeIds.length > 0
            ? recado.unidadeIds.includes(unidade.id)
            : unidade.id === recado.unidadeId,
        )
        .map((unidade) => unidade.nome),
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

        {/* Topbar / Header Administrativo */}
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
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
                  <Megaphone className="h-5 w-5" />
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
                  Gerenciar Recados
                </h1>
              </div>
            </div>
            <p className="pl-14 text-sm text-gray-500 dark:text-gray-400">
              {isSolicitante
                ? "Envie solicitações de comunicados para aprovação da sua unidade."
                : "Envie comunicados instantâneos direcionados a uma ou múltiplas unidades."}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-2 shrink-0 sm:justify-end">
            <Button
              type="button"
              onClick={handleCreate}
              className="h-11 gap-2 rounded-xl bg-orange-600 px-5 text-sm font-bold text-white shadow-lg shadow-orange-600/25 hover:bg-orange-700"
            >
              <Plus className="h-4 w-4" />
              Novo Recado
            </Button>

            {(podeRevisarSolicitacoes || isSolicitante) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push("/admin/authenticated/recados/solicitacoes")}
                className="relative h-10 gap-2 rounded-xl border-gray-200 px-4 text-sm font-semibold dark:border-neutral-800"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                {isSolicitante ? "Minhas Solicitações" : "Solicitações"}
                {pendentesCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-orange-600 text-white text-[9px] font-bold rounded-full h-4 min-w-4 px-1 flex items-center justify-center">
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
            aria-labelledby="recado-form-title"
          >
            <button
              type="button"
              aria-label="Fechar formulário de recado"
              onClick={resetForm}
              disabled={saving}
              className="absolute inset-0 bg-black/50 backdrop-blur-md disabled:cursor-not-allowed"
            />
            <section className="relative z-10 mb-0 max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-gray-100 bg-white p-5 shadow-2xl dark:border-neutral-800/80 dark:bg-[#111a2d] sm:p-7">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-neutral-800/60 pb-4 mb-6">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
              <div>
                <h2 id="recado-form-title" className="text-lg font-bold text-gray-900 dark:text-white">
                  {editingId
                    ? isSolicitante ? "Solicitar Edição de Recado" : "Editar Recado Selecionado"
                    : isSolicitante ? "Solicitar Novo Comunicado" : "Escrever Novo Comunicado"}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Defina o escopo, corpo da mensagem e configure os destinatários de destino.
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={resetForm}
              disabled={saving}
              aria-label="Fechar formulário de recado"
              className="h-9 w-9 shrink-0 rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-neutral-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {isSolicitante && (
            <div className="flex items-start gap-2 p-3 mb-5 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 text-[11px] text-blue-700 dark:text-blue-400">
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              Suas alterações são enviadas como solicitação e só aparecem no mural após aprovação de um administrador.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

              {/* Inputs de Conteúdo */}
              <div className="lg:col-span-2 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Título do Recado</label>
                  <Input
                    value={formData.titulo}
                    onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
                    placeholder="Ex: Manutenção agendada, Reunião geral..."
                    className="h-12 rounded-xl border-gray-200 text-sm dark:border-neutral-800"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Mensagem</label>
                  <textarea
                    value={formData.conteudo}
                    onChange={(e) => setFormData({ ...formData, conteudo: e.target.value })}
                    placeholder="Descreva aqui o aviso de forma clara..."
                    rows={7}
                    className="flex w-full resize-y rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                    required
                  />
                </div>

                {/* Categorias */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Categorias</label>
                    <span className="text-[10px] text-gray-400">
                      {formData.categoriaIds.length > 0
                        ? `${formData.categoriaIds.length} selecionada(s)`
                        : "Opcional"}
                    </span>
                  </div>

                  {categorias.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 dark:border-neutral-800 px-3 py-3 text-[11px] text-gray-400">
                      Nenhuma categoria cadastrada.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {categorias.map((c) => {
                        const selecionada = formData.categoriaIds.includes(c.id);
                        const cores = categoriaCores(c.cor);

                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleCategoria(c.id)}
                            aria-pressed={selecionada}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all duration-200 ${selecionada
                              ? ""
                              : "border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:border-neutral-800 dark:text-gray-400 dark:hover:border-neutral-700"
                              }`}
                            style={
                              selecionada
                                ? { backgroundColor: cores.soft, color: cores.solid, borderColor: cores.border }
                                : undefined
                            }
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: cores.solid }}
                            />
                            {c.nome}
                            {selecionada && <Check className="h-3 w-3" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Seletor de Unidades & Upload Dinâmico */}
              <div className="space-y-4">

                {/* Distribuição por Unidade */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 dark:text-gray-300">Destinatários autorizados</label>

                  {isUnidadeRestrita ? (
                    <div className="p-3.5 border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/10 rounded-xl flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400">Unidade Vinculada Fixa</p>
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-500 truncate">
                          {unidades.find((u) => u.id === userUnidadeId)?.nome}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="max-h-28 overflow-y-auto border border-gray-200 dark:border-neutral-800 rounded-xl p-2 bg-gray-50/50 dark:bg-neutral-900/60 space-y-1 custom-scrollbar">
                      {unidades.map((unidade) => (
                        <label key={unidade.id} className="flex items-center p-1.5 hover:bg-white dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors group">
                          <input
                            type="checkbox"
                            checked={selectedUnidades[unidade.id] || false}
                            onChange={() => handleCheckboxChange(unidade.id)}
                            className="w-3.5 h-3.5 text-orange-600 bg-gray-150 border-gray-300 rounded focus:ring-orange-500 focus:ring-offset-0 mr-2.5"
                          />
                          <span className="text-[11px] font-medium text-gray-600 dark:text-gray-300 group-hover:text-orange-500 transition-colors truncate">
                            {unidade.nome}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {/* Upload de imagens */}
                <div className="space-y-1.5">
                  <div
                    className={`relative border-2 border-dashed rounded-xl p-4 text-center transition-all duration-200 h-[106px] flex flex-col justify-center items-center ${dragActive
                      ? "border-orange-400 bg-orange-50/20"
                      : "border-gray-200 dark:border-neutral-800 hover:border-orange-400/60 hover:bg-gray-50/50 dark:hover:bg-neutral-800/40"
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
                      <UploadCloud className="w-6 h-6 mb-1 text-gray-400" />
                      <p className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">Adicionar imagens</p>
                      <p className="text-[9px] text-gray-400">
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
            </div>

            <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 dark:border-neutral-800/60 sm:flex-row sm:justify-end">
              {editingId && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={resetForm}
                  className="h-10 w-full rounded-xl text-xs font-semibold sm:w-48 bg-red-600 hover:bg-red-700 text-white shadow-md shadow-red-500/10"
                >
                  Cancelar Edição
                </Button>
              )}
              <Button
                type="submit"
                disabled={saving}
                className="w-full sm:w-48 h-10 gap-2 rounded-xl text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white shadow-md shadow-orange-500/10"
              >
                {saving
                  ? "Salvando..."
                  : isSolicitante
                    ? editingId ? "Solicitar Atualização" : "Solicitar Publicação"
                    : editingId ? "Atualizar Recado" : "Disparar Recado"}
              </Button>
            </div>
          </form>
            </section>
          </div>
        )}

        {/* Feed de Recados */}
        <div className="space-y-4">
          <div className="space-y-3 px-1">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-3 rounded-full bg-orange-500" />
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Mural de Recados Ativos</h3>
                <span className="text-xs text-gray-400">
                  {recadosVisiveis.length} de {recados.length}
                </span>
              </div>
              <div className="relative w-full sm:max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Pesquisar recados..."
                  aria-label="Pesquisar recados"
                  className="h-10 rounded-xl border-gray-200 pl-9 text-sm dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/40 dark:text-white shadow-sm"
                />
              </div>
            </div>

            {categorias.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setFiltroCategoria("todas")}
                  aria-pressed={filtroCategoria === "todas"}
                  className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    filtroCategoria === "todas"
                      ? "border-orange-600 bg-orange-600 text-white"
                      : "border-gray-200 text-gray-600 hover:border-orange-300 dark:border-neutral-800 dark:text-gray-400"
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
          </div>

          {recadosVisiveis.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-neutral-900/20 rounded-2xl border border-gray-100 dark:border-neutral-800/80">
              <Megaphone className="w-8 h-8 text-gray-300 dark:text-neutral-700 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-gray-800 dark:text-gray-200">
                {recados.length === 0
                  ? "Nenhum recado no mural"
                  : "Nenhum recado encontrado"}
              </h4>
              <p className="text-xs text-gray-400 dark:text-gray-500 max-w-xs mx-auto mt-0.5">
                {recados.length === 0
                  ? "Clique em “Novo Recado” para criar seu primeiro comunicado."
                  : "Ajuste a pesquisa ou selecione outra categoria."}
              </p>
            </div>
          ) : (
            /* Layout Estritamente Vertical */
            <div className="flex flex-col gap-4">
              {recadosVisiveis.map((recado) => {
                const isDeleting = deletingId === recado.id;
                const podeGerenciar = canManageRecado(recado);
                const imageKeys = recado.imagens?.length
                  ? recado.imagens
                  : recado.imagem
                    ? [recado.imagem]
                    : [];
                const unidadesExibicao = unidades.filter((u) =>
                  recado.unidadeIds.length > 0 ? recado.unidadeIds.includes(u.id) : u.id === recado.unidadeId
                );
                const corPrincipal = recado.categorias?.[0]
                  ? categoriaCores(recado.categorias[0].cor).solid
                  : null;

                return (
                  <div
                    key={recado.id}
                    className="p-5 bg-white dark:bg-neutral-900/40 rounded-2xl border border-gray-100 dark:border-neutral-800/80 relative flex flex-col justify-between transition-all hover:shadow-sm hover:border-gray-200/60 dark:hover:border-neutral-800 group overflow-hidden"
                  >
                    {/* Faixa com a cor da primeira categoria */}
                    {corPrincipal && (
                      <span
                        className="absolute inset-y-0 left-0 w-1"
                        style={{ backgroundColor: corPrincipal }}
                      />
                    )}

                    {isDeleting && (
                      <div className="absolute inset-0 bg-white/90 dark:bg-neutral-950/90 backdrop-blur-sm flex items-center justify-center rounded-2xl z-20 border border-orange-500/20">
                        <div className="flex items-center gap-2.5 bg-white dark:bg-neutral-900 p-4 rounded-xl shadow-md border border-gray-100 dark:border-neutral-800">
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-orange-500 border-t-transparent" />
                          <p className="font-bold text-xs text-gray-800 dark:text-gray-100">
                            {isSolicitante ? "Enviando solicitação..." : "Removendo registro..."}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className={isDeleting ? "opacity-40 blur-xs pointer-events-none" : ""}>

                      {/* Meta info & Botões de Ação */}
                      <div className="flex items-center justify-between gap-4 mb-3">
                        <div className="flex flex-wrap items-center gap-y-1 gap-x-2.5 text-[11px] font-medium text-gray-400 dark:text-gray-500">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-orange-500/70" />
                            {new Date(recado.createdAt).toLocaleDateString("pt-BR")}
                          </span>
                          <span className="flex items-center gap-1 max-w-[240px] sm:max-w-md truncate">
                            <MapPin className="w-3.5 h-3.5 text-orange-500/70 shrink-0" />
                            {unidadesExibicao.map((u) => u.nome).join(", ")}
                          </span>
                          {!podeGerenciar && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-[9px] font-bold rounded-md uppercase border border-blue-100/40 dark:border-blue-900/30">
                              <Lock className="w-2.5 h-2.5" /> Escopo Global
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shadow-sm rounded-lg border border-gray-100 dark:border-neutral-800/60 bg-gray-50/50 dark:bg-neutral-900/60 p-0.5 shrink-0">
                          {podeGerenciar ? (
                            <>
                              <Button
                                onClick={() => handleEdit(recado)}
                                size="icon"
                                variant="ghost"
                                title={isSolicitante ? "Solicitar edição" : "Editar"}
                                className="h-7 w-7 rounded-md text-gray-500 hover:text-orange-500 dark:hover:text-orange-400 hover:bg-white dark:hover:bg-neutral-800"
                                disabled={isDeleting}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                onClick={() => handleDelete(recado.id)}
                                size="icon"
                                variant="ghost"
                                title={isSolicitante ? "Solicitar exclusão" : "Excluir"}
                                className="h-7 w-7 rounded-md text-gray-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-white dark:hover:bg-neutral-800"
                                disabled={isDeleting}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          ) : (
                            <span className="text-[10px] text-gray-400 px-2 font-medium italic">
                              Apenas Leitura
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Conteúdo do Card Alinhado na Horizontal/Vertical Fluída */}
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
                                  alt={`${recado.titulo} - imagem ${index + 1}`}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="space-y-1.5 min-w-0 flex-1">
                          {(recado.categorias ?? []).length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {recado.categorias.map((c) => (
                                <CategoriaTag key={c.id} categoria={c} />
                              ))}
                            </div>
                          )}

                          <h4 className="text-sm font-bold text-gray-900 dark:text-white leading-snug break-words group-hover:text-orange-500 dark:group-hover:text-orange-400 transition-colors">
                            {recado.titulo}
                          </h4>
                          {/* Texto corrido e completo, respeitando quebras de parágrafo */}
                          <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed break-words whitespace-pre-wrap">
                            {recado.conteudo}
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