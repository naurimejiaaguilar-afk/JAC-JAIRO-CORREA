import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ documento?: string }> };

/** Ruta anterior: se integró al portal de afiliados. */
export default async function ConsultaRedirect({ searchParams }: Props) {
  const { documento } = await searchParams;
  redirect(documento ? `/afiliados?documento=${encodeURIComponent(documento)}` : "/afiliados");
}
