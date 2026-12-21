import React from "react";
import { Brand } from "./primitives.jsx";
import { imageAssets } from "../assets/images.js";

export function AuthStory({ go }) {
  return (
    <aside className="auth-brand-panel">
      <Brand light onClick={() => go("welcome")} />
      <div className="auth-visual" aria-hidden="true">
        <img
          className="auth-desktop-art"
          src={imageAssets.desktopMarketplaceHero.src}
          alt="HarvestLink marketplace displayed on a phone, with produce stickers"
        />
      </div>
      <div className="auth-pitch">
        <h1>
          Fresh produce,
          <br />
          ordered together.
        </h1>
        <p>
          Reserve produce together with other buyers and food businesses in your area. Batches ship
          once they’re 80% full.
        </p>
      </div>
    </aside>
  );
}
