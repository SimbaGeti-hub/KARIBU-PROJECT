const mongoose = require('mongoose');

const SaleSchema = new mongoose.Schema({
    saleId: {
        type: String,
        unique: true,
        sparse: true
    },
    produce: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Produce',
        required: [true, 'Please specify produce']
    },
    produceName: {
        type: String,
        required: true
    },
    produceType: {
        type: String,
        required: true
    },
    quantity: {
        type: Number,
        required: [true, 'Please provide quantity'],
        min: [1, 'Quantity must be at least 1 kg']
    },
    pricePerKg: {
        type: Number,
        required: [true, 'Please provide price per kg'],
        min: [1, 'Price must be greater than 0']
    },
    totalAmount: {
        type: Number,
        required: true,
        default: 0
    },
    buyer: {
        name: {
            type: String,
            required: [true, 'Please provide buyer name'],
            trim: true
        },
        contact: {
            type: String,
            match: [
                /^(\+256|0)[0-9]{9}$/,
                'Please provide a valid Uganda phone number'
            ]
        }
    },
    saleType: {
        type: String,
        enum: ['cash', 'credit'],
        required: [true, 'Please specify sale type']
    },
    paymentMethod: {
        type: String,
        enum: ['Cash', 'Mobile Money', 'Bank Transfer'],
        required: function() {
            return this.saleType === 'cash';
        }
    },
    saleDate: {
        type: Date,
        required: [true, 'Please provide sale date']
    },
    saleTime: {
        type: String,
        required: [true, 'Please provide sale time']
    },
    salesAgent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    branch: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Branch',
        required: true
    },
    status: {
        type: String,
        enum: ['completed', 'cancelled', 'pending'],
        default: 'completed'
    },
    notes: {
        type: String,
        trim: true
    },
    profit: {
        type: Number,
        default: 0
    },
    commission: {
        type: Number,
        default: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Pre-save: only calculate totalAmount and generate saleId
// DO NOT deduct inventory here — that is handled explicitly in the controller
SaleSchema.pre('save', async function(next) {
    // Calculate totalAmount
    if (this.quantity && this.pricePerKg) {
        this.totalAmount = this.quantity * this.pricePerKg;
    }

    // Generate sale ID for new records only
    if (!this.saleId && this.isNew) {
        const now = new Date();
        const year = now.getFullYear();
        const month = (now.getMonth() + 1).toString().padStart(2, '0');
        const day = now.getDate().toString().padStart(2, '0');
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        this.saleId = `SALE-${year}${month}${day}-${random}`;
    }

    next();
});

// Index for better query performance
SaleSchema.index({ saleId: 1 });
SaleSchema.index({ saleDate: -1 });
SaleSchema.index({ branch: 1, saleType: 1, status: 1 });
SaleSchema.index({ salesAgent: 1 });

module.exports = mongoose.model('Sale', SaleSchema);