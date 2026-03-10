const asyncHandler  = require('../utils/asyncHandler');
const ErrorResponse = require('../utils/errorResponse');
const Sale      = require('../models/Sale');
const Credit    = require('../models/Credit');
const Inventory = require('../models/Inventory');
const Produce   = require('../models/Produce');
const User      = require('../models/User');
const mongoose  = require('mongoose');

const toBranchId = (raw) => {
    if (!raw) return null;
    try { return new mongoose.Types.ObjectId((raw._id || raw).toString()); } catch { return null; }
};

// Default date range → current month
const defaultDateRange = () => {
    const now = new Date();
    return {
        $gte: new Date(now.getFullYear(), now.getMonth(), 1),
        $lte: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    };
};

const buildDateMatch = (dateFrom, dateTo) => {
    if (!dateFrom && !dateTo) return defaultDateRange();
    const range = {};
    if (dateFrom) range.$gte = new Date(dateFrom);
    if (dateTo)   range.$lte = new Date(new Date(dateTo).setHours(23,59,59,999));
    return range;
};

// ─── SALES REPORT ────────────────────────────────────────────
// GET /api/reports/sales
exports.getSalesReport = asyncHandler(async (req, res, next) => {
    const { dateFrom, dateTo, branch, saleType } = req.query;

    let match = {
        status: { $ne: 'cancelled' },
        saleDate: buildDateMatch(dateFrom, dateTo)
    };

    if (req.user.role !== 'director') {
        const b = toBranchId(req.user.branch);
        if (b) match.branch = b;
    } else if (branch) {
        const b = toBranchId(branch);
        if (b) match.branch = b;
    }

    if (saleType) match.saleType = saleType;

    const [overall, bySaleType, byProduce, daily, topProducts, topPerformers] = await Promise.all([
        Sale.aggregate([{ $match: match }, {
            $group: { _id:null, totalSales:{$sum:1}, totalRevenue:{$sum:'$totalAmount'},
                      totalProfit:{$sum:'$profit'}, avgSaleValue:{$avg:'$totalAmount'} }
        }]),
        Sale.aggregate([{ $match: match }, {
            $group: { _id:'$saleType', count:{$sum:1}, revenue:{$sum:'$totalAmount'}, profit:{$sum:'$profit'} }
        }]),
        Sale.aggregate([{ $match: match }, {
            $group: { _id:'$produceType', count:{$sum:1}, quantity:{$sum:'$quantity'},
                      revenue:{$sum:'$totalAmount'}, profit:{$sum:'$profit'} }
        }, { $sort:{ revenue:-1 } }]),
        Sale.aggregate([{ $match: match }, {
            $group: { _id:{ $dateToString:{ format:'%Y-%m-%d', date:'$saleDate' } },
                      sales:{$sum:1}, revenue:{$sum:'$totalAmount'} }
        }, { $sort:{ _id:1 } }]),
        Sale.aggregate([{ $match: match }, {
            $group: { _id:'$produceName', salesCount:{$sum:1}, totalQuantity:{$sum:'$quantity'},
                      totalRevenue:{$sum:'$totalAmount'} }
        }, { $sort:{ totalRevenue:-1 } }, { $limit:10 }]),
        Sale.aggregate([
            { $match: match },
            { $group: { _id:'$salesAgent', totalSales:{$sum:1}, totalRevenue:{$sum:'$totalAmount'}, totalProfit:{$sum:'$profit'}, avgSaleValue:{$avg:'$totalAmount'} } },
            { $sort:{ totalRevenue:-1 } }, { $limit:10 },
            { $lookup:{ from:'users', localField:'_id', foreignField:'_id', as:'agent' } },
            { $unwind:{ path:'$agent', preserveNullAndEmptyArrays:true } },
            { $project:{ agentName:{ $concat:['$agent.firstName',' ','$agent.lastName'] },
                         employeeId:'$agent.employeeId', totalSales:1, totalRevenue:1, totalProfit:1, avgSaleValue:1 } }
        ])
    ]);

    res.status(200).json({ success:true, data:{
        period:{ from: dateFrom||'start of month', to: dateTo||'today' },
        overall: overall[0] || { totalSales:0, totalRevenue:0, totalProfit:0, avgSaleValue:0 },
        salesByType: bySaleType, salesByProduce: byProduce,
        dailySales: daily, topProducts, topPerformers
    }});
});

