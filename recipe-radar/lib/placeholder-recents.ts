export type RecentExtraction = {
  id: string;
  title: string;
  source: "TIKTOK" | "REELS" | "SHORTS";
  minutes: number;
  ingredients: number;
  preview: string;
};

export const PLACEHOLDER_RECENTS: RecentExtraction[] = [
  {
    id: "1",
    title: "CRISPY CHILI OIL NOODLES",
    source: "TIKTOK",
    minutes: 12,
    ingredients: 6,
    preview: "Chili oil, garlic, noodles, soy, scallion",
  },
  {
    id: "2",
    title: "GARLIC BUTTER STEAK BITES",
    source: "REELS",
    minutes: 18,
    ingredients: 7,
    preview: "Steak, butter, garlic, parsley, pepper",
  },
];
