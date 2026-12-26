import Image from "next/image";
import type { MealView } from "@/server/views";

const file = (meal: MealView) => `/jedla/${meal.id}.webp`;

/** Malý náhľad v zozname. Názov jedla je hneď vedľa, čítačka obrazovky ho preto nepotrebuje. */
export function MealThumb({ meal }: { meal: MealView }) {
  if (!meal.photo) return null;
  return <Image src={file(meal)} alt="" width={56} height={56} className="size-14 flex-none rounded-xl bg-linka object-cover" />;
}

/** Veľká fotka v detaile aj s autorom, ako to žiada licencia. */
export function MealPhoto({ meal }: { meal: MealView }) {
  if (!meal.photo) return null;
  const { author, license, licenseUrl, url } = meal.photo;
  return (
    <figure>
      <Image src={file(meal)} alt="" width={960} height={600} sizes="(max-width: 640px) 100vw, 560px" className="aspect-[8/5] w-full rounded-2xl bg-linka object-cover" />
      <figcaption className="mt-1 text-sm text-tlmeny">
        Ilustračná fotka, orezaná. <a href={url} target="_blank" rel="noopener noreferrer" className="underline">{author}</a>,{" "}
        <a href={licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{license}</a>
      </figcaption>
    </figure>
  );
}
