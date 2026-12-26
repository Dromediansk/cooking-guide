import photosJson from "@content/photos.json";
import type { Photo } from "./types";

// Tvar a licencie stráži `validatePhotos` v testoch a v `npm run content:check`.
export const photos = photosJson as Photo[];
export const photoByMeal: ReadonlyMap<string, Photo> = new Map(photos.map((p) => [p.mealId, p]));
