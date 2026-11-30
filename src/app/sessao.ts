import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { obterComerciante, type Comerciante } from "@/adapters/repositorio";

export async function exigirUsuario(): Promise<string> {
  const s = await auth();
  const id = s?.user?.id;
  if (!id) redirect("/entrar");
  return id;
}

/** Usuário logado e com cadastro do negócio feito; senão redireciona. */
export async function exigirComerciante(): Promise<Comerciante> {
  const usuarioId = await exigirUsuario();
  const c = await obterComerciante(usuarioId);
  if (!c) redirect("/bem-vindo");
  return c;
}
