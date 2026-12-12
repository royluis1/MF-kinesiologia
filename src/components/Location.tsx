"use client";

import { useEffect, useState } from "react";

export default function Location() {
  const [mapLoaded, setMapLoaded] = useState(false);
  const [showFallback, setShowFallback] = useState(false);

  useEffect(() => {
    if (mapLoaded) return;

    const timeout = window.setTimeout(() => setShowFallback(true), 10000);
    return () => window.clearTimeout(timeout);
  }, [mapLoaded]);

  return (
    <div className="w">
      <section id="donde">
        <h2>Dónde estamos</h2>
        <p className="sub">
          Estamos en Manuel Lainez 369, Villa Mercedes, San Luis.
        </p>
        <div className="loc">
          <div className="info">
            <div>
              <b>Dirección</b>Manuel Lainez 369, D5730 Villa Mercedes, San Luis.
            </div>
            <div id="horarios">
              <b>Horarios</b>
              <div className="hrs">
                <span>Lunes</span>
                <span>7:30 a 11:00 y 14:00 a 20:00</span>
                <span>Martes</span>
                <span>7:30 a 11:00 y 14:00 a 20:00</span>
                <span>Miércoles</span>
                <span>14:00 a 20:00</span>
                <span>Jueves</span>
                <span>7:30 a 11:00 y 14:00 a 20:00</span>
                <span>Viernes</span>
                <span>12:00 a 18:00</span>
                <span>Sábado</span>
                <span className="closed">Cerrado</span>
                <span>Domingo</span>
                <span className="closed">Cerrado</span>
              </div>
            </div>
            <div>
              <b>Teléfono y WhatsApp</b>
              <a href="tel:+5492657326131">+54 9 2657 32-6131</a>
            </div>
          </div>
          <div className={`map${showFallback ? " fallback" : ""}`} id="mapa">
            <iframe
              src="https://www.google.com/maps?q=Manuel+Lainez+369,+Villa+Mercedes,+San+Luis&amp;output=embed"
              loading="lazy"
              title="Mapa de MF Kinesiología Activa, Manuel Lainez 369, Villa Mercedes"
              onLoad={() => setMapLoaded(true)}
              onError={() => setShowFallback(true)}
            />
            <svg
              className="map-fallback"
              viewBox="0 0 520 380"
              preserveAspectRatio="xMidYMid slice"
              role="img"
              aria-label="Mapa esquemático de Manuel Lainez y Dr. Mestre"
            >
              <rect width="520" height="380" fill="var(--soft)" />
              <g stroke="var(--bg)" strokeWidth="16">
                <path d="M0 120H520M0 270H520M130 0V380M360 0V380" />
              </g>
              <g stroke="var(--bg)" strokeWidth="7">
                <path d="M0 200H520M250 0V380M0 50H520M440 0V380" />
              </g>
              <text x="20" y="108" fill="var(--ink)" fontSize="15">
                Dr. Mestre
              </text>
              <text
                x="263"
                y="32"
                fill="var(--ink)"
                fontSize="15"
                transform="rotate(90 263 32)"
              >
                Manuel Lainez
              </text>
              <rect
                x="150"
                y="136"
                width="90"
                height="56"
                rx="8"
                fill="var(--mid)"
              />
              <rect
                x="270"
                y="286"
                width="70"
                height="64"
                rx="8"
                fill="var(--mid)"
              />
              <g transform="translate(250 196)">
                <path
                  d="M0 0c-14-18-24-28-24-44a24 24 0 0 1 48 0c0 16-10 26-24 44z"
                  fill="var(--blue)"
                />
                <circle cy="-44" r="9" fill="var(--on)" />
              </g>
            </svg>
            <div className="map-links">
              <a
                className="btn"
                href="https://www.google.com/maps/search/?api=1&amp;query=Manuel+Lainez+369%2C+Villa+Mercedes%2C+San+Luis"
                target="_blank"
                rel="noopener"
              >
                Abrir en Google Maps
              </a>
              <a
                className="btn out"
                href="https://www.google.com/maps/dir/?api=1&amp;destination=Manuel+Lainez+369%2C+Villa+Mercedes%2C+San+Luis"
                target="_blank"
                rel="noopener"
              >
                Cómo llegar
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
