import mongoose, { Schema, Document, Model } from 'mongoose';

// An agent's storefront price for a results checker (WASSCE, BECE).
export interface IStoreChecker extends Document {
    checker: mongoose.Types.ObjectId;
    agent: mongoose.Types.ObjectId;
    basePrice: number;      // Site price of the checker when the agent last saved
    customPrice: number;    // What the agent's store charges per checker
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const StoreCheckerSchema = new Schema<IStoreChecker>(
    {
        checker: { type: Schema.Types.ObjectId, ref: 'ResultChecker', required: true },
        agent: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        basePrice: { type: Number, required: true, min: 0 },
        customPrice: { type: Number, required: true, min: 0 },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

// One custom price per checker per agent
StoreCheckerSchema.index({ checker: 1, agent: 1 }, { unique: true });

const StoreChecker: Model<IStoreChecker> = mongoose.models.StoreChecker || mongoose.model<IStoreChecker>('StoreChecker', StoreCheckerSchema);

export default StoreChecker;
