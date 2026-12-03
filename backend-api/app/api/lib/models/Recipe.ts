import mongoose, { Schema, Document } from "mongoose";

export interface IRecipe extends Document {
  tiktokVideoId: string;
  title: string;
  videoUrl: string;
  sourceUrl?: string;
  category: string;
  isVegetarianPossible: boolean;
  isQuick?: boolean;
  creatorName?: string;
  ingredients: {
    name: string;
    amount?: number | string | null;
    unit?: string | null;
    isVegetarian: boolean;
    substitute: string | null;
  }[];
  steps: {
    description: string;
    startTime: number;
    endTime: number;
    spokenDuration?: string | null;
    ingredientsUsed?: string[];
  }[];
  createdAt: Date;
}

const RecipeSchema: Schema = new Schema({
  tiktokVideoId: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  videoUrl: { type: String, required: true },
  sourceUrl: { type: String, default: "" },
  category: { type: String, default: "other" },
  isVegetarianPossible: { type: Boolean, default: false },
  isQuick: { type: Boolean, default: false },
  creatorName: { type: String, default: "" },
  ingredients: [
    {
      name: { type: String, required: true },
      amount: { type: Schema.Types.Mixed, default: null },
      unit: { type: String, default: "" },
      isVegetarian: { type: Boolean, default: false },
      substitute: { type: String, default: null },
    },
  ],
  steps: [
    {
      description: { type: String, required: true },
      startTime: { type: Number, required: true },
      endTime: { type: Number, required: true },
      spokenDuration: { type: String, default: null },
      ingredientsUsed: { type: [String], default: [] },
    },
  ],
  createdAt: { type: Date, default: Date.now },
});

if (mongoose.models.Recipe) {
  mongoose.deleteModel("Recipe");
}

const Recipe = mongoose.model<IRecipe>("Recipe", RecipeSchema);

export default Recipe;
