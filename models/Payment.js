const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
    paymentId: {
        type: String,
        unique: true,
        sparse: true
        // NOT required — generated in pre-save hook before validation
    },
    credit: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Credit',
        required: [true, 'Please specify credit sale']
    },
    amount: {
        type: Number,
        required: [true, 'Please provide payment amount'],
        min: [1, 'Payment amount must be greater than 0']
    },
    paymentMethod: {
        type: String,
        enum: { values: ['Cash', 'Mobile Money', 'Bank Transfer', 'Cheque'], message: 'Invalid payment method' },
        required: [true, 'Please specify payment method']
    },
    paymentDate:  { type: Date, required: true, default: Date.now },
    paymentTime:  { type: String, default: () => new Date().toTimeString().substring(0, 5) },
    reference:    { type: String, trim: true },
    transactionId:{ type: String, trim: true },
    receiptNumber:{ type: String, trim: true, sparse: true },
    payer: {
        name:    { type: String, required: [true, 'Please provide payer name'], trim: true },
        contact: { type: String, match: [/^(\+256|0)[0-9]{9}$/, 'Invalid Uganda phone number'] }
    },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    branch:     { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    status:     { type: String, enum: ['confirmed', 'pending', 'failed', 'reversed'], default: 'confirmed' },
    notes:      { type: String, trim: true },
    previousBalance: { type: Number, required: true },
    newBalance:      { type: Number, required: true },
    attachments: [{
        fileName: { type: String, trim: true },
        fileUrl:  { type: String, trim: true },
        fileType: { type: String, trim: true },
        uploadedAt: { type: Date, default: Date.now }
    }],
    verifiedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt:    { type: Date },
    reversalReason:{ type: String, trim: true },
    reversedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reversedAt:    { type: Date }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

PaymentSchema.virtual('paymentPercentage').get(function() {
    if (this.previousBalance === 0) return 100;
    return ((this.amount / this.previousBalance) * 100).toFixed(2);
});
PaymentSchema.virtual('isFullPayment').get(function() { return this.newBalance === 0; });

// SINGLE combined pre-save — generates IDs before validation fires
PaymentSchema.pre('save', async function(next) {
    if (this.isNew) {
        const now   = new Date();
        const y     = now.getFullYear();
        const m     = (now.getMonth() + 1).toString().padStart(2, '0');
        const d     = now.getDate().toString().padStart(2, '0');
        const rand4 = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        const rand5 = Math.floor(Math.random() * 100000).toString().padStart(5, '0');

        if (!this.paymentId)     this.paymentId     = `PAY-${y}${m}${d}-${rand4}`;
        if (!this.receiptNumber) this.receiptNumber = `RCP-${y}-${rand5}`;
    }
    next();
});

// REMOVED post('save') hook that was double-counting amountPaid on Credit.
// Credit.amountPaid is managed explicitly in creditController (addPayment / clearCredit).

PaymentSchema.methods.verifyPayment = function(userId) {
    this.status = 'confirmed'; this.verifiedBy = userId; this.verifiedAt = Date.now();
    return this.save();
};
PaymentSchema.methods.reversePayment = function(userId, reason) {
    this.status = 'reversed'; this.reversedBy = userId; this.reversedAt = Date.now(); this.reversalReason = reason;
    return this.save();
};

PaymentSchema.statics.getTotalPayments = async function(startDate, endDate, branchId = null) {
    const match = { status: 'confirmed', paymentDate: { $gte: new Date(startDate), $lte: new Date(endDate) } };
    if (branchId) match.branch = new mongoose.Types.ObjectId(branchId);
    const result = await this.aggregate([{ $match: match }, { $group: { _id: null, totalAmount: { $sum: '$amount' }, totalPayments: { $sum: 1 } } }]);
    return result[0] || { totalAmount: 0, totalPayments: 0 };
};

PaymentSchema.index({ paymentId: 1 });
PaymentSchema.index({ credit: 1, paymentDate: -1 });
PaymentSchema.index({ branch: 1, status: 1, paymentDate: -1 });
PaymentSchema.index({ recordedBy: 1 });

module.exports = mongoose.model('Payment', PaymentSchema);