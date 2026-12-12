"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { whatsappHref } from "@/lib/whatsapp";

type SiteHeaderProps = {
  variant?: "overlay" | "bar";
};

export default function SiteHeader({
  variant = "overlay",
}: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const controlsRef = useRef<HTMLDivElement>(null);
  const menuToggleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    }

    function handleClick(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !controlsRef.current?.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("click", handleClick);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("click", handleClick);
    };
  }, []);

  const header = (
    <header className="hx-hd">
      <Link className="hx-lg" href="/" onClick={() => setMenuOpen(false)}>
        MF Kinesiología Activa
      </Link>
      <div className="hx-ctl" ref={controlsRef}>
        <input
          type="checkbox"
          id="m"
          className="hx-vh"
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-controls="site-menu"
          checked={menuOpen}
          ref={menuToggleRef}
          onChange={(event) => setMenuOpen(event.target.checked)}
        />
        <label
          className="hx-bt"
          htmlFor="m"
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
        >
          <i />
          <i />
          <i />
        </label>
        <nav className="hx-mn" id="site-menu" aria-label="Menú principal">
          <Link href="/" onClick={() => setMenuOpen(false)}>
            Inicio
          </Link>
          <Link href="/ingresar" onClick={() => setMenuOpen(false)}>
            Ingresar
          </Link>
          <Link href="/#servicios" onClick={() => setMenuOpen(false)}>
            Servicios
          </Link>
          <Link href="/pilates" onClick={() => setMenuOpen(false)}>
            Pilates
          </Link>
          <Link href="/#equipo" onClick={() => setMenuOpen(false)}>
            Equipo
          </Link>
          <Link href="/#turnos" onClick={() => setMenuOpen(false)}>
            Sacar turno
          </Link>
          <a
            href={whatsappHref()}
            onClick={() => setMenuOpen(false)}
          >
            Contactanos
          </a>
        </nav>
      </div>
    </header>
  );

  return variant === "bar" ? (
    <div className="site-header-band">{header}</div>
  ) : (
    header
  );
}
