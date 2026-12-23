import { headers } from "next/headers";
import { getUnidadeByIp } from "@/src/lib/getUnidadeByIp";
import { LinksUtilClient } from "./links-uteis-client";

export default async function LinksUtilPage() {
  const requestHeaders = await headers();
  const ip =
    requestHeaders.get("x-forwarded-for") ??
    requestHeaders.get("x-real-ip") ??
    requestHeaders.get("x-forwarded-host");
  const unidadeId = getUnidadeByIp(ip);

  return <LinksUtilClient unidadeId={unidadeId} />;
}