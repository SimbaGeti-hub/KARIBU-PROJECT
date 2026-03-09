const mongoose = require('mongoose');

const ProduceSchema = new mongoose.Schema({
    produceName: {
        type: String,
        required: [true, 'Please provide produce name'],
        trim: true
    },
    produceType: {
        type: String,
        required: [true, 'Please provide produce type'],
        enum: {
            values: ['Beans', 'Grain Maize', 'Cow peas', 'G-nuts', 'Soybeans'],
            message: 'Produce type must be Beans, Grain Maize, Cow peas, G-nuts, or Soybeans'
        }
    },
    quantity: {
        type: Number,
        required: [true, 'Please provide quantity in kg'],
        min: [1000, 'Minimum quantity is 1000 kg (1 tonne)']
    },
    cost: {
        type: Number,
        required: [true, 'Please provide total cost'],
        min: [10000, 'Minimum cost is UGX 10,000']
    },
    costPerKg: {
        type: Number,
        required: true
    },
    sellingPrice: {
        type: Number,
        required: [true, 'Please provide selling price per kg'],
        min: [1, 'Selling price must be greater than 0']
    },
    profitMargin: {
        type: Number,
        required: true
    },
    expectedRevenue: {
        type: Number,
        required: true
    },
    procurementDate: {
        type: Date,
        required: [true, 'Please provide procurement date']
    },
    procurementTime: {
        type: String,
        required: [true, 'Please provide procurement time']
    },
    dealer: {
        type: {
            type: String,
            enum: ['Individual Farmer', 'Cooperative', 'Wholesaler', 'Other'],
            required: [true, 'Please specify dealer type']
        },
        name: {
            type: String,
            required: [true, 'Please provide dealer name'],
            trim: true
        },
        contact: {
            type: String,
            required: [true, 'Please provide dealer contact'],
            match: [
                /^(\+256|0)[0-9]{9}$/,
                'Please provide a valid Uganda phone number'
            ]
        },
        location: {
            type: String,
            trim: true
        }
    },
    branch: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Branch',
        required: [true, 'Please specify branch']
    },
    addedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    notes: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ['active', 'sold-out', 'expired'],
        default: 'active'
    },
    batchNumber: {
        type: String,
        unique: true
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

// Pre-validate middleware to calculate fields (MUST RUN BEFORE VALIDATION)
ProduceSchema.pre('validate', function(next) {
    // Calculate cost per kg
    if (this.quantity && this.cost) {
        this.costPerKg = this.cost / this.quantity;
    }
    
    // Calculate profit margin
    if (this.sellingPrice && this.costPerKg) {
        const profit = this.sellingPrice - this.costPerKg;
        this.profitMargin = ((profit / this.costPerKg) * 100).toFixed(2);
    }
    
    // Calculate expected revenue
    if (this.sellingPrice && this.quantity) {
        this.expectedRevenue = this.sellingPrice * this.quantity;
    }
    
    next();
});

// Generate batch number before save
ProduceSchema.pre('save', async function(next) {
    if (!this.batchNumber && this.isNew) {
        const year = new Date().getFullYear();
        const month = (new Date().getMonth() + 1).toString().padStart(2, '0');
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        this.batchNumber = `BATCH-${year}${month}-${random}`;
    }
    next();
});

// Virtual for remaining quantity (will be calculated from inventory)
ProduceSchema.virtual('remainingQuantity', {
    ref: 'Inventory',
    localField: '_id',
    foreignField: 'produce',
    justOne: true
});

// Index for better query performance
ProduceSchema.index({ produceType: 1, branch: 1, status: 1 });
ProduceSchema.index({ procurementDate: -1 });
ProduceSchema.index({ batchNumber: 1 });

module.exports = mongoose.model('Produce', ProduceSchema);