// ─── INVENTORY REPORT ─────────────────────────────────────────
// GET /api/reports/inventory
exports.getInventoryReport = asyncHandler(async (req, res, next) => {
    const { branch } = req.query;

    let match = {};
    if (req.user.role !== 'director') {
        const b = toBranchId(req.user.branch);
        if (b) match.branch = b;
    } else if (branch) {
        const b = toBranchId(branch);
        if (b) match.branch = b;
    }

    const [overall, byType, byStatus, lowStock, turnover] = await Promise.all([
        Inventory.aggregate([{ $match: match }, {
            $group: { _id:null, totalItems:{$sum:1}, totalQuantity:{$sum:'$availableQuantity'},
                      totalValue:{$sum:'$totalValue'}, totalSold:{$sum:'$soldQuantity'} }
        }]),
        Inventory.aggregate([{ $match: match }, {
            $group: { _id:'$produceType', count:{$sum:1}, totalQuantity:{$sum:'$availableQuantity'}, totalValue:{$sum:'$totalValue'} }
        }, { $sort:{ totalValue:-1 } }]),
        Inventory.aggregate([{ $match: match }, {
            $group: { _id:'$status', count:{$sum:1}, totalQuantity:{$sum:'$availableQuantity'} }
        }]),
        Inventory.find({ ...match, status:{ $in:['low-stock','critical','out-of-stock'] } })
            .populate('branch','name code').select('produceName produceType availableQuantity reorderLevel status branch').sort('availableQuantity'),
        Inventory.aggregate([{ $match: match }, {
            $project: { produceName:1, produceType:1, availableQuantity:1,
                        turnoverRate:{ $cond:{ if:{ $eq:['$initialQuantity',0] }, then:0,
                            else:{ $multiply:[{ $divide:['$soldQuantity','$initialQuantity'] },100] } } } }
        }, { $sort:{ turnoverRate:-1 } }])
    ]);

    res.status(200).json({ success:true, data:{
        overall: overall[0] || { totalItems:0, totalQuantity:0, totalValue:0, totalSold:0 },
        inventoryByType: byType, inventoryByStatus: byStatus,
        lowStockItems: lowStock, turnoverAnalysis: turnover
    }});
});

// ─── CREDIT REPORT ────────────────────────────────────────────
// GET /api/reports/credit
exports.getCreditReport = asyncHandler(async (req, res, next) => {
    const { dateFrom, dateTo, branch, status } = req.query;

    let match = {};
    if (req.user.role !== 'director') {
        const b = toBranchId(req.user.branch);
        if (b) match.branch = b;
    } else if (branch) {
        const b = toBranchId(branch);
        if (b) match.branch = b;
    }

    if (dateFrom || dateTo) {
        match.dispatchDate = {};
        if (dateFrom) match.dispatchDate.$gte = new Date(dateFrom);
        if (dateTo)   match.dispatchDate.$lte = new Date(dateTo);
    }
    if (status) match.status = status;

    const [overall, byStatus, topDebtors, overdue, monthly] = await Promise.all([
        Credit.aggregate([{ $match: match }, {
            $group: { _id:null, totalCredits:{$sum:1}, totalAmountDue:{$sum:'$amountDue'},
                      totalAmountPaid:{$sum:'$amountPaid'}, totalBalance:{$sum:'$balance'} }
        }]),
        Credit.aggregate([{ $match: match }, {
            $group: { _id:'$status', count:{$sum:1}, totalAmount:{$sum:'$amountDue'},
                      totalPaid:{$sum:'$amountPaid'}, totalBalance:{$sum:'$balance'} }
        }]),
        Credit.aggregate([
            { $match:{ ...match, balance:{ $gt:0 } } },
            { $group:{ _id:'$buyer.nationalId', buyerName:{ $first:'$buyer.name' }, totalDebt:{$sum:'$balance'}, creditCount:{$sum:1} } },
            { $sort:{ totalDebt:-1 } }, { $limit:10 }
        ]),
        Credit.find({ ...match, status:{ $in:['pending','partial','overdue'] }, dueDate:{ $lt: new Date() } })
            .populate('branch','name code').sort('dueDate').limit(20),
        Credit.aggregate([{ $match: match }, {
            $group: { _id:{ $dateToString:{ format:'%Y-%m', date:'$dispatchDate' } },
                      count:{$sum:1}, totalAmount:{$sum:'$amountDue'}, totalCollected:{$sum:'$amountPaid'} }
        }, { $sort:{ _id:1 } }])
    ]);

    const o = overall[0] || {};
    const collectionRate = o.totalAmountDue > 0
        ? ((o.totalAmountPaid / o.totalAmountDue) * 100).toFixed(2) : 0;

    res.status(200).json({ success:true, data:{
        overall: o, collectionRate: parseFloat(collectionRate),
        creditsByStatus: byStatus, topDebtors, overdueCredits: overdue,
        monthlyCreditTrend: monthly
    }});
});

