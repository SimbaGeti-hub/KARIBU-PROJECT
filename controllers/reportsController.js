const asyncHandler = require('../utils/asyncHandler');
const ErrorResponse = require('../utils/errorResponse');
const Sale = require('../models/Sale');
const Credit = require('../models/Credit');
const Inventory = require('../models/Inventory');
const Produce = require('../models/Produce');
const User = require('../models/User');

// @desc    Generate sales report
// @route   GET /api/reports/sales
// @access  Private
exports.getSalesReport = asyncHandler(async (req, res, next) => {
    const { dateFrom, dateTo, branch, produceType } = req.query;

    let match = {};

    // Filter by branch
    if (req.user.role !== 'director') {
        match.branch = req.user.branch;
    } else if (branch) {
        match.branch = branch;
    }

    // Filter by date range
    if (dateFrom || dateTo) {
        match.saleDate = {};
        if (dateFrom) {
            match.saleDate.$gte = new Date(dateFrom);
        }
        if (dateTo) {
            match.saleDate.$lte = new Date(dateTo);
        }
    } else {
        // Default to current month if no dates provided
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        match.saleDate = { $gte: firstDay, $lte: lastDay };
    }

    // Filter by produce type
    if (produceType) {
        match.produceType = produceType;
    }

    // Overall statistics
    const overallStats = await Sale.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                totalSales: { $sum: 1 },
                totalRevenue: { $sum: '$totalAmount' },
                totalProfit: { $sum: '$profit' },
                totalQuantitySold: { $sum: '$quantity' },
                avgSaleValue: { $avg: '$totalAmount' }
            }
        }
    ]);

    // Sales by type (cash vs credit)
    const salesByType = await Sale.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$saleType',
                count: { $sum: 1 },
                revenue: { $sum: '$totalAmount' },
                profit: { $sum: '$profit' }
            }
        }
    ]);

    // Sales by produce type
    const salesByProduce = await Sale.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$produceType',
                count: { $sum: 1 },
                quantity: { $sum: '$quantity' },
                revenue: { $sum: '$totalAmount' },
                profit: { $sum: '$profit' }
            }
        },
        { $sort: { revenue: -1 } }
    ]);

    // Daily sales trend
    const dailySales = await Sale.aggregate([
        { $match: match },
        {
            $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$saleDate' } },
                sales: { $sum: 1 },
                revenue: { $sum: '$totalAmount' }
            }
        },
        { $sort: { _id: 1 } }
    ]);

    // Top selling products
    const topProducts = await Sale.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$produceName',
                totalQuantity: { $sum: '$quantity' },
                totalRevenue: { $sum: '$totalAmount' },
                salesCount: { $sum: 1 }
            }
        },
        { $sort: { totalRevenue: -1 } },
        { $limit: 10 }
    ]);

    // Top performers (sales agents)
    const topPerformers = await Sale.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$salesAgent',
                totalSales: { $sum: 1 },
                totalRevenue: { $sum: '$totalAmount' },
                totalProfit: { $sum: '$profit' }
            }
        },
        { $sort: { totalRevenue: -1 } },
        { $limit: 10 },
        {
            $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'agent'
            }
        },
        { $unwind: '$agent' },
        {
            $project: {
                agentName: { $concat: ['$agent.firstName', ' ', '$agent.lastName'] },
                employeeId: '$agent.employeeId',
                totalSales: 1,
                totalRevenue: 1,
                totalProfit: 1
            }
        }
    ]);

    res.status(200).json({
        success: true,
        data: {
            period: {
                from: match.saleDate?.$gte || 'All time',
                to: match.saleDate?.$lte || 'Present'
            },
            overall: overallStats[0] || {
                totalSales: 0,
                totalRevenue: 0,
                totalProfit: 0,
                totalQuantitySold: 0,
                avgSaleValue: 0
            },
            salesByType,
            salesByProduce,
            dailySales,
            topProducts,
            topPerformers
        }
    });
});

