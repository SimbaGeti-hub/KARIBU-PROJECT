// ====================================
// STOCK ENTRIES VIEW
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Filter inputs
    const filterProduceType = document.getElementById('filterProduceType');
    const filterBranch = document.getElementById('filterBranch');
    const filterDateFrom = document.getElementById('filterDateFrom');
    const filterDateTo = document.getElementById('filterDateTo');
    const filterDealer = document.getElementById('filterDealer');
    const applyFiltersBtn = document.getElementById('applyFilters');
    const clearFiltersBtn = document.getElementById('clearFilters');
    const searchStock = document.getElementById('searchStock');
    const exportStock = document.getElementById('exportStock');

    // Pagination elements
    const prevPageBtn = document.getElementById('prevPage');
    const nextPageBtn = document.getElementById('nextPage');
    const paginationNumbers = document.getElementById('paginationNumbers');
    const showingFrom = document.getElementById('showingFrom');
    const showingTo = document.getElementById('showingTo');
    const totalEntries = document.getElementById('totalEntries');

    let currentPage = 1;
    let itemsPerPage = 10;
    let totalItems = 0;
    let allStockEntries = [];
    let filteredEntries = [];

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

    // Load stock entries
    const loadStockEntries = async (filters = {}) => {
        const tableBody = document.getElementById('stockEntriesBody');
        if (!tableBody) return;

        try {
            // Show loading state
            tableBody.innerHTML = `
                <tr>
                    <td colspan="13" style="text-align: center; padding: 2rem;">
                        <svg class="spinner" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin: 0 auto; animation: spin 1s linear infinite;">
                            <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                            <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                        </svg>
                        <p style="margin-top: 1rem; color: #6b7280;">Loading stock entries...</p>
                    </td>
                </tr>
            `;

            // This will be replaced with actual API call
            await new Promise(resolve => setTimeout(resolve, 800));

            // Mock data for demonstration
            allStockEntries = [];
            filteredEntries = applyFilters(allStockEntries, filters);
            totalItems = filteredEntries.length;

            if (filteredEntries.length === 0) {
                tableBody.innerHTML = `
                    <tr class="no-data-row">
                        <td colspan="13" style="text-align: center; padding: 3rem;">
                            <div class="no-data-message">
                                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                                </svg>
                                <h3 style="margin-bottom: 0.5rem; color: #6b7280;">No Stock Entries Found</h3>
                                <p style="color: #9ca3af; margin-bottom: 1.5rem;">Start by adding your first stock entry</p>
                                <button class="btn btn-primary" onclick="window.location.href='add-produce.html'">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <line x1="12" y1="5" x2="12" y2="19"></line>
                                        <line x1="5" y1="12" x2="19" y2="12"></line>
                                    </svg>
                                    Add Stock Entry
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            } else {
                renderStockTable(filteredEntries);
            }

            updatePagination();

        } catch (error) {
            console.error('Error loading stock entries:', error);
            showNotification('Failed to load stock entries', 'error');
            tableBody.innerHTML = `
                <tr>
                    <td colspan="13" style="text-align: center; padding: 2rem; color: #ef4444;">
                        Error loading stock entries. Please try again.
                    </td>
                </tr>
            `;
        }
    };

    // Apply filters to stock entries
    const applyFilters = (entries, filters) => {
        return entries.filter(entry => {
            if (filters.produceType && entry.produceType !== filters.produceType) return false;
            if (filters.branch && entry.branch !== filters.branch) return false;
            if (filters.dateFrom && new Date(entry.dateAdded) < new Date(filters.dateFrom)) return false;
            if (filters.dateTo && new Date(entry.dateAdded) > new Date(filters.dateTo)) return false;
            if (filters.dealer && !entry.dealer.toLowerCase().includes(filters.dealer.toLowerCase())) return false;
            if (filters.search && !entry.produceName.toLowerCase().includes(filters.search.toLowerCase())) return false;
            return true;
        });
    };

    // Render stock table
    const renderStockTable = (entries) => {
        const tableBody = document.getElementById('stockEntriesBody');
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const pageEntries = entries.slice(start, end);

        tableBody.innerHTML = pageEntries.map(entry => `
            <tr>
                <td>${entry.id}</td>
                <td>${entry.dateAdded}</td>
                <td>${entry.timeAdded}</td>
                <td>${entry.produceName}</td>
                <td>${entry.produceType}</td>
                <td>${entry.quantity.toLocaleString()}</td>
                <td>UGX ${entry.cost.toLocaleString()}</td>
                <td>UGX ${entry.sellingPrice.toLocaleString()}</td>
                <td>${entry.dealer}</td>
                <td>${entry.dealerContact}</td>
                <td><span class="branch-badge branch-${entry.branch}">${entry.branchName}</span></td>
                <td>${entry.addedBy}</td>
                <td>
                    <button class="btn-action" onclick="viewStockDetails('${entry.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                </td>
            </tr>
        `).join('');
    };

    // Update pagination
    const updatePagination = () => {
        const totalPages = Math.ceil(totalItems / itemsPerPage);
        
        // Update showing info
        const start = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
        const end = Math.min(currentPage * itemsPerPage, totalItems);
        
        showingFrom.textContent = start;
        showingTo.textContent = end;
        totalEntries.textContent = totalItems;

        // Update buttons
        prevPageBtn.disabled = currentPage === 1;
        nextPageBtn.disabled = currentPage === totalPages || totalPages === 0;

        // Render page numbers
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
            renderStockTable(filteredEntries);
            updatePagination();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        return button;
    };

    // Event listeners
    applyFiltersBtn?.addEventListener('click', () => {
        const filters = {
            produceType: filterProduceType.value,
            branch: filterBranch.value,
            dateFrom: filterDateFrom.value,
            dateTo: filterDateTo.value,
            dealer: filterDealer.value
        };
        
        currentPage = 1;
        loadStockEntries(filters);
        showNotification('Filters applied successfully', 'success');
    });

    clearFiltersBtn?.addEventListener('click', () => {
        filterProduceType.value = '';
        filterBranch.value = '';
        filterDateFrom.value = '';
        filterDateTo.value = '';
        filterDealer.value = '';
        searchStock.value = '';
        
        currentPage = 1;
        loadStockEntries();
        showNotification('Filters cleared', 'success');
    });

    searchStock?.addEventListener('input', debounce(() => {
        const filters = {
            search: searchStock.value.trim()
        };
        currentPage = 1;
        loadStockEntries(filters);
    }, 500));

    prevPageBtn?.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            renderStockTable(filteredEntries);
            updatePagination();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    nextPageBtn?.addEventListener('click', () => {
        const totalPages = Math.ceil(totalItems / itemsPerPage);
        if (currentPage < totalPages) {
            currentPage++;
            renderStockTable(filteredEntries);
            updatePagination();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    exportStock?.addEventListener('click', () => {
        showNotification('Export functionality will be implemented with backend', 'success');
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
    loadStockEntries();
});

// View stock details function (global scope)
function viewStockDetails(id) {
    console.log('View stock details for ID:', id);
    // This will be implemented with modal or detail page
}