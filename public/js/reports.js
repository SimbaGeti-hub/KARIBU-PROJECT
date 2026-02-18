// ====================================
// REPORTS & ANALYTICS
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Date range selector
    const dateRangeSelect = document.getElementById('dateRangeSelect');
    const transactionFilter = document.getElementById('transactionFilter');
    const exportReport = document.getElementById('exportReport');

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

    // Load report data
    const loadReportData = async (dateRange = 'month', transactionType = 'all') => {
        const transactionsBody = document.getElementById('transactionsBody');
        if (!transactionsBody) return;

        try {
            // Show loading state
            transactionsBody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 2rem;">
                        <svg class="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin: 0 auto; animation: spin 1s linear infinite;">
                            <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                            <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                        </svg>
                        <p style="margin-top: 1rem; color: #6b7280;">Loading report data...</p>
                    </td>
                </tr>
            `;

            // This will be replaced with actual API call
            await new Promise(resolve => setTimeout(resolve, 800));

            // Mock data
            const transactions = [];

            if (transactions.length === 0) {
                transactionsBody.innerHTML = `
                    <tr class="empty-state-row">
                        <td colspan="8" style="text-align: center; padding: 2rem;">
                            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                <polyline points="14 2 14 8 20 8"></polyline>
                            </svg>
                            <p style="color: #9ca3af;">No transaction data for selected period</p>
                        </td>
                    </tr>
                `;
            } else {
                renderTransactionsTable(transactions);
            }

        } catch (error) {
            console.error('Error loading report data:', error);
            showNotification('Failed to load report data', 'error');
        }
    };

    // Render transactions table
    const renderTransactionsTable = (transactions) => {
        const transactionsBody = document.getElementById('transactionsBody');
        
        transactionsBody.innerHTML = transactions.map(transaction => `
            <tr>
                <td class="transaction-id">${transaction.id}</td>
                <td><span class="badge-type ${transaction.type}">${transaction.type}</span></td>
                <td>${transaction.date}</td>
                <td>${transaction.produce}</td>
                <td>${transaction.quantity.toLocaleString()}</td>
                <td>UGX ${transaction.amount.toLocaleString()}</td>
                <td><span class="branch-badge branch-${transaction.branch}">${transaction.branchName}</span></td>
                <td><span class="status-badge ${transaction.status}">${transaction.status}</span></td>
            </tr>
        `).join('');
    };

    // Generate report
    const generateReport = (reportType) => {
        showNotification(`Generating ${reportType} report...`, 'success');
        console.log('Generating report:', reportType);
        
        // This will be implemented with backend
        setTimeout(() => {
            showNotification(`${reportType} report generated successfully!`, 'success');
        }, 1500);
    };

    // Event listeners
    dateRangeSelect?.addEventListener('change', () => {
        const dateRange = dateRangeSelect.value;
        const transactionType = transactionFilter?.value || 'all';
        loadReportData(dateRange, transactionType);
    });

    transactionFilter?.addEventListener('change', () => {
        const dateRange = dateRangeSelect?.value || 'month';
        const transactionType = transactionFilter.value;
        loadReportData(dateRange, transactionType);
    });

    exportReport?.addEventListener('click', () => {
        showNotification('Exporting report to PDF...', 'success');
        console.log('Exporting report');
    });

    // Add click handlers to report category cards
    document.querySelectorAll('.report-category-card').forEach((card, index) => {
        const reportTypes = ['Sales Report', 'Inventory Report', 'Credit Report', 'Performance Report'];
        card.addEventListener('click', () => {
            generateReport(reportTypes[index]);
        });
    });

    // Initial load
    loadReportData();
});