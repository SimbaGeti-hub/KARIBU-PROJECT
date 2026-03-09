const asyncHandler  = require('../utils/asyncHandler');
const ErrorResponse = require('../utils/errorResponse');
const Inventory = require('../models/Inventory');
const Produce   = require('../models/Produce');
const mongoose  = require('mongoose');

const toBranchId = (raw) => {
    if (!raw) return null;
    try { return new mongoose.Types.ObjectId((raw._id || raw).toString()); } catch { return null; }
};

// @desc  Get current inventory
// @route GET /api/inventory
exports.getCurrentInventory = asyncHandler(async (req, res, next) => {
    let query = {};
    if (req.user.role !== 'director') {
        const b = toBranchId(req.user.branch);
        if (!b) return next(new ErrorResponse('No branch assigned to your account', 400));
        query.branch = b;
    } else if (req.query.branch) {
        query.branch = toBranchId(req.query.branch);
    }
    if (req.query.produceType) query.produceType = req.query.produceType;
    if (req.query.status)      query.status      = req.query.status;
    if (req.query.search)      query.produceName = { $regex: req.query.search, $options: 'i' };

    const inventory = await Inventory.find(query)
        .populate('produce')
        .populate('branch', 'name code location')
        .sort('produceName');

    res.status(200).json({ success: true, count: inventory.length, data: inventory });
});

// @desc  Get inventory by branch
// @route GET /api/inventory/branch/:branchId
exports.getInventoryByBranch = asyncHandler(async (req, res, next) => {
    const inventory = await Inventory.find({ branch: req.params.branchId })
        .populate('produce')
        .populate('branch', 'name code location')
        .sort('produceName');
    res.status(200).json({ success: true, count: inventory.length, data: inventory });
});

// @desc  Get low stock items
// @route GET /api/inventory/low-stock
exports.getLowStockItems = asyncHandler(async (req, res, next) => {
    let branchId = null;
    if (req.user.role !== 'director') branchId = toBranchId(req.user.branch);
    else if (req.query.branch)        branchId = toBranchId(req.query.branch);
    const items = await Inventory.getLowStockItems(branchId);
    res.status(200).json({ success: true, count: items.length, data: items });
});

// @desc  Update inventory
// @route PUT /api/inventory/:id
exports.updateInventory = asyncHandler(async (req, res, next) => {
    let inventory = await Inventory.findById(req.params.id);
    if (!inventory) return next(new ErrorResponse('Inventory not found', 404));

    const userBranch = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && inventory.branch.toString() !== userBranch?.toString())
        return next(new ErrorResponse('Not authorized to update this inventory', 403));

    const { quantity, type, reason } = req.body;
    if (!quantity || !type) return next(new ErrorResponse('Please provide quantity and type', 400));

    await inventory.updateStock(quantity, type, req.user.id, reason || 'Manual adjustment');
    await inventory.populate('produce branch');
    res.status(200).json({ success: true, message: 'Inventory updated', data: inventory });
});

// @desc  Delete inventory item (and its linked Produce record)
// @route DELETE /api/inventory/:id
// @access Manager, Director
exports.deleteInventory = asyncHandler(async (req, res, next) => {
    const inventory = await Inventory.findById(req.params.id);
    if (!inventory) return next(new ErrorResponse('Inventory item not found', 404));

    const userBranch = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && inventory.branch.toString() !== userBranch?.toString())
        return next(new ErrorResponse('Not authorized to delete this inventory item', 403));

    // Also delete the linked Produce document
    if (inventory.produce) {
        await Produce.findByIdAndDelete(inventory.produce);
    }

    await Inventory.findByIdAndDelete(req.params.id);

    res.status(200).json({ success: true, message: 'Produce and inventory record deleted successfully', data: {} });
});

// @desc  Get inventory stats
// @route GET /api/inventory/stats
exports.getInventoryStats = asyncHandler(async (req, res, next) => {
    let match = {};
    if (req.user.role !== 'director') {
        const b = toBranchId(req.user.branch);
        if (b) match.branch = b;
    } else if (req.query.branch) {
        const b = toBranchId(req.query.branch);
        if (b) match.branch = b;
    }

    const [stats, statsByType, statsByStatus] = await Promise.all([
        Inventory.aggregate([{ $match: match }, { $group: { _id: null, totalItems: { $sum: 1 }, totalQuantity: { $sum: '$availableQuantity' }, totalValue: { $sum: '$totalValue' } } }]),
        Inventory.aggregate([{ $match: match }, { $group: { _id: '$produceType', count: { $sum: 1 }, totalQuantity: { $sum: '$availableQuantity' }, totalValue: { $sum: '$totalValue' } } }, { $sort: { totalValue: -1 } }]),
        Inventory.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }])
    ]);

    res.status(200).json({
        success: true,
        data: {
            overall:  stats[0] || { totalItems: 0, totalQuantity: 0, totalValue: 0 },
            byType:   statsByType,
            byStatus: statsByStatus
        }
    });
});

// @desc  Get inventory movements
// @route GET /api/inventory/:id/movements
exports.getInventoryMovements = asyncHandler(async (req, res, next) => {
    const inventory = await Inventory.findById(req.params.id)
        .populate({ path: 'stockMovements.performedBy', select: 'firstName lastName employeeId' });
    if (!inventory) return next(new ErrorResponse('Inventory not found', 404));

    const userBranch = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && inventory.branch.toString() !== userBranch?.toString())
        return next(new ErrorResponse('Not authorized', 403));

    res.status(200).json({ success: true, data: { produceName: inventory.produceName, produceType: inventory.produceType, movements: inventory.stockMovements } });
});

// @desc  Update selling price only
// @route PUT /api/inventory/:id/price
exports.updatePrice = asyncHandler(async (req, res, next) => {
    const { sellingPrice } = req.body;
    if (!sellingPrice || isNaN(sellingPrice) || sellingPrice < 1)
        return next(new ErrorResponse('Please provide a valid selling price', 400));

    const inventory = await Inventory.findById(req.params.id);
    if (!inventory) return next(new ErrorResponse('Inventory item not found', 404));

    const userBranch = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && inventory.branch.toString() !== userBranch?.toString())
        return next(new ErrorResponse('Not authorized', 403));

    inventory.sellingPrice = sellingPrice;
    await inventory.save();

    // Also update Produce document if linked
    if (inventory.produce) {
        const Produce = require('../models/Produce');
        await Produce.findByIdAndUpdate(inventory.produce, { sellingPrice });
    }

    res.status(200).json({ success: true, message: 'Price updated successfully', data: inventory });
});