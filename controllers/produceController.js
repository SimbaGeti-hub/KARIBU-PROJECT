const asyncHandler = require('../utils/asyncHandler');
const ErrorResponse = require('../utils/errorResponse');
const Produce = require('../models/Produce');
const Inventory = require('../models/Inventory');
const { formatPhone } = require('../utils/validators');

// @desc    Add new produce/stock entry
// @route   POST /api/produce
// @access  Private (Manager, Director)
exports.addProduce = asyncHandler(async (req, res, next) => {
    const {
        produceName,
        produceType,
        quantity,
        cost,
        sellingPrice,
        procurementDate,
        procurementTime,
        dealer,
        branch,
        notes
    } = req.body;

    // Format dealer phone
    if (dealer && dealer.contact) {
        dealer.contact = formatPhone(dealer.contact);
    }

    // Set branch to user's branch if not specified (for managers)
    const produceBranch = req.user.role === 'director' ? branch : req.user.branch;

    // Create produce entry
    const produce = await Produce.create({
        produceName,
        produceType,
        quantity,
        cost,
        sellingPrice,
        procurementDate,
        procurementTime,
        dealer,
        branch: produceBranch,
        addedBy: req.user.id,
        notes
    });

    // Create or update inventory
    const existingInventory = await Inventory.findOne({
        produceType: produceType,
        branch: produceBranch
    });

    if (existingInventory) {
        // Update existing inventory
        existingInventory.availableQuantity += quantity;
        existingInventory.initialQuantity += quantity;
        existingInventory.costPrice = cost / quantity; // Update to latest cost
        existingInventory.sellingPrice = sellingPrice;
        existingInventory.lastRestocked = Date.now();
        existingInventory.stockMovements.push({
            type: 'restock',
            quantity: quantity,
            reason: `Procurement: ${produceName}`,
            performedBy: req.user.id,
            reference: produce.batchNumber
        });
        await existingInventory.save();
    } else {
        // Create new inventory entry
        await Inventory.create({
            produce: produce._id,
            produceName,
            produceType,
            branch: produceBranch,
            initialQuantity: quantity,
            availableQuantity: quantity,
            reorderLevel: 1000,
            costPrice: cost / quantity,
            sellingPrice: sellingPrice,
            stockMovements: [{
                type: 'restock',
                quantity: quantity,
                reason: `Initial stock: ${produceName}`,
                performedBy: req.user.id,
                reference: produce.batchNumber
            }]
        });
    }

    res.status(201).json({
        success: true,
        message: 'Produce added successfully',
        data: produce
    });
});

// @desc    Get all produce entries
// @route   GET /api/produce
// @access  Private
exports.getAllProduce = asyncHandler(async (req, res, next) => {
    let query = {};

    // Filter by branch (directors can see all, others only their branch)
    if (req.user.role !== 'director') {
        query.branch = req.user.branch;
    } else if (req.query.branch) {
        query.branch = req.query.branch;
    }

    // Filter by produce type
    if (req.query.produceType) {
        query.produceType = req.query.produceType;
    }

    // Filter by status
    if (req.query.status) {
        query.status = req.query.status;
    }

    // Filter by date range
    if (req.query.dateFrom || req.query.dateTo) {
        query.procurementDate = {};
        if (req.query.dateFrom) {
            query.procurementDate.$gte = new Date(req.query.dateFrom);
        }
        if (req.query.dateTo) {
            query.procurementDate.$lte = new Date(req.query.dateTo);
        }
    }

    // Search by produce name or dealer name
    if (req.query.search) {
        query.$or = [
            { produceName: { $regex: req.query.search, $options: 'i' } },
            { 'dealer.name': { $regex: req.query.search, $options: 'i' } }
        ];
    }

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    const total = await Produce.countDocuments(query);

    const produce = await Produce.find(query)
        .populate('branch', 'name code')
        .populate('addedBy', 'firstName lastName employeeId')
        .sort('-procurementDate')
        .skip(startIndex)
        .limit(limit);

    // Pagination result
    const pagination = {};
    if (endIndex < total) {
        pagination.next = {
            page: page + 1,
            limit
        };
    }
    if (startIndex > 0) {
        pagination.prev = {
            page: page - 1,
            limit
        };
    }

    res.status(200).json({
        success: true,
        count: produce.length,
        total,
        pagination,
        data: produce
    });
});

// @desc    Get single produce entry
// @route   GET /api/produce/:id
// @access  Private
exports.getProduceById = asyncHandler(async (req, res, next) => {
    const produce = await Produce.findById(req.params.id)
        .populate('branch', 'name code location')
        .populate('addedBy', 'firstName lastName email phone employeeId');

    if (!produce) {
        return next(new ErrorResponse(`Produce not found with id of ${req.params.id}`, 404));
    }

    // Check branch access
    if (req.user.role !== 'director' && produce.branch._id.toString() !== req.user.branch.toString()) {
        return next(new ErrorResponse('Not authorized to access this produce entry', 403));
    }

    res.status(200).json({
        success: true,
        data: produce
    });
});

// @desc    Update produce entry
// @route   PUT /api/produce/:id
// @access  Private (Manager, Director)
exports.updateProduce = asyncHandler(async (req, res, next) => {
    let produce = await Produce.findById(req.params.id);

    if (!produce) {
        return next(new ErrorResponse(`Produce not found with id of ${req.params.id}`, 404));
    }

    // Check branch access
    if (req.user.role !== 'director' && produce.branch.toString() !== req.user.branch.toString()) {
        return next(new ErrorResponse('Not authorized to update this produce entry', 403));
    }

    // Format dealer phone if provided
    if (req.body.dealer && req.body.dealer.contact) {
        req.body.dealer.contact = formatPhone(req.body.dealer.contact);
    }

    produce = await Produce.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
    });

    res.status(200).json({
        success: true,
        message: 'Produce updated successfully',
        data: produce
    });
});

// @desc    Delete produce entry
// @route   DELETE /api/produce/:id
// @access  Private (Director only)
exports.deleteProduce = asyncHandler(async (req, res, next) => {
    const produce = await Produce.findById(req.params.id);

    if (!produce) {
        return next(new ErrorResponse(`Produce not found with id of ${req.params.id}`, 404));
    }

    await produce.deleteOne();

    res.status(200).json({
        success: true,
        message: 'Produce deleted successfully',
        data: {}
    });
});

// @desc    Get produce statistics
// @route   GET /api/produce/stats
// @access  Private
exports.getProduceStats = asyncHandler(async (req, res, next) => {
    let match = {};

    // Filter by branch
    if (req.user.role !== 'director') {
        match.branch = req.user.branch;
    } else if (req.query.branch) {
        match.branch = req.query.branch;
    }

    const stats = await Produce.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                totalEntries: { $sum: 1 },
                totalQuantity: { $sum: '$quantity' },
                totalCost: { $sum: '$cost' },
                totalExpectedRevenue: { $sum: '$expectedRevenue' },
                avgProfitMargin: { $avg: '$profitMargin' }
            }
        }
    ]);

    const statsByType = await Produce.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$produceType',
                count: { $sum: 1 },
                totalQuantity: { $sum: '$quantity' },
                avgCost: { $avg: '$cost' }
            }
        },
        { $sort: { totalQuantity: -1 } }
    ]);

    res.status(200).json({
        success: true,
        data: {
            overall: stats[0] || {
                totalEntries: 0,
                totalQuantity: 0,
                totalCost: 0,
                totalExpectedRevenue: 0,
                avgProfitMargin: 0
            },
            byType: statsByType
        }
    });
});