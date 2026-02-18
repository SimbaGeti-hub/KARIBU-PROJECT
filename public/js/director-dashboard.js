// ====================================
// DIRECTOR DASHBOARD
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    const overallStats = document.getElementById('overallStats');
    const branchComparison = document.getElementById('branchComparison');
    const revenueBreakdown = document.getElementById('revenueBreakdown');
    const topPerformers = document.getElementById('topPerformers');
    const recentTransactions = document.getElementById('recentTransactions');
    const dateRangeSelect = document.getElementById('dateRangeSelect');
    const notificationCount = document.getElementById('notificationCount');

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

    // Load dashboard data
    const loadDashboardData = async (dateRange = 'month') => {
        try {
            // Show loading state
            if (overallStats) {
                overallStats.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 2rem;">
                        <svg class="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin: 0 auto; animation: spin 1s linear infinite;">
                            <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                            <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                        </svg>
                        <p style="margin-top: 1rem; color: #6b7280;">Loading dashboard...</p>
                    </div>
                `;
            }

            // This will be replaced with actual API call
            await new Promise(resolve => setTimeout(resolve, 800));

            // Mock dashboard stats
            const dashboardStats = {
                totalRevenue: { value: 'UGX 0', label: 'Total Revenue', trend: '0% from last period', icon: 'dollar' },
                totalSales: { value: '0', label: 'Total Sales', trend: '0 transactions', icon: 'cart' },
                totalProfit: { value: 'UGX 0', label: 'Net Profit', trend: '0% margin', icon: 'trending' },
                activeCustomers: { value: '0', label: 'Active Customers', trend: '0 new this month', icon: 'users' }
            };

            // Mock branch data
            const branches = [];

            // Mock revenue breakdown
            const revenue = [];

            // Mock top performers
            const performers = [];

            // Mock transactions
            const transactions = [];

            renderStats(dashboardStats);
            renderBranchComparison(branches);
            renderRevenueBreakdown(revenue);
            renderTopPerformers(performers);
            renderRecentTransactions(transactions);
            updateNotificationCount(0);

        } catch (error) {
            console.error('Error loading dashboard:', error);
            showNotification('Failed to load dashboard data', 'error');
        }
    };

    // Render stats cards
    const renderStats = (stats) => {
        if (!overallStats) return;

        const iconMap = {
            dollar: `<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>`,
            cart: `<circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>`,
            trending: `<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline>`,
            users: `<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>`
        };

        const colorMap = {
            dollar: 'card-green',
            cart: 'card-blue',
            trending: 'card-purple',
            users: 'card-orange'
        };

        overallStats.innerHTML = Object.values(stats).map(stat => `
            <div class="stat-card ${colorMap[stat.icon]}">
                <div class="stat-icon">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        ${iconMap[stat.icon]}
                    </svg>
                </div>
                <div class="stat-content">
                    <span class="stat-label">${stat.label}</span>
                    <h3 class="stat-value">${stat.value}</h3>
                    <div class="stat-trend">
                        <span>${stat.trend}</span>
                    </div>
                </div>
            </div>
        `).join('');
    };

    // Render branch comparison
    const renderBranchComparison = (branches) => {
        if (!branchComparison) return;

        if (branches.length === 0) {
            branchComparison.innerHTML = `
                <div class="empty-state">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    </svg>
                    <p style="text-align: center; color: #9ca3af;">No branch data available</p>
                </div>
            `;
        }
    };

    // Render revenue breakdown
    const renderRevenueBreakdown = (revenue) => {
        if (!revenueBreakdown) return;

        if (revenue.length === 0) {
            revenueBreakdown.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                        <line x1="12" y1="1" x2="12" y2="23"></line>
                        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                    </svg>
                    <p style="text-align: center; color: #9ca3af;">No revenue data</p>
                </div>
            `;
        }
    };

    // Render top performers
    const renderTopPerformers = (performers) => {
        if (!topPerformers) return;

        if (performers.length === 0) {
            topPerformers.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="8.5" cy="7" r="4"></circle>
                        <polyline points="17 11 19 13 23 9"></polyline>
                    </svg>
                    <p style="text-align: center; color: #9ca3af;">No performance data</p>
                </div>
            `;
        }
    };

    // Render recent transactions
    const renderRecentTransactions = (transactions) => {
        if (!recentTransactions) return;

        if (transactions.length === 0) {
            recentTransactions.innerHTML = `
                <tr class="empty-state-row">
                    <td colspan="6" style="text-align: center; padding: 2rem;">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                            <circle cx="9" cy="21" r="1"></circle>
                            <circle cx="20" cy="21" r="1"></circle>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                        </svg>
                        <p style="color: #9ca3af;">No recent transactions</p>
                    </td>
                </tr>
            `;
        }
    };

    // Update notification count
    const updateNotificationCount = (count) => {
        if (notificationCount) {
            notificationCount.textContent = count;
        }
    };

    // Date range change
    dateRangeSelect?.addEventListener('change', () => {
        loadDashboardData(dateRangeSelect.value);
    });

    // Initial load
    loadDashboardData();

    // Refresh dashboard every 5 minutes
    setInterval(() => loadDashboardData(dateRangeSelect?.value || 'month'), 300000);
});