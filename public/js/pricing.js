// ====================================
// PRICING MANAGEMENT
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Check authentication
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token || !user) {
        window.location.href = '/html/login.html';
        return;
    }

    // STRICT ROLE CHECK - Only allow manager and director
    if (!RBAC.canPerformAction('update-pricing')) {
        alert('Access denied. Only Managers and Directors can manage pricing.');
        RBAC.redirectToDashboard(user.role);
        return;
    }

    const pricingCardsGrid = document.getElementById('pricingCardsGrid');
    const branchFilter = document.getElementById('branchFilter');

    // Stats elements
    const avgProfitMarginStat = document.getElementById('avgProfitMargin');
    const expectedRevenueStat = document.getElementById('expectedRevenue');
    const productsCountStat = document.getElementById('productsCount');
    const pricingStatusStat = document.getElementById('pricingStatus');

    const showNotification = (message, type = 'success') => {
        const notification = document.createElement('div');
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
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => notification.remove(), 3000);
    };

    // Get produce icon color (rotating colors)
    const getProduceColor = (index) => {
        const colors = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444'];
        return colors[index % colors.length];
    };

    // Load pricing data
    const loadPricing = async () => {
        try {
            // Show loading state
            if (pricingCardsGrid) {
                pricingCardsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 3rem;">
                        <svg class="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite;">
                            <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                            <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                        </svg>
                        <p style="margin-top: 1rem; color: #6b7280;">Loading pricing...</p>
                    </div>
                `;
            }

            // Add spinner animation
            if (!document.querySelector('#spinner-style')) {
                const style = document.createElement('style');
                style.id = 'spinner-style';
                style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
                document.head.appendChild(style);
            }

            const branchParam = user.role === 'director' && branchFilter?.value 
                ? `?branch=${branchFilter.value}` 
                : '';

            const response = await fetch(`/api/inventory${branchParam}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const data = await response.json();
            console.log('Pricing data:', data);

            if (!response.ok) {
                throw new Error(data.error || 'Failed to load pricing');
            }

            const inventory = data.data || [];

            // Calculate stats
            if (inventory.length > 0) {
                const totalProfit = inventory.reduce((sum, item) => {
                    const profit = item.sellingPrice - item.costPrice;
                    return sum + (profit / item.costPrice * 100);
                }, 0);
                const avgMargin = totalProfit / inventory.length;

                const totalRevenue = inventory.reduce((sum, item) => {
                    return sum + (item.sellingPrice * item.availableQuantity);
                }, 0);

                if (avgProfitMarginStat) {
                    avgProfitMarginStat.textContent = `${avgMargin.toFixed(2)}%`;
                }
                if (expectedRevenueStat) {
                    expectedRevenueStat.textContent = `UGX ${totalRevenue.toLocaleString()}`;
                }
                if (productsCountStat) {
                    productsCountStat.textContent = inventory.length;
                }
                if (pricingStatusStat) {
                    pricingStatusStat.textContent = 'Active';
                }
            }

            renderPricing(inventory);

        } catch (error) {
            console.error('Error loading pricing:', error);
            showNotification(error.message || 'Failed to load pricing', 'error');
            
            if (pricingCardsGrid) {
                pricingCardsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 3rem;">
                        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="8" x2="12" y2="12"></line>
                            <line x1="12" y1="16" x2="12.01" y2="16"></line>
                        </svg>
                        <p style="color: #9ca3af;">Failed to load pricing</p>
                        <button onclick="location.reload()" style="margin-top: 1rem; padding: 0.5rem 1rem; background: #10b981; color: white; border: none; border-radius: 0.5rem; cursor: pointer;">Retry</button>
                    </div>
                `;
            }
        }
    };

    // Render pricing cards
    const renderPricing = (inventory) => {
        if (!pricingCardsGrid) return;

        if (inventory.length === 0) {
            pricingCardsGrid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 3rem;">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                        <line x1="12" y1="1" x2="12" y2="23"></line>
                        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                    </svg>
                    <h3 style="color: #1f2937; margin-bottom: 0.5rem;">No Pricing Data</h3>
                    <p style="color: #6b7280; margin-bottom: 1.5rem;">Add produce to manage pricing.</p>
                    <a href="/html/add-produce.html" style="display: inline-block; padding: 0.75rem 1.5rem; background: #10b981; color: white; text-decoration: none; border-radius: 0.5rem; font-weight: 600;">Add Produce</a>
                </div>
            `;
            return;
        }

        pricingCardsGrid.innerHTML = inventory.map((item, index) => {
            const produceColor = getProduceColor(index);
            const profit = item.sellingPrice - item.costPrice;
            const profitMargin = ((profit / item.costPrice) * 100).toFixed(2);
            const expectedProfit = profit * item.availableQuantity;

            return `
                <div class="pricing-card" style="background: white; border-radius: 0.5rem; padding: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                    <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                        <div style="width: 48px; height: 48px; background: ${produceColor}; border-radius: 0.5rem; display: flex; align-items: center; justify-content: center;">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                            </svg>
                        </div>
                        <button onclick="window.updatePrice('${item._id}')" style="padding: 0.5rem 1rem; background: #f3f4f6; color: #1f2937; border: none; border-radius: 0.5rem; font-size: 0.875rem; cursor: pointer; font-weight: 600;">
                            Update Price
                        </button>
                    </div>
                    <h3 style="font-size: 1.125rem; font-weight: 600; color: #1f2937; margin-bottom: 0.25rem;">${item.produceName}</h3>
                    <p style="color: #6b7280; font-size: 0.875rem; margin-bottom: 1.5rem;">${item.produceType}</p>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem;">
                        <div>
                            <p style="font-size: 0.75rem; color: #6b7280; margin-bottom: 0.25rem;">Cost Price</p>
                            <p style="font-size: 1rem; font-weight: 600; color: #1f2937;">UGX ${item.costPrice.toLocaleString()}/kg</p>
                        </div>
                        <div>
                            <p style="font-size: 0.75rem; color: #6b7280; margin-bottom: 0.25rem;">Selling Price</p>
                            <p style="font-size: 1rem; font-weight: 600; color: #10b981;">UGX ${item.sellingPrice.toLocaleString()}/kg</p>
                        </div>
                    </div>
                    
                    <div style="padding: 1rem; background: #f9fafb; border-radius: 0.5rem;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                            <span style="font-size: 0.875rem; color: #6b7280;">Profit per kg</span>
                            <span style="font-weight: 600; color: #10b981;">UGX ${profit.toLocaleString()}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                            <span style="font-size: 0.875rem; color: #6b7280;">Profit Margin</span>
                            <span style="font-weight: 600; color: #10b981;">${profitMargin}%</span>
                        </div>
                        <div style="display: flex; justify-content: space-between;">
                            <span style="font-size: 0.875rem; color: #6b7280;">Expected Profit</span>
                            <span style="font-weight: 600; color: #10b981;">UGX ${expectedProfit.toLocaleString()}</span>
                        </div>
                    </div>
                    
                    <button onclick="window.viewPriceHistory('${item._id}')" style="width: 100%; margin-top: 1rem; padding: 0.75rem; background: white; color: #10b981; border: 1px solid #10b981; border-radius: 0.5rem; font-weight: 600; cursor: pointer;">
                        View Price History
                    </button>
                </div>
            `;
        }).join('');
    };

    // Event listeners
    branchFilter?.addEventListener('change', loadPricing);

    // Logout functionality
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
    loadPricing();
});

// Global functions for pricing actions
window.viewPriceHistory = (id) => {
    console.log('View price history:', id);
    alert('Price history feature coming soon');
};

window.updatePrice = (id) => {
    console.log('Update price:', id);
    const newPrice = prompt('Enter new selling price per kg (UGX):');
    if (newPrice && !isNaN(newPrice) && parseFloat(newPrice) > 0) {
        alert('Price update feature coming soon. New price: UGX ' + parseFloat(newPrice).toLocaleString());
    }
};