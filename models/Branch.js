const mongoose = require('mongoose');

const BranchSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please provide branch name'],
        unique: true,
        trim: true
    },
    code: {
        type: String,
        required: [true, 'Please provide branch code'],
        unique: true,
        uppercase: true,
        trim: true
    },
    location: {
        address: {
            type: String,
            required: [true, 'Please provide branch address']
        },
        city: {
            type: String,
            required: [true, 'Please provide city']
        },
        region: {
            type: String,
            required: [true, 'Please provide region']
        },
        coordinates: {
            latitude: Number,
            longitude: Number
        }
    },
    contact: {
        phone: {
            type: String,
            required: [true, 'Please provide branch phone'],
            match: [
                /^(\+256|0)[0-9]{9}$/,
                'Please provide a valid Uganda phone number'
            ]
        },
        email: {
            type: String,
            match: [
                /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
                'Please provide a valid email'
            ]
        }
    },
    manager: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    status: {
        type: String,
        enum: ['active', 'inactive', 'closed'],
        default: 'active'
    },
    establishedDate: {
        type: Date,
        default: Date.now
    },
    operatingHours: {
        opening: {
            type: String,
            default: '08:00'
        },
        closing: {
            type: String,
            default: '18:00'
        }
    },
    description: {
        type: String,
        trim: true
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

// Virtual for staff count
BranchSchema.virtual('staffCount', {
    ref: 'User',
    localField: '_id',
    foreignField: 'branch',
    count: true
});

// Index for better query performance
BranchSchema.index({ code: 1, status: 1 });

module.exports = mongoose.model('Branch', BranchSchema);