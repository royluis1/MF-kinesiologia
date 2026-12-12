import type { Metadata } from "next";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import WhatsAppButton from "@/components/WhatsAppButton";
import { whatsappHref } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Aviso de privacidad | MF Kinesiología Activa",
  description:
    "Información sobre los datos personales usados para consultas y gestión de turnos en MF Kinesiología Activa.",
};

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader variant="bar" />
      <main className="w privacy-page">
        <section>
          <h1>Aviso de privacidad</h1>
          <p>
            Usamos los datos que compartís para responder consultas y organizar
            los turnos de MF Kinesiología Activa.
          </p>
          <p>
            El equipo puede registrar tu nombre, celular, correo electrónico,
            nivel de Pilates y notas administrativas necesarias para gestionar
            la atención.
          </p>
          <p>
            Si ingresás con Google, usamos ese servicio para verificar tu
            identidad y recibimos el nombre y correo asociados a tu cuenta. En
            el primer ingreso también te pedimos el celular. No guardamos tu
            contraseña de Google.
          </p>
          <p>
            No guardamos datos clínicos ni procesamos pagos online. La secretaria
            confirma los pagos y carga las clases manualmente.
          </p>
          <p>
            Si tenés una consulta sobre este aviso,{" "}
            <a href={whatsappHref()}>escribinos por WhatsApp</a>.
          </p>
        </section>
      </main>
      <SiteFooter />
      <WhatsAppButton />
    </>
  );
}
