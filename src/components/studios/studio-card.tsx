"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Studio } from "@/lib/api/studios";
import { priceLabel } from "@/lib/booking/price";

export function StudioImage({
  studio,
  large = false,
}: {
  studio: Studio;
  large?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const image = studio.images[0];
  return (
    <div className={`studio-image ${large ? "studio-image-large" : ""}`}>
      {image && image !== failed ? (
        <Image
          src={image}
          onError={() => setFailed(image)}
          alt={`${studio.name} interior`}
          fill
          unoptimized
          sizes={
            large
              ? "(max-width: 900px) 100vw, 60vw"
              : "(max-width: 640px) 100vw, 33vw"
          }
          className="object-cover"
        />
      ) : (
        <div className="studio-placeholder">
          <span className="floor-lines" aria-hidden="true" />
          <span className="relative text-xs tracking-[.2em] uppercase">
            {studio.type[0] || "Studio"} space
          </span>
          <span className="relative text-sm text-stone-400">
            Photos coming soon
          </span>
        </div>
      )}
      <span className="studio-category">
        {studio.type.join(" / ") || "Creative space"}
      </span>
    </div>
  );
}

export function StudioCard({ studio }: { studio: Studio }) {
  return (
    <Link
      href={`/studios/${encodeURIComponent(studio.name)}`}
      className="studio-card group"
    >
      <StudioImage studio={studio} />
      <h3>{studio.name}</h3>
      <p>{priceLabel(studio.price)}</p>
      <p className="line-clamp-2">{studio.location}</p>
    </Link>
  );
}
