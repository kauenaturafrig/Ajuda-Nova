"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, Link2, Search } from "lucide-react";
import { sistemasDisponiveis as sistemas } from "./sistemas-data";

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function LinksUtilClient({ unidadeId }: { unidadeId: number | null }) {
  const [busca, setBusca] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openInNewTab = (url: string) => {
    const newTab = window.open(url, "_blank", "noopener,noreferrer");
    newTab?.focus();
  };

  const termo = normalize(busca.trim());
  const sistemasFiltrados = sistemas.filter(
    ({ name, searchTerms, unidades }) =>
      (!unidades || (unidadeId !== null && unidades.includes(unidadeId))) &&
      normalize([name, ...searchTerms].join(" ")).includes(termo),
  );

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-[100rem]">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-10 pb-6 border-b border-gray-100 dark:border-neutral-800">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="flex items-center justify-center w-14 h-14 rounded-2xl shrink-0 shadow-sm bg-gray-50 dark:bg-gray-600/30 text-gray-600 dark:text-gray-400">
                <Link2 className="h-[1.875rem] w-[1.875rem]" />
              </span>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
                Sistemas Naturafrig
              </h1>
            </div>
            <p className="text-base text-gray-500 dark:text-gray-400">
              Acesso corporativo unificado aos sistemas essenciais da empresa.
            </p>
          </div>
        </div>

        <div className="relative mb-6 w-full max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[1.0625rem] w-[1.0625rem] -translate-y-1/2 text-gray-400" />
          <input
            ref={inputRef}
            type="search"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Buscar sistema..."
            aria-label="Buscar sistema"
            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-11 pr-20 text-sm text-gray-900 shadow-sm transition-all duration-200 placeholder:text-gray-400 hover:border-gray-300 focus:border-emerald-500/50 focus:outline-none focus:ring-4 focus:ring-emerald-500/10 dark:border-neutral-800 dark:bg-neutral-500/60 dark:text-white dark:hover:border-neutral-700"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-gray-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-gray-400 sm:block">
            Ctrl K
          </kbd>
        </div>

        {sistemasFiltrados.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sistemasFiltrados.map(({ url, name, icon, color, badge }) => (
              <div
                key={name}
                onClick={() => openInNewTab(url)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    openInNewTab(url);
                  }
                }}
                className={`
                group relative flex flex-col items-center justify-center h-48
                w-full
                bg-white dark:bg-[#111a2d]
                border rounded-3xl p-6 shadow-sm cursor-pointer
                transition-all duration-300 ease-out
                hover:-translate-y-1.5 hover:shadow-xl dark:hover:bg-neutral-500/60
                ${color}
              `}
              >
                <div className={`absolute top-4 right-4 flex items-center justify-center p-1.5 rounded-xl opacity-40 group-hover:opacity-100 transition-opacity duration-300 ${badge}`}>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </div>

                <div className="relative w-36 h-16 mb-4 transform group-hover:scale-105 transition-transform duration-300">
                  <Image
                    src={icon}
                    alt={name}
                    fill
                    className="object-contain filter dark:brightness-110 drop-shadow-sm"
                  />
                </div>

                <h3 className="text-center text-lg font-semibold text-gray-800 dark:text-neutral-200 group-hover:text-gray-900 dark:group-hover:text-white transition-colors duration-200">
                  {name}
                </h3>

                <div className="absolute inset-x-12 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-current to-transparent opacity-0 group-hover:opacity-20 transition-opacity duration-300" />
              </div>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
            Nenhum sistema encontrado.
          </p>
        )}
      </div>
    </div>
  );
}