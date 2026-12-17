# HarvestLink image assets

Produce artwork is mapped centrally in `src/assets/produce.js`. Product records and
screens use a map key, so replacing an image with the same filename updates every
screen that uses that subject.

## Image inventory

| Screen/component                                                                       | Image subject                              | Image source                                                                       | Filename                                          | Status                                     |
| -------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------ |
| Desktop sign-in and account screens                                                    | Marketplace phone with produce stickers    | User-supplied `Container.png`                                                      | `public/assets/auth/desktop-marketplace-hero.png` | Installed; user-provided artwork           |
| Mobile Marketplace, batch details, reserve, supplier, and coordinator image placements | Roma tomatoes in a basket                  | Original Figma image fill exported from `3 · Marketplace` at 2×                    | `public/assets/produce/roma-tomatoes.png`         | Verified Figma asset                       |
| Mobile Marketplace, batch details, reserve, supplier, and coordinator image placements | Tatashe peppers                            | Explicit placeholder; original Figma photo could not be downloaded in this session | `public/assets/produce/tatashe-peppers.jpg`       | Replace with Figma export or genuine photo |
| Mobile Marketplace, batch details, reserve, supplier, and coordinator image placements | Scotch bonnet peppers                      | Explicit placeholder; original Figma photo could not be downloaded in this session | `public/assets/produce/scotch-bonnet-peppers.jpg` | Replace with Figma export or genuine photo |
| Desktop Marketplace list                                                               | Produce names and batch details, no photos | Text-only in the desktop Figma frame                                               | None                                              | Verified                                   |
| Report-a-problem photo upload                                                          | Buyer-provided delivery evidence           | User-selected file at runtime                                                      | No shipped asset                                  | Upload depends on backend support          |

Mobile Marketplace cards include produce thumbnails in Figma. Desktop Marketplace rows
are text-only. The Roma tomatoes PNG is an original Figma image fill. Tatashe and scotch
bonnet JPEG files are explicit placeholders, not genuine produce photographs; the
mobile cards show them with a dashed, contain-fit placeholder treatment until replaced.

The desktop auth hero is the image supplied by the user and has not been verified as an
original Figma export. It is kept separate from product imagery.

## Replacing an image

1. Open `public/assets/produce/`.
2. Replace the file with the same filename to update all screens using that map key.
   You do not need to change code when keeping the existing subject and filename.
3. Keep produce images square to preserve the Figma thumbnail crop. The exported
   tomato is 96 × 96 px (the 2× export of a 48 × 48 px Figma image fill). For a sharper
   custom replacement, use a square image at least 480 × 480 px.
4. Verified photos use `object-fit: cover`; explicit placeholders use `object-fit: contain`
   so their labels stay visible. Replace each placeholder with a genuine, relevant,
   appropriately licensed square photograph at least 480 × 480 px.

To add a new image, place it under `public/assets/produce/`, add its descriptive path,
accessible label, source, and status to `src/assets/produce.js`, then use that map key
in the relevant product record. Do not add a product listing just to use an image.

## Central map

| Map key                 | File                        | Accessible subject        | Status                                                    |
| ----------------------- | --------------------------- | ------------------------- | --------------------------------------------------------- |
| `roma-tomatoes`         | `roma-tomatoes.png`         | Roma tomatoes in a basket | Verified Figma export; used outside Marketplace list rows |
| `tatashe-peppers`       | `tatashe-peppers.jpg`       | Tatashe peppers           | Replace placeholder                                       |
| `scotch-bonnet-peppers` | `scotch-bonnet-peppers.jpg` | Scotch bonnet peppers     | Replace placeholder                                       |
