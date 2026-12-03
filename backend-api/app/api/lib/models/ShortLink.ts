import mongoose, { Schema } from "mongoose";

export interface IShortLink {
  key: string;
  tiktokVideoId: string;
}

const ShortLinkSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    tiktokVideoId: { type: String, required: true },
  },
  { collection: "shortlinks" }
);

if (mongoose.models.ShortLink) {
  mongoose.deleteModel("ShortLink");
}

const ShortLink = mongoose.model<IShortLink>("ShortLink", ShortLinkSchema);

export default ShortLink;