// ─── PERFORMANCE REPORT ───────────────────────────────────────
// GET /api/reports/performance
exports.getPerformanceReport = asyncHandler(async (req, res, next) => {
    const { dateFrom, dateTo, branch } = req.query;

    let match = { status:{ $ne:'cancelled' } };
    if (dateFrom || dateTo) match.saleDate = buildDateMatch(dateFrom, dateTo);

    if (req.user.role !== 'director') {
        const b = toBranchId(req.user.branch);
        if (b) match.branch = b;
    } else if (branch) {
        const b = toBranchId(branch);
        if (b) match.branch = b;
    }

    const [agents, products] = await Promise.all([
        Sale.aggregate([
            { $match: match },
            { $group:{ _id:'$salesAgent', totalSales:{$sum:1}, totalRevenue:{$sum:'$totalAmount'},
                       totalProfit:{$sum:'$profit'}, avgSaleValue:{$avg:'$totalAmount'} } },
            { $sort:{ totalRevenue:-1 } },
            { $lookup:{ from:'users', localField:'_id', foreignField:'_id', as:'agent' } },
            { $unwind:{ path:'$agent', preserveNullAndEmptyArrays:true } },
            { $project:{ agentName:{ $concat:['$agent.firstName',' ','$agent.lastName'] },
                         employeeId:'$agent.employeeId', role:'$agent.role',
                         totalSales:1, totalRevenue:1, totalProfit:1, avgSaleValue:1 } }
        ]),
        Sale.aggregate([
            { $match: match },
            { $group:{ _id:'$produceType', totalSales:{$sum:1}, totalQuantity:{$sum:'$quantity'},
                       totalRevenue:{$sum:'$totalAmount'}, totalProfit:{$sum:'$profit'} } },
            { $sort:{ totalRevenue:-1 } }
        ])
    ]);

    let branchComparison = null;
    if (req.user.role === 'director') {
        const branchMatch = { status:{ $ne:'cancelled' } };
        if (dateFrom || dateTo) branchMatch.saleDate = buildDateMatch(dateFrom, dateTo);
        branchComparison = await Sale.aggregate([
            { $match: branchMatch },
            { $group:{ _id:'$branch', totalSales:{$sum:1}, totalRevenue:{$sum:'$totalAmount'}, totalProfit:{$sum:'$profit'} } },
            { $sort:{ totalRevenue:-1 } },
            { $lookup:{ from:'branches', localField:'_id', foreignField:'_id', as:'branch' } },
            { $unwind:{ path:'$branch', preserveNullAndEmptyArrays:true } },
            { $project:{ branchName:'$branch.name', branchCode:'$branch.code',
                         totalSales:1, totalRevenue:1, totalProfit:1 } }
        ]);
    }

    res.status(200).json({ success:true, data:{ agentPerformance:agents, branchComparison, productPerformance:products } });
});

exports.exportReport = asyncHandler(async (req, res) => {
    res.status(200).json({ success:true, message:'Use the CSV/PDF buttons in the UI to export reports.' });
});