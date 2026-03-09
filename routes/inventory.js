const express = require('express');
const {
    getCurrentInventory, getInventoryByBranch, getLowStockItems,
    updateInventory, deleteInventory, updatePrice,
    getInventoryStats, getInventoryMovements
} = require('../controllers/inventoryController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/low-stock', getLowStockItems);
router.get('/stats',     getInventoryStats);
router.get('/branch/:branchId', authorize('director'), getInventoryByBranch);

router.route('/').get(getCurrentInventory);

router.route('/:id')
    .put(authorize('manager', 'director'), updateInventory)
    .delete(authorize('manager', 'director'), deleteInventory);

router.put('/:id/price', authorize('manager', 'director'), updatePrice);
router.get('/:id/movements', getInventoryMovements);

module.exports = router;