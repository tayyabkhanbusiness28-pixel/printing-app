import mongoose, { Schema } from 'mongoose';

const DocumentSchema = new Schema(
  {
    docId: { type: String, required: true, unique: true, index: true },
    fileName: { type: String, required: true },
    ext: { type: String, enum: ['PDF', 'DOC', 'DOCX', 'JPG', 'JPEG', 'PNG'], required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    pages: { type: Number, required: true, min: 1 },
    storagePath: { type: String, required: true },
  },
  { timestamps: true },
);

export const DocumentModel =
  mongoose.models.Document || mongoose.model('Document', DocumentSchema);
