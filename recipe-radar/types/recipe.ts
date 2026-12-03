export type Ingredient = {
  name: string;
  isVegetarian: boolean;
  substitute?: string | null;
  amount?: number | string | null;
  unit?: string | null;
};

export type RecipeStep = {
  description: string;
  startTime: number;
  endTime: number;
  spokenDuration?: string | null;
  ingredientsUsed?: string[];
};

export type RecipeData = {
  title: string;
  tiktokVideoId?: string;
  category?: string;
  isQuick?: boolean;
  sourceUrl?: string;
  ingredients?: Ingredient[];
  steps?: RecipeStep[];
  isVegetarianPossible?: boolean;
  creatorName?: string;
};

export type SavedRecipe = {
  id: string;
  sourceUrl: string;
  videoUrl: string;
  recipeData: RecipeData;
};
