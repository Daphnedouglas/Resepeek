import mongoose, { Schema, Document } from "mongoose";

export interface IRecipe extends Document {
  tiktokVideoId: string;
  title: string;
  videoUrl: string;
  sourceUrl?: string;
  category: string;
  isVegetarianPossible: boolean;
  ingredients: {
    name: string;
    isVegetarian: boolean;
    substitute: string | null;
  }[];
  steps: {
    description: string;
    startTime: number;
    endTime: number;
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
  ingredients: [
    {
      name: { type: String, required: true },
      isVegetarian: { type: Boolean, default: false },
      substitute: { type: String, default: null },
    },
  ],
  steps: [
    {
      description: { type: String, required: true },
      startTime: { type: Number, required: true },
      endTime: { type: Number, required: true },
    },
  ],
  createdAt: { type: Date, default: Date.now },
});

if (mongoose.models.Recipe) {
  mongoose.deleteModel("Recipe");
}

const Recipe = mongoose.model<IRecipe>("Recipe", RecipeSchema);

export default Recipe;
