export type SistemaDisponivel = {
  url: string;
  name: string;
  searchTerms: string[];
  icon: string;
  color: string;
  badge: string;
  unidades?: number[];
};

export const sistemasDisponiveis: SistemaDisponivel[] = [
  {
    url: "https://helpdesk.naturafrig.com.br/",
    name: "Chamados TI",
    searchTerms: ["helpdesk", "chamados", "suporte", "ti"],
    icon: "/assets/images/logos/logo-help-ok - Copia.png",
    color: "border-neutral-500/20 hover:border-neutral-500 group-hover:text-neutral-500 hover:shadow-neutral-500/10",
    badge: "bg-neutral-500/10 text-neutral-600 dark:text-neutral-400",
  },
  {
    url: "http://172.16.10.4:8220/webapp/",
    name: "PROTHEUS",
    searchTerms: ["totvs"],
    icon: "/assets/images/logos/protheus.png",
    color: "border-cyan-500/20 hover:border-cyan-400 group-hover:text-cyan-400 hover:shadow-cyan-500/10",
    badge: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300",
  },
  {
    url: "http://172.16.10.4:7017/login",
    name: "Smartview",
    searchTerms: ["totvs"],
    icon: "/assets/images/logos/smartview.png",
    color: "border-slate-500/20 hover:border-slate-500 group-hover:text-slate-500 hover:shadow-slate-500/10",
    badge: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
  },
  {
    url: "http://172.16.8.5:6969/",
    name: "Busca PROTHEUS",
    searchTerms: ["totvs"],
    icon: "/assets/images/icons/icons8-magnifying-glass-96.png",
    color: "border-sky-500/20 hover:border-sky-500 group-hover:text-sky-500 hover:shadow-sky-500/10",
    badge: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
  {
    url: "https://platform.senior.com.br/",
    name: "SeniorX",
    searchTerms: ["senior", "seniorx"],
    icon: "/assets/images/logos/logo-senior.png",
    color: "border-emerald-500/20 hover:border-emerald-500 group-hover:text-emerald-500 hover:shadow-emerald-500/10",
    badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  {
    url: "https://chatcorporativo.naturafrig.com.br/",
    name: "Chat Corporativo",
    searchTerms: ["mensagens", "chat", "comunicação"],
    icon: "/assets/images/logos/chat-corporativo.png",
    color: "border-slate-500/20 hover:border-slate-500 group-hover:text-slate-500 hover:shadow-slate-500/10",
    badge: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
  },
  {
    url: "https://webmail.naturafrig.com.br/",
    name: "Webmail",
    searchTerms: ["nexmail", "email"],
    icon: "/assets/images/logos/webmail-logo.svg",
    color: "border-orange-500/20 hover:border-orange-500 group-hover:text-orange-500 hover:shadow-orange-500/10",
    badge: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  },
  {
    url: "http://172.16.20.138:8080/",
    name: "Controle de Terceiros e Chaves",
    searchTerms: ["portaria", "terceiros", "chaves", "controle"],
    icon: "/assets/images/logos/portaria-controleTC.png",
    color: "border-amber-500/20 hover:border-amber-500 group-hover:text-amber-500 hover:shadow-amber-500/10",
    badge: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    unidades: [2],
  },
  {
    url: "https://naturafrigalimentos.twygoead.com/",
    name: "EAD Naturafrig",
    searchTerms: ["Twygo"],
    icon: "/assets/images/logos/logo-twygo.png",
    color: "border-purple-500/20 hover:border-purple-400 group-hover:text-purple-400 hover:shadow-purple-500/10",
    badge: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  },
  {
    url: "http://172.16.8.5:4100/",
    name: "Controle de Vouchers",
    searchTerms: ["unifi", "vouchers", "wifi"],
    icon: "/assets/images/logos/ubiquiti-unifi.png",
    color: "border-blue-500/20 hover:border-blue-400 group-hover:text-blue-400 hover:shadow-blue-500/10",
    badge: "bg-blue-500/10 text-blue-600 dark:text-blue-300",
  },
];
