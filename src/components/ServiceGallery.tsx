import Image from "next/image";
import type { ServicePhoto } from "@/data/services";

type ServiceGalleryProps = {
  photos: ServicePhoto[];
};

export default function ServiceGallery({ photos }: ServiceGalleryProps) {
  const slots = Array.from({ length: Math.max(3, photos.length) }, (_, index) =>
    photos[index] ? { photo: photos[index] } : { photo: null },
  );

  return (
    <div className="service-gallery">
      {slots.map(({ photo }, index) => (
        <figure className="service-gallery__item" key={photo?.src ?? index}>
          {photo ? (
            <div className="service-gallery__photo">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(max-width: 860px) 90vw, 33vw"
              />
            </div>
          ) : (
            <div
              className="service-gallery__placeholder"
              role="img"
              aria-label="Espacio para una foto propia del centro"
            >
              <svg viewBox="0 0 32 32" aria-hidden="true">
                <path d="M4 9h6l2-3h8l2 3h6v17H4z" />
                <circle cx="16" cy="17" r="5" />
              </svg>
              <span>Foto propia del centro</span>
              <small>Falta completar</small>
            </div>
          )}
        </figure>
      ))}
    </div>
  );
}