// @desc    Generate inventory report
// @route   GET /api/reports/inventory
// @access  Private
exports.getInventoryReport = asyncHandler(async (req, res, next) => {
    const { branch, produceType } = req.query;

    let match = {};

    // Filter by branch
    if (req.user.role !== 'director') {
        match.branch = req.user.branch;
    } else if (branch) {
        match.branch = branch;
    }

    // Filter by produce type
    if (produceType) {
        match.produceType = produceType;
    }

    // Overall inventory stats
    const overallStats = await Inventory.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                totalItems: { $sum: 1 },
                totalQuantity: { $sum: '$availableQuantity' },
                totalValue: { $sum: '$totalValue' },
                totalSold: { $sum: '$soldQuantity' }
            }
        }
    ]);

    // Inventory by type
    const inventoryByType = await Inventory.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$produceType',
                count: { $sum: 1 },
                totalQuantity: { $sum: '$availableQuantity' },
                totalValue: { $sum: '$totalValue' }
            }
        },
        { $sort: { totalValue: -1 } }
    ]);

    // Inventory by status
    const inventoryByStatus = await Inventory.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                totalQuantity: { $sum: '$availableQuantity' }
            }
        }
    ]);

    // Low stock items
    const lowStockItems = await Inventory.find({
        ...match,
        $or: [
            { status: 'low-stock' },
            { status: 'critical' },
            { status: 'out-of-stock' }
        ]
    })
        .populate('produce', 'produceName')
        .populate('branch', 'name code')
        .select('produceName produceType availableQuantity reorderLevel status')
        .sort('availableQuantity');

    // Stock turnover analysis
    const turnoverAnalysis = await Inventory.aggregate([
        { $match: match },
        {
            $project: {
                produceName: 1,
                produceType: 1,
                turnoverRate: {
                    $cond: {
                        if: { $eq: ['$initialQuantity', 0] },
                        then: 0,
                        else: {
                            $multiply: [
                                { $divide: ['$soldQuantity', '$initialQuantity'] },
                                100
                            ]
                        }
                    }
                },
                availableQuantity: 1
            }
        },
        { $sort: { turnoverRate: -1 } }
    ]);

    res.status(200).json({
        success: true,
        data: {
            overall: overallStats[0] || {
                totalItems: 0,
                totalQuantity: 0,
                totalValue: 0,
                totalSold: 0
            },
            inventoryByType,
            inventoryByStatus,
            lowStockItems,
            turnoverAnalysis
        }
    });
});

// @desc    Generate credit report
// @route   GET /api/reports/credit
// @access  Private
exports.getCreditReport = asyncHandler(async (req, res, next) => {
    const { dateFrom, dateTo, branch, status } = req.query;

    let match = {};

    // Filter by branch
    if (req.user.role !== 'director') {
        match.branch = req.user.branch;
    } else if (branch) {
        match.branch = branch;
    }

    // Filter by date range
    if (dateFrom || dateTo) {
        match.dispatchDate = {};
        if (dateFrom) {
            match.dispatchDate.$gte = new Date(dateFrom);
        }
        if (dateTo) {
            match.dispatchDate.$lte = new Date(dateTo);
        }
    }

    // Filter by status
    if (status) {
        match.status = status;
    }

    // Overall credit stats
    const overallStats = await Credit.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                totalCredits: { $sum: 1 },
                totalAmountDue: { $sum: '$amountDue' },
                totalAmountPaid: { $sum: '$amountPaid' },
                totalBalance: { $sum: '$balance' }
            }
        }
    ]);

    // Credits by status
    const creditsByStatus = await Credit.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                totalAmount: { $sum: '$amountDue' },
                totalPaid: { $sum: '$amountPaid' },
                totalBalance: { $sum: '$balance' }
            }
        }
    ]);

    // Overdue credits
    const overdueCredits = await Credit.find({
        ...match,
        status: { $in: ['pending', 'partial', 'overdue'] },
        dueDate: { $lt: new Date() }
    })
        .populate('salesAgent', 'firstName lastName employeeId')
        .populate('branch', 'name code')
        .sort('dueDate')
        .limit(20);

    // Payment collection rate
    const collectionRate = overallStats[0]
        ? ((overallStats[0].totalAmountPaid / overallStats[0].totalAmountDue) * 100).toFixed(2)
        : 0;

    // Top debtors
    const topDebtors = await Credit.aggregate([
        { $match: { ...match, balance: { $gt: 0 } } },
        {
            $group: {
                _id: '$buyer.nationalId',
                buyerName: { $first: '$buyer.name' },
                totalDebt: { $sum: '$balance' },
                creditCount: { $sum: 1 }
            }
        },
        { $sort: { totalDebt: -1 } },
        { $limit: 10 }
    ]);

    // Monthly credit trend
    const monthlyCreditTrend = await Credit.aggregate([
        { $match: match },
        {
            $group: {
                _id: { $dateToString: { format: '%Y-%m', date: '$dispatchDate' } },
                count: { $sum: 1 },
                totalAmount: { $sum: '$amountDue' },
                totalCollected: { $sum: '$amountPaid' }
            }
        },
        { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
        success: true,
        data: {
            overall: overallStats[0] || {
                totalCredits: 0,
                totalAmountDue: 0,
                totalAmountPaid: 0,
                totalBalance: 0
            },
            collectionRate: parseFloat(collectionRate),
            creditsByStatus,
            overdueCredits,
            topDebtors,
            monthlyCreditTrend
        }
    });
});

