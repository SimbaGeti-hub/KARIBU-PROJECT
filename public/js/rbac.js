// ====================================
// ROLE-BASED ACCESS CONTROL (RBAC)
// ====================================

const RBAC = {
    // Define access permissions for each role
    permissions: {
        director: {
            pages: [
                'director-dashboard.html',
                'users-management.html',
                'manager-dashboard.html',
                'attendant-dashboard.html',
                'add-produce.html',
                'record-sale.html',
                'credit-sale.html',
                'stock-view.html',
                'sales-view.html',
                'inventory.html',
                'pricing.html',
                'reports.html',
                'profile.html',
                'index.html',
                'test-data.html'
            ],
            actions: [
                'add-produce',
                'edit-produce',
                'delete-produce',
                'record-sale',
                'view-sales',
                'record-credit',
                'edit-credit',
                'view-credits',
                'update-pricing',
                'view-reports',
                'manage-users',
                'manage-branches',
                'view-all-data'
            ]
        },
        manager: {
            pages: [
                'manager-dashboard.html',
                'add-produce.html',
                'record-sale.html',
                'credit-sale.html',
                'stock-view.html',
                'sales-view.html',
                'inventory.html',
                'pricing.html',
                'reports.html',
                'profile.html',
                'index.html'
            ],
            actions: [
                'add-produce',
                'edit-produce',
                'delete-produce',
                'record-sale',
                'view-sales',
                'record-credit',
                'edit-credit',
                'view-credits',
                'update-pricing',
                'view-reports',
                'view-branch-data'
            ]
        },
        attendant: {
            pages: [
                'attendant-dashboard.html',
                'record-sale.html',
                'sales-view.html',
                'inventory.html',
                'stock-view.html',
                'profile.html',
                'index.html'
            ],
            actions: [
                'record-sale',
                'view-own-sales',
                'view-inventory'
            ]
        }
    },

    // Check if user is authenticated
    isAuthenticated() {
        const token = localStorage.getItem('token');
        const user = localStorage.getItem('user');
        return !!(token && user);
    },

    // Get current user
    getCurrentUser() {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    },

    // Check if user has access to current page
    checkPageAccess() {
        if (!this.isAuthenticated()) {
            // Allow access to public pages
            const currentPage = window.location.pathname.split('/').pop();
            const publicPages = ['index.html', 'login.html', 'signup.html', 'forgot-password.html', ''];
            
            if (!publicPages.includes(currentPage)) {
                window.location.href = '/html/login.html';
                return false;
            }
            return true;
        }

        const user = this.getCurrentUser();
        const currentPage = window.location.pathname.split('/').pop();
        
        // Allow access to public pages
        const publicPages = ['index.html', 'login.html', 'signup.html', 'forgot-password.html', ''];
        if (publicPages.includes(currentPage)) {
            return true;
        }

        // Check if user's role has access to this page
        const userPermissions = this.permissions[user.role];
        if (!userPermissions || !userPermissions.pages.includes(currentPage)) {
            this.redirectToDashboard(user.role);
            return false;
        }

        return true;
    },

    // Check if user can perform an action
    canPerformAction(action) {
        if (!this.isAuthenticated()) {
            return false;
        }

        const user = this.getCurrentUser();
        const userPermissions = this.permissions[user.role];
        
        return userPermissions && userPermissions.actions.includes(action);
    },

    // Redirect to appropriate dashboard
    redirectToDashboard(role) {
        const dashboards = {
            'director': '/html/director-dashboard.html',
            'manager': '/html/manager-dashboard.html',
            'attendant': '/html/attendant-dashboard.html'
        };

        const dashboardUrl = dashboards[role] || '/html/login.html';
        
        // Show notification
        this.showNotification('Access denied. You do not have permission to access this page.', 'error');
        
        setTimeout(() => {
            window.location.href = dashboardUrl;
        }, 2000);
    },

    // Hide elements based on permissions
    hideUnauthorizedElements() {
        const user = this.getCurrentUser();
        if (!user) return;

        // Hide navigation items based on role
        document.querySelectorAll('[data-require-permission]').forEach(element => {
            const requiredPermission = element.getAttribute('data-require-permission');
            if (!this.canPerformAction(requiredPermission)) {
                element.style.display = 'none';
            }
        });

        // Hide action buttons based on role
        document.querySelectorAll('[data-require-role]').forEach(element => {
            const requiredRoles = element.getAttribute('data-require-role').split(',');
            if (!requiredRoles.includes(user.role)) {
                element.style.display = 'none';
            }
        });
    },

    // Show notification
    showNotification(message, type = 'success') {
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
            font-weight: 500;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => notification.remove(), 3000);
    },

    // Initialize RBAC on page load
    init() {
        // Check page access
        this.checkPageAccess();

        // Hide unauthorized elements after DOM loads
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.hideUnauthorizedElements();
            });
        } else {
            this.hideUnauthorizedElements();
        }
    }
};

// Auto-initialize RBAC
RBAC.init();