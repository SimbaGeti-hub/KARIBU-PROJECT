// ====================================
// REPORTS & ANALYTICS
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
    if (!RBAC.canPerformAction('view-reports')) {
        alert('Access denied. Only Managers and Directors can view reports.');
        RBAC.redirectToDashboard(user.role);
        return;
    }

    const dateRangeSelect = document.getElementById('dateRangeSelect');
    const customDateRange = document.getElementById('customDateRange');
    const dateFromInput = document.getElementById('dateFrom');
    const dateToInput = document.getElementById('dateTo');
    const transactionTypeFilter = document.getElementById('transactionTypeFilter');
    const generateReportBtn = document.getElementById('generateReport');
    const exportPdfBtn = document.getElementById('exportPdf');
    const recentTransactionsTable = document.getElementById('recentTransactionsTable');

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

    // Show/hide custom date range
    dateRangeSelect?.addEventListener('change', function() {
        if (this.value === 'custom') {
            customDateRange.style.display = 'flex';
        } else {
            customDateRange.style.display = 'none';
        }
    });

    // Load recent transactions
    const loadRecentTransactions = async () => {
        try {
            const response = await fetch('/api/sales?limit=10', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const data = await response.json();
            console.log('Recent transactions:', data);

            if (data.success && data.data) {
                renderTransactions(data.data);
            }
        } catch (error) {
            console.error('Error loading transactions:', error);
        }
    };

    // Render transactions
    const renderTransactions = (transactions) => {
        if (!recentTransactionsTable) return;

        if (transactions.length === 0) {
            recentTransactionsTable.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 3rem;">
                        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                            <circle cx="9" cy="21" r="1"></circle>
                            <circle cx="20" cy="21" r="1"></circle>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                        </svg>
                        <p style="color: #9ca3af;">No transactions found</p>
                    </td>
                </tr>
            `;
            return;
        }

        recentTransactionsTable.innerHTML = transactions.map(transaction => {
            const date = new Date(transaction.saleDate);
            return `
                <tr>
                    <td>${date.toLocaleDateString()}</td>
                    <td class="transaction-id">${transaction.saleId}</td>
                    <td>${transaction.produceName}</td>
                    <td>${transaction.produceType}</td>
                    <td>${transaction.quantity.toLocaleString()} kg</td>
                    <td>UGX ${transaction.totalAmount.toLocaleString()}</td>
                    <td><span class="badge-type ${transaction.saleType}">${transaction.saleType}</span></td>
                    <td>${transaction.buyer?.name || 'N/A'}</td>
                </tr>
            `;
        }).join('');
    };

    // Report category click handlers
    document.querySelectorAll('.report-category').forEach(category => {
        category.addEventListener('click', function() {
            const reportType = this.getAttribute('data-report');
            generateReport(reportType);
        });
    });

    // Generate report
    const generateReport = async (reportType) => {
        showNotification(`Generating ${reportType} report...`, 'success');
        
        try {
            let endpoint = '';
            
            switch(reportType) {
                case 'sales':
                    endpoint = '/reports/sales';
                    break;
                case 'inventory':
                    endpoint = '/reports/inventory';
                    break;
                case 'credit':
                    endpoint = '/reports/credit';
                    break;
                case 'performance':
                    endpoint = '/reports/performance';
                    break;
                default:
                    showNotification('Unknown report type', 'error');
                    return;
            }

            const response = await fetch(`/api${endpoint}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const data = await response.json();
            console.log(`${reportType} report:`, data);

            if (data.success) {
                showNotification(`${reportType} report generated successfully!`, 'success');
                // Here you would display the report data in a modal or new section
                console.log('Report data:', data.data);
            } else {
                throw new Error(data.error || 'Failed to generate report');
            }

        } catch (error) {
            console.error('Error generating report:', error);
            showNotification(error.message || 'Failed to generate report', 'error');
        }
    };

    // Generate report button
    generateReportBtn?.addEventListener('click', () => {
        const transactionType = transactionTypeFilter.value;
        showNotification('Custom report generation coming soon', 'success');
    });

    // Export to PDF
    exportPdfBtn?.addEventListener('click', () => {
        showNotification('PDF export functionality coming soon', 'success');
    });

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
    loadRecentTransactions();
});