const mongoose = require('mongoose');

const InventorySchema = new mongoose.Schema({
    produce: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Produce',
        required: [true, 'Please specify produce']
    },
    produceName: {
        type: String,
        required: true,
        trim: true
    },
    produceType: {
        type: String,
        required: true,
        enum: ['Beans', 'Grain Maize', 'Cow peas', 'G-nuts', 'Soybeans']
    },
    branch: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Branch',
        required: [true, 'Please specify branch']
    },
    initialQuantity: {
        type: Number,
        required: [true, 'Please provide initial quantity'],
        min: [0, 'Quantity cannot be negative']
    },
    availableQuantity: {
        type: Number,
        required: true,
        min: [0, 'Available quantity cannot be negative']
    },
    soldQuantity: {
        type: Number,
        default: 0,
        min: [0, 'Sold quantity cannot be negative']
    },
    reorderLevel: {
        type: Number,
        required: [true, 'Please provide reorder level'],
        default: 1000,
        min: [0, 'Reorder level cannot be negative']
    },
    costPrice: {
        type: Number,
        required: [true, 'Please provide cost price per kg'],
        min: [0, 'Cost price cannot be negative']
    },
    sellingPrice: {
        type: Number,
        required: [true, 'Please provide selling price per kg'],
        min: [0, 'Selling price cannot be negative']
    },
    totalValue: {
        type: Number,
        default: 0
    },
    status: {
        type: String,
        enum: ['in-stock', 'low-stock', 'out-of-stock', 'critical'],
        default: 'in-stock'
    },
    lastRestocked: {
        type: Date,
        default: Date.now
    },
    lastSold: {
        type: Date
    },
    notes: {
        type: String,
        trim: true
    },
    stockMovements: [{
        type: {
            type: String,
            enum: ['restock', 'sale', 'adjustment', 'damage', 'return'],
            required: true
        },
        quantity: {
            type: Number,
            required: true
        },
        reason: {
            type: String,
            trim: true
        },
        performedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        date: {
            type: Date,
            default: Date.now
        },
        reference: {
            type: String,
            trim: true
        }
    }],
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

// Virtual for stock percentage
InventorySchema.virtual('stockPercentage').get(function() {
    if (this.initialQuantity === 0) return 0;
    return ((this.availableQuantity / this.initialQuantity) * 100).toFixed(2);
});

// Virtual for reorder percentage
InventorySchema.virtual('reorderPercentage').get(function() {
    if (this.reorderLevel === 0) return 0;
    return ((this.availableQuantity / this.reorderLevel) * 100).toFixed(2);
});

// Virtual for turnover rate
InventorySchema.virtual('turnoverRate').get(function() {
    if (this.initialQuantity === 0) return 0;
    return ((this.soldQuantity / this.initialQuantity) * 100).toFixed(2);
});

// Pre-save middleware to calculate values and update status
InventorySchema.pre('save', function(next) {
    // Calculate total value
    this.totalValue = this.availableQuantity * this.sellingPrice;
    
    // Update status based on available quantity
    if (this.availableQuantity === 0) {
        this.status = 'out-of-stock';
    } else if (this.availableQuantity < (this.reorderLevel * 0.5)) {
        this.status = 'critical';
    } else if (this.availableQuantity <= this.reorderLevel) {
        this.status = 'low-stock';
    } else {
        this.status = 'in-stock';
    }
    
    // Calculate sold quantity
    this.soldQuantity = this.initialQuantity - this.availableQuantity;
    
    next();
});

// Method to update stock
InventorySchema.methods.updateStock = function(quantity, type, userId, reason = '', reference = '') {
    const movement = {
        type: type,
        quantity: Math.abs(quantity),
        reason: reason,
        performedBy: userId,
        reference: reference
    };
    
    this.stockMovements.push(movement);
    
    // Update available quantity based on movement type
    if (type === 'restock' || type === 'return') {
        this.availableQuantity += Math.abs(quantity);
        this.lastRestocked = Date.now();
    } else if (type === 'sale' || type === 'damage' || type === 'adjustment') {
        this.availableQuantity -= Math.abs(quantity);
        if (type === 'sale') {
            this.lastSold = Date.now();
        }
    }
    
    return this.save();
};

// Method to check if stock is low
InventorySchema.methods.isLowStock = function() {
    return this.availableQuantity <= this.reorderLevel;
};

// Method to check if stock is critical
InventorySchema.methods.isCritical = function() {
    return this.availableQuantity < (this.reorderLevel * 0.5);
};

// Method to check if out of stock
InventorySchema.methods.isOutOfStock = function() {
    return this.availableQuantity === 0;
};

// Static method to get low stock items
InventorySchema.statics.getLowStockItems = function(branchId = null) {
    const query = { 
        $or: [
            { status: 'low-stock' },
            { status: 'critical' },
            { status: 'out-of-stock' }
        ]
    };
    
    if (branchId) {
        query.branch = branchId;
    }
    
    return this.find(query).populate('produce branch');
};

// Static method to get inventory value by branch
InventorySchema.statics.getInventoryValue = async function(branchId) {
    const result = await this.aggregate([
        { $match: { branch: mongoose.Types.ObjectId(branchId) } },
        {
            $group: {
                _id: null,
                totalValue: { $sum: '$totalValue' },
                totalQuantity: { $sum: '$availableQuantity' }
            }
        }
    ]);
    
    return result[0] || { totalValue: 0, totalQuantity: 0 };
};

// Compound index for unique produce per branch
InventorySchema.index({ produce: 1, branch: 1 }, { unique: true });
InventorySchema.index({ status: 1, branch: 1 });
InventorySchema.index({ produceType: 1, branch: 1 });
InventorySchema.index({ availableQuantity: 1 });

module.exports = mongoose.model('Inventory', InventorySchema);