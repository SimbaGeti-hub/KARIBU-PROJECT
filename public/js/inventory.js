// ====================================
// CURRENT INVENTORY
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Filter inputs
    const branchFilter = document.getElementById('branchFilter');
    const refreshInventory = document.getElementById('refreshInventory');
    const searchInventory = document.getElementById('searchInventory');
    const exportInventory = document.getElementById('exportInventory');

    // Stats elements
    const totalStock = document.getElementById('totalStock');
    const produceTypes = document.getElementById('produceTypes');
    const totalValue = document.getElementById('totalValue');
    const lowStockCount = document.getElementById('lowStockCount');
    const outOfStockCount = document.getElementById('outOfStockCount');

    let allInventory = [];
    let filteredInventory = [];

    const showNotification = (message, type = 'success') => {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 1.5rem;
            background: ${type === 'success' ? '#10b981' : '#ef4444'};
            color: white;
            border-radius: 0.5rem;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
            z-index: 9999;
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    };

    // Load inventory data
    const loadInventory = async (filters = {}) => {
        const inventoryGrid = document.getElementById('inventoryGrid');
        const inventoryTableBody = document.getElementById('inventoryTableBody');
        
        if (!inventoryGrid && !inventoryTableBody) return;

        try {
            // Show loading state
            if (inventoryGrid) {
                inventoryGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 3rem;">
                        <svg class="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin: 0 auto; animation: spin 1s linear infinite;">
                            <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                            <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                        </svg>
                        <p style="margin-top: 1rem; color: #6b7280;">Loading inventory...</p>
                    </div>
                `;
            }

            // This will be replaced with actual API call
            await new Promise(resolve => setTimeout(resolve, 800));

            // Mock data for demonstration
            allInventory = [];
            filteredInventory = applyFilters(allInventory, filters);

            if (filteredInventory.length === 0) {
                if (inventoryGrid) {
                    inventoryGrid.innerHTML = `
                        <div class="empty-state" style="grid-column: 1 / -1;">
                            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                            </svg>
                            <h3 style="text-align: center; margin-bottom: 0.5rem; color: #6b7280;">No Inventory Items</h3>
                            <p style="text-align: center; color: #9ca3af; margin-bottom: 1.5rem;">Start by adding produce to your inventory</p>
                            <div style="text-align: center;">
                                <button class="btn btn-primary" onclick="window.location.href='add-produce.html'">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <line x1="12" y1="5" x2="12" y2="19"></line>
                                        <line x1="5" y1="12" x2="19" y2="12"></line>
                                    </svg>
                                    Add Produce
                                </button>
                            </div>
                        </div>
                    `;
                }

                if (inventoryTableBody) {
                    inventoryTableBody.innerHTML = `
                        <tr class="empty-state-row">
                            <td colspan="10" style="text-align: center; padding: 2rem;">
                                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                                </svg>
                                <p style="color: #9ca3af;">No inventory data available</p>
                            </td>
                        </tr>
                    `;
                }
            } else {
                renderInventoryCards(filteredInventory);
                renderInventoryTable(filteredInventory);
            }

            updateInventoryStats(filteredInventory);

        } catch (error) {
            console.error('Error loading inventory:', error);
            showNotification('Failed to load inventory', 'error');
        }
    };

    // Apply filters
    const applyFilters = (inventory, filters) => {
        return inventory.filter(item => {
            if (filters.branch && item.branch !== filters.branch) return false;
            if (filters.search) {
                const searchTerm = filters.search.toLowerCase();
                return item.produceName.toLowerCase().includes(searchTerm) ||
                       item.produceType.toLowerCase().includes(searchTerm);
            }
            return true;
        });
    };

    // Render inventory cards
    const renderInventoryCards = (inventory) => {
        const inventoryGrid = document.getElementById('inventoryGrid');
        if (!inventoryGrid) return;

        inventoryGrid.innerHTML = inventory.map((item, index) => {
            const iconColors = ['green', 'blue', 'orange', 'purple', 'red'];
            const iconColor = iconColors[index % iconColors.length];
            
            const stockPercentage = (item.availableQty / item.reorderLevel) * 100;
            let stockStatus = 'success';
            let stockStatusText = 'In Stock';
            
            if (stockPercentage <= 0) {
                stockStatus = 'danger';
                stockStatusText = 'Out of Stock';
            } else if (stockPercentage <= 50) {
                stockStatus = 'danger';
                stockStatusText = 'Critical';
            } else if (stockPercentage <= 100) {
                stockStatus = 'warning';
                stockStatusText = 'Low Stock';
            }

            return `
                <div class="inventory-card ${stockPercentage <= 100 ? (stockPercentage <= 50 ? 'critical-stock' : 'low-stock') : ''}">
                    <div class="inventory-header">
                        <div class="produce-icon ${iconColor}">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                            </svg>
                        </div>
                        <span class="stock-status ${stockStatus}">${stockStatusText}</span>
                    </div>
                    <h4 class="produce-name">${item.produceName}</h4>
                    <div class="stock-info-grid">
                        <div class="info-item">
                            <span class="info-label">Type</span>
                            <span class="info-value">${item.produceType}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Available</span>
                            <span class="info-value">${item.availableQty.toLocaleString()} kg</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Price/kg</span>
                            <span class="info-value">UGX ${item.sellingPrice.toLocaleString()}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Total Value</span>
                            <span class="info-value">UGX ${(item.availableQty * item.sellingPrice).toLocaleString()}</span>
                        </div>
                    </div>
                    <div class="stock-bar ${stockStatus}">
                        <div class="stock-level" style="width: ${Math.min(stockPercentage, 100)}%"></div>
                    </div>
                    <span class="stock-percentage">${Math.round(stockPercentage)}% of reorder level</span>
                    <div class="card-footer">
                        <button class="btn-action secondary" onclick="viewInventoryDetails('${item.id}')">
                            View Details
                        </button>
                        <button class="btn-action primary" onclick="updateStock('${item.id}')">
                            Update Stock
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    };

    // Render inventory table
    const renderInventoryTable = (inventory) => {
        const tableBody = document.getElementById('inventoryTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = inventory.map(item => {
            const stockPercentage = (item.availableQty / item.reorderLevel) * 100;
            let stockStatus = 'success';
            let stockStatusText = 'In Stock';
            
            if (stockPercentage <= 0) {
                stockStatus = 'danger';
                stockStatusText = 'Out of Stock';
            } else if (stockPercentage <= 50) {
                stockStatus = 'danger';
                stockStatusText = 'Critical';
            } else if (stockPercentage <= 100) {
                stockStatus = 'warning';
                stockStatusText = 'Low Stock';
            }

            return `
                <tr>
                    <td>${item.produceName}</td>
                    <td>${item.produceType}</td>
                    <td>${item.availableQty.toLocaleString()}</td>
                    <td>${item.reorderLevel.toLocaleString()}</td>
                    <td>UGX ${item.costPrice.toLocaleString()}</td>
                    <td>UGX ${item.sellingPrice.toLocaleString()}</td>
                    <td>UGX ${(item.availableQty * item.sellingPrice).toLocaleString()}</td>
                    <td>${item.lastUpdated}</td>
                    <td><span class="status-badge ${stockStatus}">${stockStatusText}</span></td>
                    <td>
                        <button class="btn-action" onclick="editInventory('${item.id}')" title="Edit">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    };

    // Update inventory stats
    const updateInventoryStats = (inventory) => {
        const totalStockQty = inventory.reduce((sum, item) => sum + item.availableQty, 0);
        const uniqueTypes = [...new Set(inventory.map(item => item.produceType))].length;
        const totalVal = inventory.reduce((sum, item) => sum + (item.availableQty * item.sellingPrice), 0);
        const lowStock = inventory.filter(item => {
            const percentage = (item.availableQty / item.reorderLevel) * 100;
            return percentage > 0 && percentage <= 100;
        }).length;
        const outOfStock = inventory.filter(item => item.availableQty === 0).length;

        totalStock.textContent = `${totalStockQty.toLocaleString()} kg`;
        produceTypes.textContent = `${uniqueTypes} produce types`;
        totalValue.textContent = `UGX ${totalVal.toLocaleString()}`;
        lowStockCount.textContent = lowStock;
        outOfStockCount.textContent = outOfStock;
    };

    // Event listeners
    branchFilter?.addEventListener('change', () => {
        const filters = { branch: branchFilter.value };
        loadInventory(filters);
    });

    refreshInventory?.addEventListener('click', () => {
        showNotification('Refreshing inventory...', 'success');
        loadInventory();
    });

    searchInventory?.addEventListener('input', debounce(() => {
        const filters = { search: searchInventory.value.trim() };
        loadInventory(filters);
    }, 500));

    exportInventory?.addEventListener('click', () => {
        if (filteredInventory.length === 0) {
            showNotification('No inventory data to export', 'error');
            return;
        }
        showNotification('Exporting inventory data...', 'success');
        console.log('Exporting inventory:', filteredInventory);
    });

    // Debounce function
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Initial load
    loadInventory();
});

// Global functions
function viewInventoryDetails(id) {
    console.log('View inventory details:', id);
}

function updateStock(id) {
    console.log('Update stock:', id);
}

function editInventory(id) {
    console.log('Edit inventory:', id);
}