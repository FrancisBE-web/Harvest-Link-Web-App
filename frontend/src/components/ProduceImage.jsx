import React, { useState } from "react";
import { produceImages } from "../assets/produce.js";

export function ProduceImage({ kind = "roma-tomatoes", className = "" }) {
  const image = produceImages[kind] || produceImages["roma-tomatoes"];
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        className={`produce-image produce-image-fallback ${className}`}
        role="img"
        aria-label={`${image.label} image unavailable`}
      >
        <small>Image unavailable</small>
      </span>
    );
  }

  return (
    <img
      className={`produce-image ${className}`}
      src={image.src}
      alt={image.label}
      loading="lazy"
      data-image-source={image.source}
      data-image-status={image.status}
      onError={() => setFailed(true)}
    />
  );
}
