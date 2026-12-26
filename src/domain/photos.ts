import photosJson from "@content/photos.json";
import type { Photo } from "./types";

// The format and licences are guarded by `validatePhotos` in tests and in `npm run content:check`.
export const photos = photosJson as Photo[];
export const photoByMeal: ReadonlyMap<string, Photo> = new Map(photos.map((p) => [p.mealId, p]));
