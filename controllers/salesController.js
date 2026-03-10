const asyncHandler  = require('../utils/asyncHandler');
const ErrorResponse = require('../utils/errorResponse');
const Sale      = require('../models/Sale');
const Produce   = require('../models/Produce');
const Inventory = require('../models/Inventory');
const Credit    = require('../models/Credit');
const mongoose  = require('mongoose');
const { formatPhone } = require('../utils/validators');

const toBranchId = (raw) => {
    if (!raw) return null;
    try { return new mongoose.Types.ObjectId((raw._id || raw).toString()); } catch { return null; }
};

// @desc  Record new sale
// @route POST /api/sales
exports.recordSale = asyncHandler(async (req, res, next) => {
    const { produce, quantity, buyer, saleType, paymentMethod, saleDate, saleTime, notes, branch: branchFromBody } = req.body;

    const produceItem = await Produce.findById(produce);
    if (!produceItem) return next(new ErrorResponse('Produce not found', 404));

    // Director supplies branch in the request body (selected from UI).
    // Manager/attendant use their own assigned branch.
    let branchId;
    if (req.user.role === 'director') {
        if (!branchFromBody) return next(new ErrorResponse('Please select a branch to sell from', 400));
        branchId = toBranchId(branchFromBody);
        if (!branchId) return next(new ErrorResponse('Invalid branch selected', 400));
    } else {
        branchId = toBranchId(req.user.branch);
        if (!branchId) return next(new ErrorResponse('No branch assigned to your account', 400));
    }

    const inventory = await Inventory.findOne({ produce, branch: branchId });
    if (!inventory) return next(new ErrorResponse('This produce is not available in the selected branch inventory', 404));
    if (inventory.availableQuantity < quantity)
        return next(new ErrorResponse(`Insufficient stock. Available: ${inventory.availableQuantity} kg, Requested: ${quantity} kg`, 400));

    if (buyer?.contact) buyer.contact = formatPhone(buyer.contact);

    const pricePerKg  = produceItem.sellingPrice;
    const totalAmount = quantity * pricePerKg;

    const sale = await Sale.create({
        produce, produceName: produceItem.produceName, produceType: produceItem.produceType,
        quantity, pricePerKg, totalAmount, buyer, saleType,
        paymentMethod: saleType === 'cash' ? paymentMethod : undefined,
        saleDate, saleTime, salesAgent: req.user.id, branch: branchId,
        status: 'completed',
        profit: (pricePerKg - (produceItem.costPerKg || 0)) * quantity
    });

    await Inventory.findOneAndUpdate(
        { produce, branch: branchId },
        { $inc: { availableQuantity: -quantity, soldQuantity: quantity } }
    );

    await sale.populate('produce salesAgent branch');
    res.status(201).json({ success: true, message: 'Sale recorded successfully', data: sale });
});

// @desc  Get all sales — excludes cancelled by default, joins credit status
// @route GET /api/sales
exports.getAllSales = asyncHandler(async (req, res, next) => {
    let query = {};

    // Branch scoping
    if (req.user.role !== 'director') {
        const b = toBranchId(req.user.branch);
        if (!b) return next(new ErrorResponse('No branch assigned', 400));
        query.branch = b;
    } else if (req.query.branch) {
        const b = toBranchId(req.query.branch);
        if (b) query.branch = b;
    }

    // Only show active sales unless explicitly requesting cancelled
    if (req.query.status) {
        query.status = req.query.status;
    } else {
        query.status = { $ne: 'cancelled' };   // ← excludes cancelled by default
    }

    // Tab / type filter
    if (req.query.saleType) query.saleType = req.query.saleType;
    if (req.query.produceType) query.produceType = req.query.produceType;

    if (req.query.dateFrom || req.query.dateTo) {
        query.saleDate = {};
        if (req.query.dateFrom) query.saleDate.$gte = new Date(req.query.dateFrom);
        if (req.query.dateTo)   query.saleDate.$lte = new Date(req.query.dateTo);
    }

    if (req.query.search) {
        query.$or = [
            { saleId:       { $regex: req.query.search, $options: 'i' } },
            { 'buyer.name': { $regex: req.query.search, $options: 'i' } },
            { produceName:  { $regex: req.query.search, $options: 'i' } }
        ];
    }

    const page  = parseInt(req.query.page,  10) || 1;
    const limit = parseInt(req.query.limit, 10) || 50;
    const skip  = (page - 1) * limit;
    const total = await Sale.countDocuments(query);

    const sales = await Sale.find(query)
        .populate('salesAgent', 'firstName lastName employeeId')
        .populate('branch', 'name code')
        .sort('-saleDate')
        .skip(skip).limit(limit);

    // Attach credit payment status to credit-type sales
    const saleIds = sales.filter(s => s.saleType === 'credit').map(s => s._id);
    const credits = saleIds.length
        ? await Credit.find({ sale: { $in: saleIds } }, 'sale status balance amountDue amountPaid')
        : [];
    const creditMap = {};
    credits.forEach(c => { creditMap[c.sale.toString()] = c; });

    const enriched = sales.map(s => {
        const obj = s.toObject();
        if (s.saleType === 'credit') {
            const cr = creditMap[s._id.toString()];
            obj.creditStatus  = cr?.status  || 'pending';
            obj.creditBalance = cr?.balance ?? null;
        }
        return obj;
    });

    const pagination = {};
    if (skip + limit < total) pagination.next = { page: page + 1, limit };
    if (skip > 0)             pagination.prev = { page: page - 1, limit };

    res.status(200).json({ success: true, count: enriched.length, total, pagination, data: enriched });
});

