// ====================================
// INVENTORY MANAGEMENT
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token || !user) {
        window.location.href = '/html/login.html';
        return;
    }

    const inventoryCardsGrid = document.getElementById('inventoryCardsGrid');
    const inventoryTableBody = document.getElementById('inventoryTableBody');
    const branchFilter = document.getElementById('branchFilter');
    const searchInput = document.getElementById('searchInput');
    const refreshBtn = document.getElementById('refreshBtn');
    const exportBtn = document.getElementById('exportBtn');

    // Stats elements
    const totalStockStat = document.getElementById('totalStock');
    const produceTypesStat = document.getElementById('produceTypes');
    const inventoryValueStat = document.getElementById('inventoryValue');
    const lowStockStat = document.getElementById('lowStock');
    const outOfStockStat = document.getElementById('outOfStock');

    let allInventory = [];
    let filteredInventory = [];

    const showNotification = (message, type = 'success') => {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed; top: 20px; right: 20px;
            padding: 1rem 1.5rem;
            background: ${type === 'success' ? '#10b981' : '#ef4444'};
            color: white; border-radius: 0.5rem;
            box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); z-index: 9999;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);
    };

    const debounce = (func, wait) => {
        let timeout;
        return function (...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func(...args), wait);
        };
    };

    const getStockStatus = (item) => {
        if (item.availableQuantity === 0) return 'out-of-stock';
        const percentage = (item.availableQuantity / item.reorderLevel) * 100;
        if (percentage < 50) return 'critical';
        if (percentage <= 100) return 'low-stock';
        return 'in-stock';
    };

    const getStatusLabel = (status) => ({
        'in-stock': 'In Stock',
        'low-stock': 'Low Stock',
        'critical': 'Critical',
        'out-of-stock': 'Out of Stock'
    }[status] || status);

    const getStatusColor = (status) => ({
        'in-stock': '#10b981',
        'low-stock': '#f59e0b',
        'critical': '#ef4444',
        'out-of-stock': '#6b7280'
    }[status] || '#6b7280');

    const getProduceColor = (index) => {
        const colors = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444'];
        return colors[index % colors.length];
    };

    // Get branch display name from a populated branch field
    const getBranchName = (item) => {
        if (item.branch && typeof item.branch === 'object' && item.branch.name) {
            return item.branch.name;
        }
        return 'Unknown Branch';
    };

    // Load inventory data
    const loadInventory = async () => {
        try {
            if (inventoryCardsGrid) {
                inventoryCardsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 3rem;">
                        <p style="color: #6b7280;">Loading inventory...</p>
                    </div>`;
            }

            if (!document.querySelector('#spinner-style')) {
                const style = document.createElement('style');
                style.id = 'spinner-style';
                style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
                document.head.appendChild(style);
            }

            // Directors can filter by branch; others always get their own branch from the backend
            const branchParam = user.role === 'director' && branchFilter?.value
                ? `?branch=${branchFilter.value}`
                : '';

            const response = await fetch(`/api/inventory${branchParam}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            const data = await response.json();
            console.log('Inventory data:', data);

            if (!response.ok) throw new Error(data.error || 'Failed to load inventory');

            allInventory = data.data || [];
            filteredInventory = [...allInventory];

            await loadStats();
            renderInventory();

        } catch (error) {
            console.error('Error loading inventory:', error);
            showNotification(error.message || 'Failed to load inventory', 'error');

            if (inventoryCardsGrid) {
                inventoryCardsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 3rem;">
                        <p style="color: #9ca3af;">Failed to load inventory</p>
                        <button onclick="location.reload()" style="margin-top: 1rem; padding: 0.5rem 1rem; background: #10b981; color: white; border: none; border-radius: 0.5rem; cursor: pointer;">Retry</button>
                    </div>`;
            }
        }
    };

    // Load stats
    const loadStats = async () => {
        try {
            const branchParam = user.role === 'director' && branchFilter?.value
                ? `?branch=${branchFilter.value}`
                : '';

            const response = await fetch(`/api/inventory/stats${branchParam}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            const data = await response.json();

            if (data.success && data.data) {
                const stats = data.data.overall || {};
                const byStatus = data.data.byStatus || [];

                if (totalStockStat) totalStockStat.textContent = `${(stats.totalQuantity || 0).toLocaleString()} kg`;
                if (produceTypesStat) produceTypesStat.textContent = stats.totalItems || 0;
                if (inventoryValueStat) inventoryValueStat.textContent = `UGX ${(stats.totalValue || 0).toLocaleString()}`;

                const lowStock = byStatus.find(s => s._id === 'low-stock' || s._id === 'critical');
                const outOfStock = byStatus.find(s => s._id === 'out-of-stock');

                if (lowStockStat) lowStockStat.textContent = lowStock?.count || 0;
                if (outOfStockStat) outOfStockStat.textContent = outOfStock?.count || 0;
            }
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    };

    const renderInventory = () => {
        if (filteredInventory.length === 0) {
            renderEmptyState();
            return;
        }
        renderInventoryCards();
        renderInventoryTable();
    };

    const renderEmptyState = () => {
        const emptyHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 3rem;">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                </svg>
                <h3 style="color: #1f2937; margin-bottom: 0.5rem;">No Inventory Items</h3>
                <p style="color: #6b7280; margin-bottom: 1.5rem;">Get started by adding your first produce to inventory.</p>
                <a href="/html/add-produce.html" style="display: inline-block; padding: 0.75rem 1.5rem; background: #10b981; color: white; text-decoration: none; border-radius: 0.5rem; font-weight: 600;">Add Produce</a>
            </div>`;

        if (inventoryCardsGrid) inventoryCardsGrid.innerHTML = emptyHTML;
        if (inventoryTableBody) {
            inventoryTableBody.innerHTML = `
                <tr><td colspan="9" style="text-align: center; padding: 2rem; color: #9ca3af;">No inventory items to display</td></tr>`;
        }
    };

    // Render inventory cards — now includes branch badge
    const renderInventoryCards = () => {
        if (!inventoryCardsGrid) return;

        inventoryCardsGrid.innerHTML = filteredInventory.map((item, index) => {
            const status = getStockStatus(item);
            const statusColor = getStatusColor(status);
            const produceColor = getProduceColor(index);
            const stockPercentage = Math.min(
                item.reorderLevel > 0 ? (item.availableQuantity / item.reorderLevel) * 100 : 0,
                100
            );
            const branchName = getBranchName(item);

            return `
                <div class="inventory-card" style="background: white; border-radius: 0.5rem; padding: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                    <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                        <div style="width: 48px; height: 48px; background: ${produceColor}; border-radius: 0.5rem; display: flex; align-items: center; justify-content: center;">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                            </svg>
                        </div>
                        <span style="padding: 0.25rem 0.75rem; background: ${statusColor}20; color: ${statusColor}; border-radius: 1rem; font-size: 0.75rem; font-weight: 600;">
                            ${getStatusLabel(status)}
                        </span>
                    </div>

                    <h3 style="font-size: 1.125rem; font-weight: 600; color: #1f2937; margin-bottom: 0.25rem;">${item.produceName}</h3>
                    <p style="color: #6b7280; font-size: 0.875rem; margin-bottom: 0.5rem;">${item.produceType}</p>

                    <!-- Branch badge -->
                    <div style="display: inline-flex; align-items: center; gap: 0.25rem; background: #eff6ff; color: #2563eb; padding: 0.2rem 0.6rem; border-radius: 1rem; font-size: 0.72rem; font-weight: 600; margin-bottom: 1rem;">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                            <circle cx="12" cy="10" r="3"></circle>
                        </svg>
                        ${branchName}
                    </div>

                    <div style="margin-bottom: 1rem;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.25rem;">
                            <span style="font-size: 0.75rem; color: #6b7280;">Stock Level</span>
                            <span style="font-size: 0.75rem; font-weight: 600; color: #1f2937;">${stockPercentage.toFixed(0)}%</span>
                        </div>
                        <div style="width: 100%; height: 8px; background: #e5e7eb; border-radius: 1rem; overflow: hidden;">
                            <div style="width: ${stockPercentage}%; height: 100%; background: ${statusColor}; transition: width 0.3s;"></div>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; padding-top: 1rem; border-top: 1px solid #e5e7eb;">
                        <div>
                            <p style="font-size: 0.75rem; color: #6b7280; margin-bottom: 0.25rem;">Available</p>
                            <p style="font-size: 1rem; font-weight: 600; color: #1f2937;">${item.availableQuantity.toLocaleString()} kg</p>
                        </div>
                        <div>
                            <p style="font-size: 0.75rem; color: #6b7280; margin-bottom: 0.25rem;">Price/kg</p>
                            <p style="font-size: 1rem; font-weight: 600; color: #10b981;">UGX ${item.sellingPrice.toLocaleString()}</p>
                        </div>
                    </div>
                </div>`;
        }).join('');
    };

    // Render inventory table — includes Branch column + Delete for manager/director
    const renderInventoryTable = () => {
        if (!inventoryTableBody) return;

        const canDelete = user.role === 'manager' || user.role === 'director';

        inventoryTableBody.innerHTML = filteredInventory.map(item => {
            const status = getStockStatus(item);
            const statusColor = getStatusColor(status);
            const branchName = getBranchName(item);

            return `
                <tr>
                    <td><strong>${item.produceName}</strong></td>
                    <td>${item.produceType}</td>
                    <td>
                        <span style="display: inline-flex; align-items: center; gap: 0.25rem; background: #eff6ff; color: #2563eb; padding: 0.2rem 0.6rem; border-radius: 1rem; font-size: 0.75rem; font-weight: 600;">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                <circle cx="12" cy="10" r="3"></circle>
                            </svg>
                            ${branchName}
                        </span>
                    </td>
                    <td>${item.availableQuantity.toLocaleString()} kg</td>
                    <td>${item.initialQuantity.toLocaleString()} kg</td>
                    <td>${item.soldQuantity.toLocaleString()} kg</td>
                    <td>UGX ${item.costPrice.toLocaleString()}</td>
                    <td>UGX ${item.sellingPrice.toLocaleString()}</td>
                    <td>
                        <span style="padding: 0.25rem 0.75rem; background: ${statusColor}20; color: ${statusColor}; border-radius: 1rem; font-size: 0.75rem; font-weight: 600; display: inline-block;">
                            ${getStatusLabel(status)}
                        </span>
                    </td>
                    ${canDelete ? `<td>
                        <button onclick="deleteInventoryItem('${item._id}', '${item.produceName}')"
                            style="padding:0.25rem 0.6rem;background:#ef444420;color:#ef4444;border:1px solid #ef4444;border-radius:0.375rem;font-size:0.75rem;cursor:pointer;font-weight:600;">
                            Delete
                        </button>
                    </td>` : '<td></td>'}
                </tr>`;
        }).join('');
    };

    // Filter inventory
    const filterInventory = () => {
        const searchTerm = searchInput?.value.toLowerCase() || '';

        filteredInventory = allInventory.filter(item => {
            return !searchTerm ||
                item.produceName.toLowerCase().includes(searchTerm) ||
                item.produceType.toLowerCase().includes(searchTerm) ||
                getBranchName(item).toLowerCase().includes(searchTerm);
        });

        renderInventory();
    };

    // Event listeners
    searchInput?.addEventListener('input', debounce(filterInventory, 500));
    branchFilter?.addEventListener('change', loadInventory);
    refreshBtn?.addEventListener('click', () => {
        showNotification('Refreshing inventory...', 'success');
        loadInventory();
    });
    exportBtn?.addEventListener('click', () => {
        showNotification('Export functionality coming soon', 'success');
    });

    // Logout
    const logoutLinks = document.querySelectorAll('.logout, a[href*="login.html"]');
    logoutLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            if (link.classList.contains('logout') || confirm('Are you sure you want to logout?')) {
                e.preventDefault();
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/html/login.html';
            }
        });
    });

    // Initial load
    loadInventory();
});

window.viewInventoryDetails = (id) => alert('Inventory details view coming soon');
window.updateStock = (id) => alert('Stock update functionality coming soon');
window.editInventory = (id) => alert('Edit inventory functionality coming soon');

window.deleteInventoryItem = async (id, name) => {
    if (!confirm(`Permanently delete "${name}" from inventory?\n\nThis will also delete the produce record. This cannot be undone.`)) return;
    const token = localStorage.getItem('token');
    try {
        const res  = await fetch(`/api/inventory/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to delete');
        // Remove from arrays and re-render without full reload
        const user = JSON.parse(localStorage.getItem('user') || 'null');
        location.reload();
    } catch (err) {
        alert('Error: ' + err.message);
    }
};