// @desc    Generate performance report
// @route   GET /api/reports/performance
// @access  Private (Director, Manager)
exports.getPerformanceReport = asyncHandler(async (req, res, next) => {
    const { dateFrom, dateTo, branch } = req.query;

    let match = {};

    // Filter by branch
    if (req.user.role !== 'director') {
        match.branch = req.user.branch;
    } else if (branch) {
        match.branch = branch;
    }

    // Filter by date range
    if (dateFrom || dateTo) {
        match.saleDate = {};
        if (dateFrom) {
            match.saleDate.$gte = new Date(dateFrom);
        }
        if (dateTo) {
            match.saleDate.$lte = new Date(dateTo);
        }
    }

    // Sales performance by agent
    const agentPerformance = await Sale.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$salesAgent',
                totalSales: { $sum: 1 },
                totalRevenue: { $sum: '$totalAmount' },
                totalProfit: { $sum: '$profit' },
                avgSaleValue: { $avg: '$totalAmount' }
            }
        },
        { $sort: { totalRevenue: -1 } },
        {
            $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'agent'
            }
        },
        { $unwind: '$agent' },
        {
            $project: {
                agentName: { $concat: ['$agent.firstName', ' ', '$agent.lastName'] },
                employeeId: '$agent.employeeId',
                role: '$agent.role',
                totalSales: 1,
                totalRevenue: 1,
                totalProfit: 1,
                avgSaleValue: 1
            }
        }
    ]);

    // Branch performance comparison (Director only)
    let branchComparison = null;
    if (req.user.role === 'director') {
        branchComparison = await Sale.aggregate([
            { $match: { saleDate: match.saleDate } },
            {
                $group: {
                    _id: '$branch',
                    totalSales: { $sum: 1 },
                    totalRevenue: { $sum: '$totalAmount' },
                    totalProfit: { $sum: '$profit' }
                }
            },
            { $sort: { totalRevenue: -1 } },
            {
                $lookup: {
                    from: 'branches',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'branch'
                }
            },
            { $unwind: '$branch' },
            {
                $project: {
                    branchName: '$branch.name',
                    branchCode: '$branch.code',
                    totalSales: 1,
                    totalRevenue: 1,
                    totalProfit: 1
                }
            }
        ]);
    }

    // Product performance
    const productPerformance = await Sale.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$produceType',
                totalSales: { $sum: 1 },
                totalQuantity: { $sum: '$quantity' },
                totalRevenue: { $sum: '$totalAmount' },
                totalProfit: { $sum: '$profit' }
            }
        },
        { $sort: { totalRevenue: -1 } }
    ]);

    res.status(200).json({
        success: true,
        data: {
            agentPerformance,
            branchComparison,
            productPerformance
        }
    });
});

// @desc    Export report (placeholder for future PDF/Excel export)
// @route   POST /api/reports/export
// @access  Private
exports.exportReport = asyncHandler(async (req, res, next) => {
    const { reportType, format, filters } = req.body;

    // This is a placeholder for future implementation
    // In production, you would generate PDF or Excel files here

    res.status(200).json({
        success: true,
        message: `Export ${reportType} report as ${format}`,
        data: {
            reportType,
            format,
            filters,
            note: 'Export functionality will be implemented with PDF/Excel generation libraries'
        }
    });
});