// @desc  Get single sale
// @route GET /api/sales/:id
exports.getSaleById = asyncHandler(async (req, res, next) => {
    const sale = await Sale.findById(req.params.id)
        .populate('produce')
        .populate('salesAgent', 'firstName lastName email phone employeeId')
        .populate('branch', 'name code location');

    if (!sale) return next(new ErrorResponse('Sale not found', 404));

    const b = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && sale.branch._id.toString() !== b?.toString())
        return next(new ErrorResponse('Not authorized', 403));

    res.status(200).json({ success: true, data: sale });
});

// @desc  My sales
// @route GET /api/sales/my-sales
exports.getMySales = asyncHandler(async (req, res, next) => {
    const sales = await Sale.find({ salesAgent: req.user.id, status: { $ne: 'cancelled' } })
        .populate('branch', 'name code')
        .sort('-saleDate');
    res.status(200).json({ success: true, count: sales.length, data: sales });
});

// @desc  Sales stats
// @route GET /api/sales/stats
exports.getSalesStats = asyncHandler(async (req, res, next) => {
    let match = { status: { $ne: 'cancelled' } };

    if (req.user.role !== 'director') {
        const b = toBranchId(req.user.branch);
        if (b) match.branch = b;
    } else if (req.query.branch) {
        const b = toBranchId(req.query.branch);
        if (b) match.branch = b;
    }

    if (req.query.dateFrom || req.query.dateTo) {
        match.saleDate = {};
        if (req.query.dateFrom) match.saleDate.$gte = new Date(req.query.dateFrom);
        if (req.query.dateTo)   match.saleDate.$lte = new Date(req.query.dateTo);
    }

    const [stats, bySaleType, byProduceType] = await Promise.all([
        Sale.aggregate([{ $match: match }, { $group: { _id: null, totalSales: { $sum: 1 }, totalRevenue: { $sum: '$totalAmount' }, totalProfit: { $sum: '$profit' }, avgSaleValue: { $avg: '$totalAmount' } } }]),
        Sale.aggregate([{ $match: match }, { $group: { _id: '$saleType', count: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } }]),
        Sale.aggregate([{ $match: match }, { $group: { _id: '$produceType', count: { $sum: 1 }, quantity: { $sum: '$quantity' }, revenue: { $sum: '$totalAmount' } } }, { $sort: { revenue: -1 } }])
    ]);

    res.status(200).json({
        success: true,
        data: {
            overall: stats[0] || { totalSales: 0, totalRevenue: 0, totalProfit: 0, avgSaleValue: 0 },
            bySaleType, byProduceType
        }
    });
});

// @desc  Edit sale quantity
// @route PUT /api/sales/:id
exports.editSale = asyncHandler(async (req, res, next) => {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return next(new ErrorResponse('Sale not found', 404));

    const b = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && sale.branch.toString() !== b?.toString())
        return next(new ErrorResponse('Not authorized', 403));
    if (sale.status === 'cancelled') return next(new ErrorResponse('Cannot edit a cancelled sale', 400));

    const { quantity, buyer, notes, saleDate, saleTime, paymentMethod } = req.body;

    if (quantity && quantity !== sale.quantity) {
        const diff = quantity - sale.quantity;
        const inv  = await Inventory.findOne({ produce: sale.produce, branch: toBranchId(sale.branch) });
        if (!inv) return next(new ErrorResponse('Inventory record not found', 404));
        if (diff > 0 && inv.availableQuantity < diff)
            return next(new ErrorResponse(`Insufficient stock. Available: ${inv.availableQuantity} kg extra needed: ${diff} kg`, 400));
        await Inventory.findByIdAndUpdate(inv._id, { $inc: { availableQuantity: -diff, soldQuantity: diff } });
        sale.quantity    = quantity;
        sale.totalAmount = quantity * sale.pricePerKg;
    }

    if (buyer)            sale.buyer       = { ...sale.buyer.toObject(), ...buyer };
    if (notes !== undefined) sale.notes    = notes;
    if (saleDate)         sale.saleDate    = saleDate;
    if (saleTime)         sale.saleTime    = saleTime;
    if (paymentMethod)    sale.paymentMethod = paymentMethod;

    await sale.save();
    await sale.populate('salesAgent branch');
    res.status(200).json({ success: true, message: 'Sale updated', data: sale });
});

// @desc  Soft-cancel sale (keeps record, restores stock)
// @route DELETE /api/sales/:id
exports.cancelSale = asyncHandler(async (req, res, next) => {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return next(new ErrorResponse('Sale not found', 404));

    const b = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && sale.branch.toString() !== b?.toString())
        return next(new ErrorResponse('Not authorized', 403));
    if (sale.status === 'cancelled') return next(new ErrorResponse('Already cancelled', 400));

    if (sale.status === 'completed') {
        await Inventory.findOneAndUpdate(
            { produce: sale.produce, branch: toBranchId(sale.branch) },
            { $inc: { availableQuantity: sale.quantity, soldQuantity: -sale.quantity } }
        );
    }
    sale.status = 'cancelled';
    await sale.save();
    res.status(200).json({ success: true, message: 'Sale cancelled and stock restored', data: {} });
});

// @desc  Hard-delete sale permanently
// @route DELETE /api/sales/:id/permanent
exports.deleteSale = asyncHandler(async (req, res, next) => {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return next(new ErrorResponse('Sale not found', 404));

    const b = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && sale.branch.toString() !== b?.toString())
        return next(new ErrorResponse('Not authorized', 403));

    if (sale.status === 'completed') {
        await Inventory.findOneAndUpdate(
            { produce: sale.produce, branch: toBranchId(sale.branch) },
            { $inc: { availableQuantity: sale.quantity, soldQuantity: -sale.quantity } }
        );
    }
    await Sale.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Sale permanently deleted', data: {} });
});