const mongoose = require('mongoose');

const CreditSchema = new mongoose.Schema({
    creditId: {
        type: String,
        unique: true,
        // NOT required — generated in pre-save hook before validation
    },
    sale: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Sale',
        required: true
    },
    buyer: {
        name:       { type: String, required: [true, 'Please provide buyer name'], trim: true },
        nationalId: {
            type: String,
            required: [true, 'Please provide National ID'],
            match: [/^[A-Z]{2}[0-9]{14}$/, 'National ID must be CM followed by 14 digits'],
            uppercase: true
        },
        contact:  { type: String, required: [true, 'Please provide contact'], match: [/^(\+256|0)[0-9]{9}$/, 'Please provide a valid Uganda phone number'] },
        location: { type: String, required: [true, 'Please provide buyer location'], trim: true }
    },
    produce: {
        name:     { type: String, required: true },
        type:     { type: String, required: true },
        quantity: { type: Number, required: true }
    },
    amountDue:  { type: Number, required: [true, 'Please provide amount due'], min: [10000, 'Amount must be at least UGX 10,000'] },
    amountPaid: { type: Number, default: 0, min: [0, 'Amount paid cannot be negative'] },
    balance: {
        type: Number,
        // NOT required — calculated in pre-save hook
        default: 0
    },
    dispatchDate: { type: Date, required: [true, 'Please provide dispatch date'] },
    dueDate: {
        type: Date,
        required: [true, 'Please provide due date'],
        validate: {
            validator: function(value) { return value > this.dispatchDate; },
            message: 'Due date must be after dispatch date'
        }
    },
    status: {
        type: String,
        enum: ['pending', 'partial', 'completed', 'overdue'],
        default: 'pending'
    },
    salesAgent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    branch:     { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    notes:      { type: String, trim: true },
    paymentHistory: [{
        amount:        { type: Number, required: true },
        paymentMethod: { type: String, enum: ['Cash', 'Mobile Money', 'Bank Transfer'], required: true },
        paymentDate:   { type: Date, default: Date.now },
        recordedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        reference:     { type: String, trim: true }
    }]
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

CreditSchema.virtual('isOverdue').get(function() {
    return this.status !== 'completed' && new Date() > this.dueDate;
});

CreditSchema.virtual('daysOverdue').get(function() {
    if (this.isOverdue) {
        return Math.floor((Date.now() - this.dueDate.getTime()) / (1000 * 60 * 60 * 24));
    }
    return 0;
});

// SINGLE combined pre-save — generates creditId AND calculates balance in one hook
CreditSchema.pre('save', async function(next) {
    // 1. Generate creditId for new documents FIRST (before validation)
    if (this.isNew && !this.creditId) {
        const year  = new Date().getFullYear();
        const month = (new Date().getMonth() + 1).toString().padStart(2, '0');
        const rand  = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        this.creditId = `CREDIT-${year}${month}-${rand}`;
    }

    // 2. Calculate balance
    this.balance = this.amountDue - this.amountPaid;

    // 3. Update status based on payment
    if (this.amountPaid === 0) {
        this.status = 'pending';
    } else if (this.amountPaid >= this.amountDue) {
        this.status = 'completed';
    } else {
        this.status = 'partial';
    }

    // 4. Check if overdue (don't override completed)
    if (this.status !== 'completed' && new Date() > this.dueDate) {
        this.status = 'overdue';
    }

    next();
});

CreditSchema.methods.addPayment = function(paymentData) {
    this.paymentHistory.push(paymentData);
    this.amountPaid += paymentData.amount;
    return this.save();
};

CreditSchema.index({ creditId: 1 });
CreditSchema.index({ status: 1, dueDate: 1 });
CreditSchema.index({ branch: 1, status: 1 });
CreditSchema.index({ 'buyer.nationalId': 1 });

module.exports = mongoose.model('Credit', CreditSchema);