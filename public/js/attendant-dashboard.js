// ====================================
// ATTENDANT DASHBOARD
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Check authentication and role
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token || !user) {
        window.location.href = '/html/login.html';
        return;
    }

    // STRICT ROLE CHECK - Only allow attendant (and director for testing)
    if (user.role !== 'attendant' && user.role !== 'director') {
        alert('Access denied. This is the Sales Attendant dashboard.');
        RBAC.redirectToDashboard(user.role);
        return;
    }

    const statsGrid = document.getElementById('statsGrid');
    const availableStock = document.getElementById('availableStock');
    const recentSales = document.getElementById('recentSales');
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
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => notification.remove(), 3000);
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

            // Fetch my sales
            const mySalesData = await apiRequest('/sales/my-sales');
            const inventoryData = await apiRequest('/inventory');

            console.log('Attendant Dashboard Data:', { mySalesData, inventoryData });

            // Update user info
            updateUserInfo(user);

            // Calculate stats from my sales
            const mySales = mySalesData?.data || [];
            const todaySales = mySales.filter(sale => {
                const saleDate = new Date(sale.saleDate);
                const today = new Date();
                return saleDate.toDateString() === today.toDateString();
            });

            const totalSalesToday = todaySales.reduce((sum, sale) => sum + sale.totalAmount, 0);
            const totalSalesCount = todaySales.length;
            const avgSale = totalSalesCount > 0 ? totalSalesToday / totalSalesCount : 0;

            const dashboardStats = {
                mySales: {
                    value: `UGX ${totalSalesToday.toLocaleString()}`,
                    label: 'My Sales Today',
                    trend: `${totalSalesCount} transactions`,
                    icon: 'dollar'
                },
                salesTarget: {
                    value: '0%',
                    label: 'Sales Target',
                    trend: `UGX ${totalSalesToday.toLocaleString()} / UGX 0`,
                    icon: 'target'
                },
                commission: {
                    value: 'UGX 0',
                    label: 'Commission',
                    trend: 'This month',
                    icon: 'wallet'
                },
                avgSale: {
                    value: `UGX ${Math.round(avgSale).toLocaleString()}`,
                    label: 'Average Sale',
                    trend: 'Per transaction',
                    icon: 'chart'
                }
            };

            renderStats(dashboardStats);
            renderAvailableStock(inventoryData?.data || []);
            renderRecentSales(mySales.slice(0, 10));
            updateNotificationCount(0);

        } catch (error) {
            console.error('Error loading dashboard:', error);
            showNotification('Failed to load dashboard data', 'error');
        }
    };

    // Update user info
    const updateUserInfo = (userData) => {
        if (userName) userName.textContent = `${userData.firstName} ${userData.lastName}`;
        if (userBranch) userBranch.textContent = userData.branch?.name || 'Branch';
        if (welcomeUserName) welcomeUserName.textContent = userData.firstName;
    };

    // Render stats cards
    const renderStats = (stats) => {
        if (!statsGrid) return;

        const iconMap = {
            dollar: `<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>`,
            target: `<circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle>`,
            wallet: `<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path><path d="M18 12a2 2 0 0 0 0 4h4v-4z"></path>`,
            chart: `<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>`
        };

        const colorMap = {
            dollar: 'card-green',
            target: 'card-blue',
            wallet: 'card-orange',
            chart: 'card-purple'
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

    // Render available stock
    const renderAvailableStock = (stock) => {
        if (!availableStock) return;

        const inStockItems = stock.filter(item => item.availableQuantity > 0);

        if (inStockItems.length === 0) {
            availableStock.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                        <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                    </svg>
                    <p style="text-align: center; color: #9ca3af;">No stock available</p>
                </div>
            `;
        } else {
            availableStock.innerHTML = inStockItems.slice(0, 5).map(item => `
                <div class="stock-item">
                    <div class="stock-info">
                        <h4>${item.produceName}</h4>
                        <span class="stock-quantity">${item.availableQuantity.toLocaleString()} kg available</span>
                    </div>
                    <div class="stock-price">UGX ${item.sellingPrice.toLocaleString()}/kg</div>
                </div>
            `).join('');
        }
    };

    // Render recent sales
    const renderRecentSales = (sales) => {
        if (!recentSales) return;

        if (sales.length === 0) {
            recentSales.innerHTML = `
                <tr class="empty-state-row">
                    <td colspan="4" style="text-align: center; padding: 2rem;">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                            <circle cx="9" cy="21" r="1"></circle>
                            <circle cx="20" cy="21" r="1"></circle>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                        </svg>
                        <p style="color: #9ca3af;">No sales yet</p>
                    </td>
                </tr>
            `;
        } else {
            recentSales.innerHTML = sales.map(sale => `
                <tr>
                    <td class="transaction-id">${sale.saleId}</td>
                    <td>${sale.produceName}</td>
                    <td>UGX ${sale.totalAmount.toLocaleString()}</td>
                    <td>${new Date(sale.saleDate).toLocaleDateString()}</td>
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