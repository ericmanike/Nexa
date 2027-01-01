import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IOrder extends Document {
    user?: mongoose.Types.ObjectId; // Optional — guests have no user ID
    agent?: mongoose.Types.ObjectId;
    transaction_id: string;
    bundleName: string;
    network: string;
    price: number;
    originalPrice?: number;
    phoneNumber: string;
    payment_id: string;

    status: 'pending' | 'delivered' | 'failed' | 'reversed' | 'processing' | 'placed' | 'refunded' | 'pending -awaiting validation';
    transactionId?: string; // External or generated ID
    fullName?: string;      // AFA Specific
    ghanaCard?: string;     // AFA Specific
    location?: string;      // AFA Specific
    createdAt: Date;
    updatedAt: Date;
}
const OrderSchema = new Schema<IOrder>( 
    {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: false },
        transaction_id: { type: String, required: true, unique: true },
        bundleName: { type: String, required: true },
        network: { type: String, required: true },
        price: { type: Number, required: true },
        phoneNumber: { type: String, required: true },
        agent: { type: Schema.Types.ObjectId, ref: 'User', required: false },
        originalPrice: { type: Number, required: false },
        payment_id: { type: String, required: true, unique: true },
        status: {
            type: String,
            enum: ['pending', 'delivered', 'pending -awaiting validation','failed', 'placed', 'reversed', 'processing', 'refunded'],
            default: 'processing'
        },
        transactionId: { type: String },
        fullName: { type: String, required: false },
        ghanaCard: { type: String, required: false },
        location: { type: String, required: false },
    },
    { timestamps: true }
);

// Fast order tracking by phone number (used by the assistant).
OrderSchema.index({ phoneNumber: 1, createdAt: -1 });

const Order: Model<IOrder> = mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);

export default Order;
