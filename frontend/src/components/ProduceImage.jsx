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
      className={`produce-image ${image.status === "replace" ? "produce-image-placeholder" : ""} ${className}`}
      src={image.src}
      alt={
        image.status === "replace"
          ? `Photo placeholder for ${image.label}; replace ${image.src.split("/").at(-1)} with a genuine produce photograph.`
          : image.label
      }
      loading="lazy"
      title={
        image.status === "replace" ? `Replace ${image.src.split("/").at(-1)}` : undefined
      }
      data-image-source={image.source}
      data-image-status={image.status}
      onError={() => setFailed(true)}
    />
  );
}
