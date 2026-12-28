import mongoose, { Schema, Document, Model } from 'mongoose';
import { RESULT_CHECKER_TYPES, type ResultCheckerType } from './ResultChecker';

export type CheckerOrderStatus = 'pending' | 'processing' | 'delivered' | 'failed' | 'refunded';

export interface ICheckerVoucher {
    serial: string;
    pin: string;
}

/**
 * A results checker purchase. Created when payment is confirmed, then sent
 * to the checker supplier API; the voucher(s) the API returns are stored here.
 */
export interface ICheckerOrder extends Document {
    user?: mongoose.Types.ObjectId;     // Optional — guests have no user ID
    agent?: mongoose.Types.ObjectId;    // Set when sold through an agent store
    checker: mongoose.Types.ObjectId;   // The ResultChecker product bought

    // Snapshot of the product at purchase time (survives later price/name edits)
    checkerType: ResultCheckerType;
    checkerName: string;
    price: number;                      // Total paid in GHS
    quantity: number;
    agentProfit?: number;               // Agent store sales: profit to credit (agent price − site price) × qty

    phoneNumber: string;               // Buyer's phone, also used for SMS delivery
    email?: string;

    transaction_id: string;             // Our internal order reference
    payment_id: string;                 // Payment provider reference (e.g. Paystack)

    status: CheckerOrderStatus;

    // Supplier API
    apiReference?: string;              // Order/transaction ID returned by the API
    apiResponse?: unknown;              // Raw API response, for troubleshooting
    failureReason?: string;
    vouchers: ICheckerVoucher[];        // Serial/PIN pairs returned by the API
    deliveredAt?: Date;

    createdAt: Date;
    updatedAt: Date;
}

const CheckerVoucherSchema = new Schema<ICheckerVoucher>(
    {
        serial: { type: String, required: true, trim: true },
        pin: { type: String, required: true, trim: true },
    },
    { _id: false }
);

const CheckerOrderSchema = new Schema<ICheckerOrder>(
    {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: false },
        agent: { type: Schema.Types.ObjectId, ref: 'User', required: false },
        checker: { type: Schema.Types.ObjectId, ref: 'ResultChecker', required: true },

        checkerType: { type: String, enum: RESULT_CHECKER_TYPES, required: true },
        checkerName: { type: String, required: true },
        price: { type: Number, required: true, min: 0 },
        quantity: { type: Number, default: 1, min: 1 },
        agentProfit: { type: Number, min: 0 },

        phoneNumber: { type: String, required: true },
        email: { type: String },

        transaction_id: { type: String, required: true, unique: true },
        payment_id: { type: String, required: true, unique: true },

        status: {
            type: String,
            enum: ['pending', 'processing', 'delivered', 'failed', 'refunded'],
            default: 'pending',
        },

        apiReference: { type: String },
        apiResponse: { type: Schema.Types.Mixed, select: false },
        failureReason: { type: String },
        // Hidden by default so PINs don't leak into lists; use .select("+vouchers")
        vouchers: { type: [CheckerVoucherSchema], default: [], select: false },
        deliveredAt: { type: Date },
    },
    { timestamps: true }
);

CheckerOrderSchema.index({ user: 1, createdAt: -1 });
CheckerOrderSchema.index({ agent: 1, createdAt: -1 });
CheckerOrderSchema.index({ phoneNumber: 1, createdAt: -1 });
CheckerOrderSchema.index({ status: 1, createdAt: -1 });
CheckerOrderSchema.index({ apiReference: 1 }, { sparse: true });

const CheckerOrder: Model<ICheckerOrder> =
    mongoose.models.CheckerOrder ||
    mongoose.model<ICheckerOrder>('CheckerOrder', CheckerOrderSchema);

export default CheckerOrder;
