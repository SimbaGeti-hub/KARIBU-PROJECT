const asyncHandler  = require('../utils/asyncHandler');
const ErrorResponse = require('../utils/errorResponse');
const Credit    = require('../models/Credit');
const Sale      = require('../models/Sale');
const Payment   = require('../models/Payment');
const Inventory = require('../models/Inventory');
const mongoose  = require('mongoose');
const { formatPhone, formatNIN } = require('../utils/validators');

// Safe branch ObjectId helper — returns null for director with no branch filter
const toBranchId = (raw) => {
    if (!raw) return null;
    const id = raw._id || raw;
    try { return new mongoose.Types.ObjectId(id.toString()); }
    catch { return null; }
};

// @desc    Record credit sale
// @route   POST /api/credit
// @access  Private (Manager, Director)
exports.recordCreditSale = asyncHandler(async (req, res, next) => {
    const { buyer, produceName, produceType, quantity, amountDue, dispatchDate, dueDate, notes } = req.body;

    // Directors must pass a branchId in the body when recording a credit sale
    const rawBranch = req.user.branch || req.body.branch;
    const branchObjectId = toBranchId(rawBranch);

    if (!branchObjectId) {
        return next(new ErrorResponse('Branch is required to record a credit sale. Directors must specify a branch.', 400));
    }

    // Safe format — only format if value present
    if (buyer.contact)    buyer.contact    = formatPhone(buyer.contact);
    if (buyer.nationalId) buyer.nationalId = formatNIN(buyer.nationalId);

    // Find inventory by name first, fall back to type
    let inventory = await Inventory.findOne({
        produceName: { $regex: new RegExp(`^${produceName.trim()}$`, 'i') },
        branch: branchObjectId
    }).populate('produce');

    if (!inventory) {
        inventory = await Inventory.findOne({
            produceType,
            branch: branchObjectId
        }).populate('produce');
    }

    if (!inventory) {
        return next(new ErrorResponse(
            `"${produceName}" is not in inventory for the selected branch. Add it via Add Produce first.`, 404
        ));
    }

    if (inventory.availableQuantity < quantity) {
        return next(new ErrorResponse(
            `Insufficient stock. Available: ${inventory.availableQuantity} kg, Requested: ${quantity} kg`, 400
        ));
    }

    const pricePerKg  = inventory.sellingPrice;
    const totalAmount = quantity * pricePerKg;

    // Create sale record
    const sale = await Sale.create({
        produce:     inventory.produce._id || inventory.produce,
        produceName: inventory.produceName,
        produceType: inventory.produceType,
        quantity, pricePerKg, totalAmount,
        buyer:    { name: buyer.name, contact: buyer.contact },
        saleType: 'credit',
        saleDate: dispatchDate,
        saleTime: new Date().toTimeString().substring(0, 5),
        salesAgent: req.user.id,
        branch:   branchObjectId,
        status:   'completed'
    });

    // Deduct inventory once, explicitly
    await Inventory.findByIdAndUpdate(inventory._id, {
        $inc: { availableQuantity: -quantity, soldQuantity: quantity }
    });

    // Create credit record — pre-save hook will set creditId and balance
    const credit = await Credit.create({
        sale: sale._id,
        buyer: {
            name:       buyer.name,
            nationalId: buyer.nationalId,
            contact:    buyer.contact,
            location:   buyer.location
        },
        produce: {
            name:     inventory.produceName,
            type:     inventory.produceType,
            quantity
        },
        amountDue,
        dispatchDate,
        dueDate,
        salesAgent: req.user.id,
        branch:     branchObjectId,
        notes
    });

    await credit.populate('salesAgent', 'firstName lastName employeeId');
    await credit.populate('branch', 'name code');

    res.status(201).json({ success: true, message: 'Credit sale recorded successfully', data: credit });
});

