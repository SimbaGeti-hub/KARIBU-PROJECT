// ====================================
// SALES VIEW - ALL SALES
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Filter inputs
    const filterSaleType = document.getElementById('filterSaleType');
    const filterProduceType = document.getElementById('filterProduceType');
    const filterBranch = document.getElementById('filterBranch');
    const filterDateFrom = document.getElementById('filterDateFrom');
    const filterDateTo = document.getElementById('filterDateTo');
    const applyFiltersBtn = document.getElementById('applyFilters');
    const clearFiltersBtn = document.getElementById('clearFilters');
    const searchSales = document.getElementById('searchSales');
    const exportSales = document.getElementById('exportSales');

    // Summary stats
    const totalRevenue = document.getElementById('totalRevenue');
    const totalSalesCount = document.getElementById('totalSalesCount');
    const cashSalesRevenue = document.getElementById('cashSalesRevenue');
    const cashSalesCount = document.getElementById('cashSalesCount');
    const creditSalesRevenue = document.getElementById('creditSalesRevenue');
    const creditSalesCount = document.getElementById('creditSalesCount');
    const averageSaleValue = document.getElementById('averageSaleValue');

    // Pagination elements
    const prevPageBtn = document.getElementById('prevPage');
    const nextPageBtn = document.getElementById('nextPage');
    const paginationNumbers = document.getElementById('paginationNumbers');
    const showingFrom = document.getElementById('showingFrom');
    const showingTo = document.getElementById('showingTo');
    const totalSales = document.getElementById('totalSales');

    let currentPage = 1;
    let itemsPerPage = 10;
    let totalItems = 0;
    let allSales = [];
    let filteredSales = [];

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

    // Load sales data
    const loadSales = async (filters = {}) => {
        const tableBody = document.getElementById('salesTableBody');
        if (!tableBody) return;

        try {
            // Show loading state
            tableBody.innerHTML = `
                <tr>
                    <td colspan="15" style="text-align: center; padding: 2rem;">
                        <svg class="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin: 0 auto; animation: spin 1s linear infinite;">
                            <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                            <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                        </svg>
                        <p style="margin-top: 1rem; color: #6b7280;">Loading sales data...</p>
                    </td>
                </tr>
            `;

            // This will be replaced with actual API call
            await new Promise(resolve => setTimeout(resolve, 800));

            // Mock data for demonstration
            allSales = [];
            filteredSales = applyFilters(allSales, filters);
            totalItems = filteredSales.length;

            if (filteredSales.length === 0) {
                tableBody.innerHTML = `
                    <tr class="no-data-row">
                        <td colspan="15" style="text-align: center; padding: 3rem;">
                            <div class="no-data-message">
                                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                                    <circle cx="9" cy="21" r="1"></circle>
                                    <circle cx="20" cy="21" r="1"></circle>
                                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                                </svg>
                                <h3 style="margin-bottom: 0.5rem; color: #6b7280;">No Sales Found</h3>
                                <p style="color: #9ca3af; margin-bottom: 1.5rem;">Start by recording your first sale</p>
                                <button class="btn btn-primary" onclick="window.location.href='record-sale.html'">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <line x1="12" y1="5" x2="12" y2="19"></line>
                                        <line x1="5" y1="12" x2="19" y2="12"></line>
                                    </svg>
                                    Record Sale
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            } else {
                renderSalesTable(filteredSales);
            }

            updateSummaryStats(filteredSales);
            updatePagination();

        } catch (error) {
            console.error('Error loading sales:', error);
            showNotification('Failed to load sales data', 'error');
            tableBody.innerHTML = `
                <tr>
                    <td colspan="15" style="text-align: center; padding: 2rem; color: #ef4444;">
                        Error loading sales data. Please try again.
                    </td>
                </tr>
            `;
        }
    };

    // Apply filters to sales
    const applyFilters = (sales, filters) => {
        return sales.filter(sale => {
            if (filters.saleType && sale.saleType !== filters.saleType) return false;
            if (filters.produceType && sale.produceType !== filters.produceType) return false;
            if (filters.branch && sale.branch !== filters.branch) return false;
            if (filters.dateFrom && new Date(sale.saleDate) < new Date(filters.dateFrom)) return false;
            if (filters.dateTo && new Date(sale.saleDate) > new Date(filters.dateTo)) return false;
            if (filters.search) {
                const searchTerm = filters.search.toLowerCase();
                return sale.saleId.toLowerCase().includes(searchTerm) ||
                       sale.buyerName.toLowerCase().includes(searchTerm) ||
                       sale.produceName.toLowerCase().includes(searchTerm);
            }
            return true;
        });
    };

    // Render sales table
    const renderSalesTable = (sales) => {
        const tableBody = document.getElementById('salesTableBody');
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const pageSales = sales.slice(start, end);

        tableBody.innerHTML = pageSales.map(sale => `
            <tr>
                <td class="transaction-id">${sale.saleId}</td>
                <td>${sale.saleDate}</td>
                <td>${sale.saleTime}</td>
                <td>${sale.produceName}</td>
                <td>${sale.produceType}</td>
                <td>${sale.quantity.toLocaleString()}</td>
                <td>UGX ${sale.unitPrice.toLocaleString()}</td>
                <td>UGX ${sale.totalAmount.toLocaleString()}</td>
                <td>${sale.buyerName}</td>
                <td>${sale.buyerContact || '-'}</td>
                <td><span class="badge-type ${sale.saleType}">${sale.saleType === 'cash' ? 'Cash' : 'Credit'}</span></td>
                <td>${sale.salesAgent}</td>
                <td><span class="branch-badge branch-${sale.branch}">${sale.branchName}</span></td>
                <td><span class="status-badge ${sale.status}">${sale.status}</span></td>
                <td>
                    <button class="btn-action" onclick="viewSaleDetails('${sale.saleId}')" title="View Details">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                </td>
            </tr>
        `).join('');
    };

    // Update summary statistics
    const updateSummaryStats = (sales) => {
        const cashSales = sales.filter(s => s.saleType === 'cash');
        const creditSales = sales.filter(s => s.saleType === 'credit');
        
        const totalRev = sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
        const cashRev = cashSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
        const creditRev = creditSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
        const avgSale = sales.length > 0 ? totalRev / sales.length : 0;

        totalRevenue.textContent = `UGX ${totalRev.toLocaleString()}`;
        totalSalesCount.textContent = `${sales.length} transactions`;
        cashSalesRevenue.textContent = `UGX ${cashRev.toLocaleString()}`;
        cashSalesCount.textContent = `${cashSales.length} transactions`;
        creditSalesRevenue.textContent = `UGX ${creditRev.toLocaleString()}`;
        creditSalesCount.textContent = `${creditSales.length} transactions`;
        averageSaleValue.textContent = `UGX ${Math.round(avgSale).toLocaleString()}`;
    };

    // Update pagination
    const updatePagination = () => {
        const totalPages = Math.ceil(totalItems / itemsPerPage);
        
        const start = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
        const end = Math.min(currentPage * itemsPerPage, totalItems);
        
        showingFrom.textContent = start;
        showingTo.textContent = end;
        totalSales.textContent = totalItems;

        prevPageBtn.disabled = currentPage === 1;
        nextPageBtn.disabled = currentPage === totalPages || totalPages === 0;

        renderPageNumbers(totalPages);
    };

    // Render page numbers
    const renderPageNumbers = (totalPages) => {
        paginationNumbers.innerHTML = '';
        
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) {
                paginationNumbers.appendChild(createPageButton(i));
            }
        } else {
            paginationNumbers.appendChild(createPageButton(1));
            
            if (currentPage > 3) {
                const ellipsis = document.createElement('span');
                ellipsis.textContent = '...';
                ellipsis.style.padding = '0 0.5rem';
                paginationNumbers.appendChild(ellipsis);
            }
            
            const start = Math.max(2, currentPage - 1);
            const end = Math.min(totalPages - 1, currentPage + 1);
            
            for (let i = start; i <= end; i++) {
                paginationNumbers.appendChild(createPageButton(i));
            }
            
            if (currentPage < totalPages - 2) {
                const ellipsis = document.createElement('span');
                ellipsis.textContent = '...';
                ellipsis.style.padding = '0 0.5rem';
                paginationNumbers.appendChild(ellipsis);
            }
            
            paginationNumbers.appendChild(createPageButton(totalPages));
        }
    };

    // Create page button
    const createPageButton = (page) => {
        const button = document.createElement('button');
        button.className = `page-number ${page === currentPage ? 'active' : ''}`;
        button.textContent = page;
        button.addEventListener('click', () => {
            currentPage = page;
            renderSalesTable(filteredSales);
            updatePagination();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        return button;
    };

    // Event listeners
    applyFiltersBtn?.addEventListener('click', () => {
        const filters = {
            saleType: filterSaleType.value,
            produceType: filterProduceType.value,
            branch: filterBranch.value,
            dateFrom: filterDateFrom.value,
            dateTo: filterDateTo.value
        };
        
        currentPage = 1;
        loadSales(filters);
        showNotification('Filters applied successfully', 'success');
    });

    clearFiltersBtn?.addEventListener('click', () => {
        filterSaleType.value = '';
        filterProduceType.value = '';
        filterBranch.value = '';
        filterDateFrom.value = '';
        filterDateTo.value = '';
        searchSales.value = '';
        
        currentPage = 1;
        loadSales();
        showNotification('Filters cleared', 'success');
    });

    searchSales?.addEventListener('input', debounce(() => {
        const filters = {
            search: searchSales.value.trim()
        };
        currentPage = 1;
        loadSales(filters);
    }, 500));

    prevPageBtn?.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            renderSalesTable(filteredSales);
            updatePagination();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    nextPageBtn?.addEventListener('click', () => {
        const totalPages = Math.ceil(totalItems / itemsPerPage);
        if (currentPage < totalPages) {
            currentPage++;
            renderSalesTable(filteredSales);
            updatePagination();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    exportSales?.addEventListener('click', () => {
        // Export functionality
        if (filteredSales.length === 0) {
            showNotification('No sales data to export', 'error');
            return;
        }
        
        showNotification('Exporting sales data...', 'success');
        // Export logic will be implemented with backend
        console.log('Exporting sales:', filteredSales);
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
    loadSales();
});

// View sale details function (global scope)
function viewSaleDetails(saleId) {
    console.log('View sale details for:', saleId);
    // This will be implemented with modal or detail page
}