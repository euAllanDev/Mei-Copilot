"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const itens = [
  { href: "/inicio", rotulo: "Início", d: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/anotar", rotulo: "Anotar", d: "M12 5v14M5 12h14", classe: "anotar" },
  { href: "/clientes", rotulo: "Clientes", d: "M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-1a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" },
  { href: "/numeros", rotulo: "Números", d: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
];

export function Nav() {
  const atual = usePathname();
  return (
    <nav className="nav" aria-label="Navegação principal">
      {itens.map((i) => (
        <Link key={i.href} href={i.href} className={[i.classe ?? "", atual.startsWith(i.href) ? "ativo" : ""].join(" ")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={i.d} />
          </svg>
          {i.rotulo}
        </Link>
      ))}
    </nav>
  );
}