// @desc    Get all credit sales
// @route   GET /api/credit
// @access  Private
exports.getAllCredits = asyncHandler(async (req, res, next) => {
    let query = {};

    if (req.user.role !== 'director') {
        // Managers/attendants: scope to their own branch
        const branchId = toBranchId(req.user.branch);
        if (!branchId) return next(new ErrorResponse('Your account has no branch assigned', 400));
        query.branch = branchId;
    } else if (req.query.branch) {
        // Director filtering by a specific branch
        const branchId = toBranchId(req.query.branch);
        if (branchId) query.branch = branchId;
        // If no branch filter, director sees ALL credits across all branches
    }

    if (req.query.status) query.status = req.query.status;

    if (req.query.dateFrom || req.query.dateTo) {
        query.dispatchDate = {};
        if (req.query.dateFrom) query.dispatchDate.$gte = new Date(req.query.dateFrom);
        if (req.query.dateTo)   query.dispatchDate.$lte = new Date(req.query.dateTo);
    }

    if (req.query.search) {
        query.$or = [
            { creditId:          { $regex: req.query.search, $options: 'i' } },
            { 'buyer.name':      { $regex: req.query.search, $options: 'i' } },
            { 'buyer.nationalId':{ $regex: req.query.search, $options: 'i' } }
        ];
    }

    const page  = parseInt(req.query.page,  10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const skip  = (page - 1) * limit;
    const total = await Credit.countDocuments(query);

    const credits = await Credit.find(query)
        .populate('sale')
        .populate('salesAgent', 'firstName lastName employeeId')
        .populate('branch', 'name code')
        .sort('-dispatchDate')
        .skip(skip).limit(limit);

    const pagination = {};
    if (skip + limit < total) pagination.next = { page: page + 1, limit };
    if (skip > 0)             pagination.prev = { page: page - 1, limit };

    res.status(200).json({ success: true, count: credits.length, total, pagination, data: credits });
});

// @desc    Get single credit
// @route   GET /api/credit/:id
// @access  Private
exports.getCreditById = asyncHandler(async (req, res, next) => {
    const credit = await Credit.findById(req.params.id)
        .populate('sale')
        .populate({ path: 'salesAgent', select: 'firstName lastName email phone employeeId' })
        .populate('branch', 'name code location')
        .populate({ path: 'paymentHistory.recordedBy', select: 'firstName lastName employeeId' });

    if (!credit) return next(new ErrorResponse(`Credit not found`, 404));

    if (req.user.role !== 'director') {
        const branchId = toBranchId(req.user.branch);
        if (credit.branch._id.toString() !== branchId?.toString()) {
            return next(new ErrorResponse('Not authorized to access this credit', 403));
        }
    }

    res.status(200).json({ success: true, data: credit });
});

// @desc    Record partial payment
// @route   POST /api/credit/:id/payment
// @access  Private
exports.recordPayment = asyncHandler(async (req, res, next) => {
    const { amount, paymentMethod, reference, paymentDate } = req.body;
    const credit = await Credit.findById(req.params.id);
    if (!credit) return next(new ErrorResponse('Credit not found', 404));

    if (req.user.role !== 'director') {
        const branchId = toBranchId(req.user.branch);
        if (credit.branch.toString() !== branchId?.toString()) {
            return next(new ErrorResponse('Not authorized', 403));
        }
    }

    if (credit.status === 'completed') return next(new ErrorResponse('Already fully paid', 400));
    if (amount > credit.balance)       return next(new ErrorResponse(`Exceeds balance of ${credit.balance}`, 400));

    const prev = credit.balance;

    await Payment.create({
        credit: credit._id, amount, paymentMethod,
        paymentDate: paymentDate || Date.now(), reference,
        payer: { name: credit.buyer.name, contact: credit.buyer.contact },
        recordedBy: req.user.id, branch: credit.branch,
        previousBalance: prev, newBalance: prev - amount
    });

    await credit.addPayment({
        amount, paymentMethod,
        paymentDate: paymentDate || Date.now(),
        recordedBy: req.user.id, reference
    });

    res.status(201).json({
        success: true,
        message: 'Payment recorded',
        data: { creditId: credit.creditId, amountDue: credit.amountDue, amountPaid: credit.amountPaid, balance: credit.balance, status: credit.status }
    });
});

// @desc    Mark credit as fully cleared
// @route   POST /api/credit/:id/clear
// @access  Private (Manager, Director)
exports.clearCredit = asyncHandler(async (req, res, next) => {
    const credit = await Credit.findById(req.params.id);
    if (!credit) return next(new ErrorResponse('Credit not found', 404));

    if (req.user.role !== 'director') {
        const branchId = toBranchId(req.user.branch);
        if (credit.branch.toString() !== branchId?.toString()) {
            return next(new ErrorResponse('Not authorized', 403));
        }
    }

    if (credit.status === 'completed') return next(new ErrorResponse('Already cleared', 400));

    const remaining = credit.balance;

    if (remaining > 0) {
        await Payment.create({
            credit: credit._id, amount: remaining,
            paymentMethod: 'Cash', paymentDate: Date.now(),
            payer: { name: credit.buyer.name, contact: credit.buyer.contact },
            recordedBy: req.user.id, branch: credit.branch,
            previousBalance: remaining, newBalance: 0,
            reference: 'Full clearance'
        });

        credit.paymentHistory.push({
            amount: remaining, paymentMethod: 'Cash',
            paymentDate: Date.now(), recordedBy: req.user.id,
            reference: 'Full clearance'
        });
        credit.amountPaid += remaining;
    }

    credit.status = 'completed';
    await credit.save({ validateBeforeSave: false });

    res.status(200).json({
        success: true,
        message: `Credit ${credit.creditId} cleared`,
        data: { creditId: credit.creditId, amountDue: credit.amountDue, amountPaid: credit.amountPaid, balance: 0, status: 'completed' }
    });
});

// @desc    Get overdue credits
// @route   GET /api/credit/overdue
exports.getOverdueCredits = asyncHandler(async (req, res, next) => {
    let query = { status: { $in: ['pending', 'partial', 'overdue'] }, dueDate: { $lt: new Date() } };

    if (req.user.role !== 'director') {
        const branchId = toBranchId(req.user.branch);
        if (branchId) query.branch = branchId;
    } else if (req.query.branch) {
        const branchId = toBranchId(req.query.branch);
        if (branchId) query.branch = branchId;
    }

    const credits = await Credit.find(query)
        .populate('salesAgent', 'firstName lastName employeeId')
        .populate('branch', 'name code')
        .sort('dueDate');

    res.status(200).json({ success: true, count: credits.length, data: credits });
});

// @desc    Get credit statistics
// @route   GET /api/credit/stats
exports.getCreditStats = asyncHandler(async (req, res, next) => {
    let match = {};

    if (req.user.role !== 'director') {
        const branchId = toBranchId(req.user.branch);
        if (branchId) match.branch = branchId;
    } else if (req.query.branch) {
        const branchId = toBranchId(req.query.branch);
        if (branchId) match.branch = branchId;
    }

    const [stats, statsByStatus] = await Promise.all([
        Credit.aggregate([
            { $match: match },
            { $group: { _id: null, totalCredits: { $sum: 1 }, totalAmountDue: { $sum: '$amountDue' }, totalAmountPaid: { $sum: '$amountPaid' }, totalBalance: { $sum: '$balance' } } }
        ]),
        Credit.aggregate([
            { $match: match },
            { $group: { _id: '$status', count: { $sum: 1 }, totalAmount: { $sum: '$amountDue' }, totalBalance: { $sum: '$balance' } } }
        ])
    ]);

    const overdueCount = await Credit.countDocuments({
        ...match,
        status: { $in: ['pending', 'partial', 'overdue'] },
        dueDate: { $lt: new Date() }
    });

    res.status(200).json({
        success: true,
        data: {
            overall: stats[0] || { totalCredits: 0, totalAmountDue: 0, totalAmountPaid: 0, totalBalance: 0 },
            byStatus: statsByStatus,
            overdueCount
        }
    });
});

// @desc  Permanently delete a credit record (and its linked sale)
// @route DELETE /api/credit/:id/permanent
// @access Manager, Director
exports.deleteCredit = asyncHandler(async (req, res, next) => {
    const credit = await Credit.findById(req.params.id).populate('sale');
    if (!credit) return next(new ErrorResponse('Credit not found', 404));

    const branchId = toBranchId(req.user.branch);
    if (req.user.role !== 'director' && credit.branch.toString() !== branchId?.toString())
        return next(new ErrorResponse('Not authorized to delete this credit', 403));

    // Restore inventory if the linked sale was completed
    if (credit.sale && credit.sale.status === 'completed') {
        const saleBranch = new mongoose.Types.ObjectId((credit.sale.branch?._id || credit.sale.branch).toString());
        await Inventory.findOneAndUpdate(
            { produce: credit.sale.produce, branch: saleBranch },
            { $inc: { availableQuantity: credit.sale.quantity, soldQuantity: -credit.sale.quantity } }
        );
        await Sale.findByIdAndDelete(credit.sale._id);
    }

    // Delete all payment records linked to this credit
    await Payment.deleteMany({ credit: credit._id });

    await Credit.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Credit sale permanently deleted and stock restored', data: {} });
});