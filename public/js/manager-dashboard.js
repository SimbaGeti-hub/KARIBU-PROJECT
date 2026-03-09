// ====================================
// MANAGER DASHBOARD
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Check authentication and role
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token || !user) {
        window.location.href = '/html/login.html';
        return;
    }

    // STRICT ROLE CHECK - Only allow director and manager
    if (user.role !== 'manager' && user.role !== 'director') {
        alert('Access denied. Manager or Director access required.');
        RBAC.redirectToDashboard(user.role);
        return;
    }

    const statsGrid = document.getElementById('statsGrid');
    const stockAlerts = document.getElementById('stockAlerts');
    const recentTransactions = document.getElementById('recentTransactions');
    const userName = document.getElementById('userName');
    const userBranch = document.getElementById('userBranch');
    const welcomeUserName = document.getElementById('welcomeUserName');
    const notificationCount = document.getElementById('notificationCount');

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
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    };

    // API request helper
    const apiRequest = async (endpoint) => {
        try {
            const response = await fetch(`/api${endpoint}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.status === 401) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/html/login.html';
                return null;
            }

            const data = await response.json();
            return data;
        } catch (error) {
            console.error('API Error:', error);
            return null;
        }
    };

    // Load dashboard data
    const loadDashboardData = async () => {
        try {
            if (statsGrid) {
                statsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 2rem;">
                        <svg class="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite;">
                            <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                            <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                        </svg>
                        <p style="margin-top: 1rem; color: #6b7280;">Loading dashboard...</p>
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

            // Fetch all data in parallel
            const [salesData, inventoryData, creditData] = await Promise.all([
                apiRequest('/sales/stats'),
                apiRequest('/inventory/stats'),
                apiRequest('/credit/stats')
            ]);

            console.log('Dashboard Data:', { salesData, inventoryData, creditData });

            // Update user info
            updateUserInfo(user);

            // Calculate dashboard stats
            const dashboardStats = {
                totalSales: {
                    value: salesData?.data?.overall?.totalRevenue 
                        ? `UGX ${salesData.data.overall.totalRevenue.toLocaleString()}` 
                        : 'UGX 0',
                    label: 'Total Sales Today',
                    trend: salesData?.data?.overall?.totalSales 
                        ? `${salesData.data.overall.totalSales} transactions` 
                        : '0 transactions',
                    icon: 'dollar'
                },
                totalStock: {
                    value: inventoryData?.data?.overall?.totalQuantity 
                        ? `${inventoryData.data.overall.totalQuantity.toLocaleString()} kg` 
                        : '0 kg',
                    label: 'Total Stock',
                    trend: inventoryData?.data?.overall?.totalItems 
                        ? `${inventoryData.data.overall.totalItems} items` 
                        : '0 items',
                    icon: 'box'
                },
                lowStock: {
                    value: inventoryData?.data?.byStatus?.find(s => s._id === 'low-stock')?.count || '0',
                    label: 'Low Stock Alerts',
                    trend: 'Require attention',
                    icon: 'alert'
                },
                pendingCredit: {
                    value: creditData?.data?.overall?.totalBalance 
                        ? `UGX ${creditData.data.overall.totalBalance.toLocaleString()}` 
                        : 'UGX 0',
                    label: 'Pending Credit',
                    trend: creditData?.data?.overall?.totalCredits 
                        ? `${creditData.data.overall.totalCredits} pending payments` 
                        : '0 pending payments',
                    icon: 'credit'
                }
            };

            // Render stats
            renderStats(dashboardStats);

            // Load stock alerts
            const lowStockData = await apiRequest('/inventory/low-stock');
            renderStockAlerts(lowStockData?.data || []);

            // Load recent transactions
            const recentSalesData = await apiRequest('/sales?limit=5');
            renderRecentTransactions(recentSalesData?.data || []);

            // Update notification count
            updateNotificationCount(lowStockData?.data?.length || 0);

        } catch (error) {
            console.error('Error loading dashboard:', error);
            showNotification('Failed to load dashboard data', 'error');
        }
    };

    // Update user info
    const updateUserInfo = (userData) => {
        if (userName) userName.textContent = `${userData.firstName} ${userData.lastName}`;
        if (userBranch) userBranch.textContent = userData.branch?.name || 'All Branches';
        if (welcomeUserName) welcomeUserName.textContent = userData.firstName;
    };

    // Render stats cards
    const renderStats = (stats) => {
        if (!statsGrid) return;

        const iconMap = {
            dollar: `<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>`,
            box: `<rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>`,
            alert: `<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>`,
            credit: `<rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line>`
        };

        const colorMap = {
            dollar: 'card-green',
            box: 'card-blue',
            alert: 'card-orange',
            credit: 'card-purple'
        };

        statsGrid.innerHTML = Object.values(stats).map(stat => `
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

    // Render stock alerts
    const renderStockAlerts = (alerts) => {
        if (!stockAlerts) return;

        if (alerts.length === 0) {
            stockAlerts.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                        <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                    </svg>
                    <p style="text-align: center; color: #9ca3af;">No stock alerts</p>
                </div>
            `;
        } else {
            stockAlerts.innerHTML = alerts.slice(0, 5).map(item => {
                const alertType = item.status === 'critical' ? 'danger' : 'warning';
                return `
                    <div class="alert-item ${alertType}">
                        <div class="alert-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                                <line x1="12" y1="9" x2="12" y2="13"></line>
                                <line x1="12" y1="17" x2="12.01" y2="17"></line>
                            </svg>
                        </div>
                        <div class="alert-content">
                            <h4>${item.status === 'critical' ? 'Critical Stock Level' : 'Low Stock Alert'}</h4>
                            <p>${item.produceName} - ${item.availableQuantity} kg remaining</p>
                        </div>
                    </div>
                `;
            }).join('');
        }
    };

    // Render recent transactions
    const renderRecentTransactions = (transactions) => {
        if (!recentTransactions) return;

        if (transactions.length === 0) {
            recentTransactions.innerHTML = `
                <tr class="empty-state-row">
                    <td colspan="4" style="text-align: center; padding: 2rem;">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                            <circle cx="9" cy="21" r="1"></circle>
                            <circle cx="20" cy="21" r="1"></circle>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                        </svg>
                        <p style="color: #9ca3af;">No recent transactions</p>
                    </td>
                </tr>
            `;
        } else {
            recentTransactions.innerHTML = transactions.map(transaction => `
                <tr>
                    <td class="transaction-id">${transaction.saleId}</td>
                    <td><span class="badge-type ${transaction.saleType}">${transaction.saleType === 'cash' ? 'Cash' : 'Credit'}</span></td>
                    <td>UGX ${transaction.totalAmount.toLocaleString()}</td>
                    <td>${new Date(transaction.saleDate).toLocaleDateString()}</td>
                </tr>
            `).join('');
        }
    };

    // Update notification count
    const updateNotificationCount = (count) => {
        if (notificationCount) {
            notificationCount.textContent = count;
            notificationCount.style.display = count > 0 ? 'flex' : 'none';
        }
    };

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
    loadDashboardData();

    // Refresh dashboard every 5 minutes
    setInterval(loadDashboardData, 300000);
});