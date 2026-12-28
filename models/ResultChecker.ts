import mongoose, { Schema, Document, Model } from 'mongoose';

export const RESULT_CHECKER_TYPES = ['WASSCE', 'BECE'] as const;
export type ResultCheckerType = (typeof RESULT_CHECKER_TYPES)[number];

/**
 * A results checker product that the admin adds and prices,
 * e.g. "WASSCE Results Checker" at GHS 20.
 * Purchases are recorded as CheckerOrder documents.
 */
export interface IResultChecker extends Document {
    type: ResultCheckerType;   // Checker type, e.g. "WASSCE"
    name: string;              // Display name, e.g. "WASSCE Results Checker"
    price: number;             // Selling price in GHS
    isActive: boolean;         // Hidden from buyers when false
    createdAt: Date;
    updatedAt: Date;
}

const ResultCheckerSchema = new Schema<IResultChecker>(
    {
        type: { type: String, enum: RESULT_CHECKER_TYPES, required: true, unique: true },
        name: { type: String, required: true, trim: true },
        price: { type: Number, required: true, min: 0 },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

const ResultChecker: Model<IResultChecker> =
    mongoose.models.ResultChecker ||
    mongoose.model<IResultChecker>('ResultChecker', ResultCheckerSchema);

export default ResultChecker;
