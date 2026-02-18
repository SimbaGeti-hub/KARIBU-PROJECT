// ====================================
// PRICING MANAGEMENT
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Filter inputs
    const branchFilter = document.getElementById('branchFilter');

    // Stats elements
    const avgProfitMargin = document.getElementById('avgProfitMargin');
    const expectedRevenue = document.getElementById('expectedRevenue');
    const productsCount = document.getElementById('productsCount');
    const pricingStatus = document.getElementById('pricingStatus');

    let allPricingData = [];
    let filteredPricingData = [];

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

    // Load pricing data
    const loadPricingData = async (filters = {}) => {
        const pricingCards = document.getElementById('pricingCards');
        if (!pricingCards) return;

        try {
            // Show loading state
            pricingCards.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 3rem;">
                    <svg class="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin: 0 auto; animation: spin 1s linear infinite;">
                        <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                        <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                    </svg>
                    <p style="margin-top: 1rem; color: #6b7280;">Loading pricing data...</p>
                </div>
            `;

            // This will be replaced with actual API call
            await new Promise(resolve => setTimeout(resolve, 800));

            // Mock data for demonstration
            allPricingData = [];
            filteredPricingData = applyFilters(allPricingData, filters);

            if (filteredPricingData.length === 0) {
                pricingCards.innerHTML = `
                    <div class="empty-state" style="grid-column: 1 / -1;">
                        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                            <line x1="12" y1="1" x2="12" y2="23"></line>
                            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                        </svg>
                        <h3 style="text-align: center; margin-bottom: 0.5rem; color: #6b7280;">No Products Found</h3>
                        <p style="text-align: center; color: #9ca3af; margin-bottom: 1.5rem;">Add produce to start managing prices</p>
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
            } else {
                renderPricingCards(filteredPricingData);
            }

            updatePricingStats(filteredPricingData);

        } catch (error) {
            console.error('Error loading pricing data:', error);
            showNotification('Failed to load pricing data', 'error');
        }
    };

    // Apply filters
    const applyFilters = (data, filters) => {
        return data.filter(item => {
            if (filters.branch && item.branch !== filters.branch) return false;
            return true;
        });
    };

    // Render pricing cards
    const renderPricingCards = (data) => {
        const pricingCards = document.getElementById('pricingCards');
        if (!pricingCards) return;

        pricingCards.innerHTML = data.map((item, index) => {
            const iconColors = ['green', 'blue', 'orange', 'purple'];
            const iconColor = iconColors[index % iconColors.length];
            
            const profitPerKg = item.sellingPrice - item.costPrice;
            const profitMargin = ((profitPerKg / item.costPrice) * 100).toFixed(2);
            const expectedProfit = (item.availableStock * profitPerKg).toFixed(2);

            return `
                <div class="pricing-card">
                    <div class="pricing-card-header">
                        <div class="produce-icon ${iconColor}">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                            </svg>
                        </div>
                        <div class="pricing-card-title">
                            <h4>${item.produceName}</h4>
                            <p style="font-size: 0.875rem; color: #6b7280;">${item.produceType}</p>
                        </div>
                    </div>
                    <div class="stock-info-grid">
                        <div class="info-item">
                            <span class="info-label">Cost Price</span>
                            <span class="info-value">UGX ${item.costPrice.toLocaleString()}/kg</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Selling Price</span>
                            <span class="info-value" style="color: #10b981;">UGX ${item.sellingPrice.toLocaleString()}/kg</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Profit Margin</span>
                            <span class="info-value" style="color: ${profitMargin > 0 ? '#10b981' : '#ef4444'};">${profitMargin}%</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Available Stock</span>
                            <span class="info-value">${item.availableStock.toLocaleString()} kg</span>
                        </div>
                    </div>
                    <div style="margin: 1rem 0; padding: 1rem; background: #f9fafb; border-radius: 0.5rem;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                            <span style="font-size: 0.875rem; color: #6b7280;">Expected Profit</span>
                            <span style="font-weight: 600; color: #10b981;">UGX ${parseFloat(expectedProfit).toLocaleString()}</span>
                        </div>
                        <div style="font-size: 0.75rem; color: #9ca3af;">If all stock is sold</div>
                    </div>
                    <div class="card-footer">
                        <button class="btn-action secondary" onclick="viewPriceHistory('${item.id}')">
                            Price History
                        </button>
                        <button class="btn-action primary" onclick="updatePrice('${item.id}')">
                            Update Price
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    };

    // Update pricing stats
    const updatePricingStats = (data) => {
        if (data.length === 0) {
            avgProfitMargin.textContent = '0%';
            expectedRevenue.textContent = 'UGX 0';
            productsCount.textContent = '0';
            pricingStatus.textContent = 'No products';
            return;
        }

        const totalMargin = data.reduce((sum, item) => {
            const margin = ((item.sellingPrice - item.costPrice) / item.costPrice) * 100;
            return sum + margin;
        }, 0);
        
        const avgMargin = (totalMargin / data.length).toFixed(2);
        
        const totalRevenue = data.reduce((sum, item) => {
            return sum + (item.availableStock * item.sellingPrice);
        }, 0);

        avgProfitMargin.textContent = `${avgMargin}%`;
        expectedRevenue.textContent = `UGX ${totalRevenue.toLocaleString()}`;
        productsCount.textContent = data.length;
        pricingStatus.textContent = 'All products priced';
    };

    // Event listeners
    branchFilter?.addEventListener('change', () => {
        const filters = { branch: branchFilter.value };
        loadPricingData(filters);
    });

    // Initial load
    loadPricingData();
});

// Global functions
function viewPriceHistory(id) {
    console.log('View price history for:', id);
    // This will show a modal with price history
}

function updatePrice(id) {
    console.log('Update price for:', id);
    // This will show a modal to update price
    const modal = createPriceUpdateModal(id);
    document.body.appendChild(modal);
}

function createPriceUpdateModal(productId) {
    const modal = document.createElement('div');
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
    `;

    modal.innerHTML = `
        <div style="background: white; border-radius: 1rem; padding: 2rem; max-width: 500px; width: 90%;">
            <h3 style="margin-bottom: 1.5rem;">Update Selling Price</h3>
            <div style="margin-bottom: 1.5rem;">
                <label style="display: block; margin-bottom: 0.5rem; font-weight: 500;">New Selling Price (UGX/kg) <span style="color: #ef4444;">*</span></label>
                <input type="number" id="newPrice" style="width: 100%; padding: 0.75rem; border: 1px solid #e5e7eb; border-radius: 0.5rem;" placeholder="Enter new price" min="0">
            </div>
            <div style="margin-bottom: 1.5rem;">
                <label style="display: block; margin-bottom: 0.5rem; font-weight: 500;">Reason for Change</label>
                <textarea id="priceChangeReason" style="width: 100%; padding: 0.75rem; border: 1px solid #e5e7eb; border-radius: 0.5rem; min-height: 80px;" placeholder="Optional reason for price change"></textarea>
            </div>
            <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                <button onclick="this.closest('[style*=fixed]').remove()" style="padding: 0.75rem 1.5rem; border: 1px solid #e5e7eb; border-radius: 0.5rem; background: white; cursor: pointer;">Cancel</button>
                <button onclick="savePriceUpdate('${productId}')" style="padding: 0.75rem 1.5rem; border: none; border-radius: 0.5rem; background: #10b981; color: white; cursor: pointer;">Update Price</button>
            </div>
        </div>
    `;

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });

    return modal;
}

function savePriceUpdate(productId) {
    const newPrice = document.getElementById('newPrice').value;
    const reason = document.getElementById('priceChangeReason').value;

    if (!newPrice || parseFloat(newPrice) <= 0) {
        alert('Please enter a valid price');
        return;
    }

    console.log('Saving price update:', { productId, newPrice, reason });
    
    // Close modal
    document.querySelector('[style*="fixed"]').remove();
    
    // Show success notification
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        background: #10b981;
        color: white;
        border-radius: 0.5rem;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
        z-index: 9999;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = 'Price updated successfully!';
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}