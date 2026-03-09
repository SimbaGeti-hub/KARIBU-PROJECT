// Check authentication and role
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user) {
    window.location.href = '/html/login.html';
}

// STRICT ROLE CHECK - Only allow director
if (user.role !== 'director') {
    alert('Access denied. Only Directors can manage users.');
    RBAC.redirectToDashboard(user.role);
}

let allUsers = [];
let branches = [];

// Load data on page load
document.addEventListener('DOMContentLoaded', async () => {
    await loadBranches();
    await loadUsers();
    setupEventListeners();
});

// Load branches
async function loadBranches() {
    try {
        const response = await fetch('/api/branches', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (data.success && data.data) {
            branches = data.data;
            
            // Populate branch filters
            const branchFilter = document.getElementById('branchFilter');
            const inviteBranch = document.getElementById('inviteBranch');
            
            branches.forEach(branch => {
                const option1 = document.createElement('option');
                option1.value = branch._id;
                option1.textContent = `${branch.name} (${branch.code})`;
                branchFilter.appendChild(option1);

                const option2 = document.createElement('option');
                option2.value = branch._id;
                option2.textContent = `${branch.name} (${branch.code})`;
                inviteBranch.appendChild(option2);
            });
        }
    } catch (error) {
        console.error('Error loading branches:', error);
        showNotification('Failed to load branches', 'error');
    }
}

// Load users
async function loadUsers() {
    try {
        const response = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (data.success && data.data) {
            allUsers = data.data;
            updateStats();
            renderUsers(allUsers);
        }
    } catch (error) {
        console.error('Error loading users:', error);
        showNotification('Failed to load users', 'error');
    }
}

// Update statistics
function updateStats() {
    const total = allUsers.length;
    const active = allUsers.filter(u => u.isActive).length;
    const inactive = allUsers.filter(u => !u.isActive).length;
    const pending = allUsers.filter(u => !u.isActive && u.invitationToken).length;

    document.getElementById('totalUsers').textContent = total;
    document.getElementById('activeUsers').textContent = active;
    document.getElementById('inactiveUsers').textContent = inactive;
    document.getElementById('pendingInvites').textContent = pending;
}

// Render users
function renderUsers(users) {
    const grid = document.getElementById('usersGrid');
    const emptyState = document.getElementById('emptyState');

    if (users.length === 0) {
        grid.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }

    grid.style.display = 'grid';
    emptyState.style.display = 'none';

    grid.innerHTML = users.map(user => `
        <div class="user-card ${!user.isActive ? 'inactive' : ''}">
            <div class="user-info">
                <div class="user-avatar">
                    ${getInitials(user.firstName, user.lastName)}
                </div>
                <div class="user-details">
                    <div class="user-name">${user.firstName} ${user.lastName}</div>
                    <div class="user-email">${user.email}</div>
                    <div class="user-meta">
                        <span class="user-badge badge-${user.role}">${user.role}</span>
                        <span class="user-badge ${user.isActive ? 'badge-active' : 'badge-inactive'}">
                            ${user.isActive ? 'Active' : 'Inactive'}
                        </span>
                        ${user.branch ? `<span class="user-badge" style="background: #f3f4f6; color: #6b7280;">${user.branch.name}</span>` : ''}
                        ${user.isSuperAdmin ? '<span class="user-badge" style="background: #fef3c7; color: #92400e;">Super Admin</span>' : ''}
                    </div>
                </div>
            </div>
            <div class="user-actions">
                ${!user.isSuperAdmin ? `
                    <button class="btn-icon" onclick="toggleUserStatus('${user._id}', ${user.isActive})" title="${user.isActive ? 'Deactivate' : 'Activate'}">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            ${user.isActive ? 
                                '<path d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>' :
                                '<path d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>'
                            }
                        </svg>
                    </button>
                    <button class="btn-icon" onclick="editUser('${user._id}')" title="Edit">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    </button>
                    <button class="btn-icon danger" onclick="deleteUser('${user._id}', '${user.firstName} ${user.lastName}')" title="Delete">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                    </button>
                ` : ''}
            </div>
        </div>
    `).join('');
}

// Get user initials
function getInitials(firstName, lastName) {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

// Setup event listeners
function setupEventListeners() {
    // Search
    document.getElementById('searchInput').addEventListener('input', filterUsers);
    
    // Filters
    document.getElementById('roleFilter').addEventListener('change', filterUsers);
    document.getElementById('statusFilter').addEventListener('change', filterUsers);
    document.getElementById('branchFilter').addEventListener('change', filterUsers);

    // Invite form
    document.getElementById('inviteForm').addEventListener('submit', handleInvite);

    // Logout
    document.querySelectorAll('.logout').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            if (confirm('Are you sure you want to logout?')) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/html/login.html';
            }
        });
    });
}

// Filter users
function filterUsers() {
    const search = document.getElementById('searchInput').value.toLowerCase();
    const roleFilter = document.getElementById('roleFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;
    const branchFilter = document.getElementById('branchFilter').value;

    let filtered = allUsers;

    // Search filter
    if (search) {
        filtered = filtered.filter(user => 
            user.firstName.toLowerCase().includes(search) ||
            user.lastName.toLowerCase().includes(search) ||
            user.email.toLowerCase().includes(search) ||
            (user.employeeId && user.employeeId.toLowerCase().includes(search))
        );
    }

    // Role filter
    if (roleFilter) {
        filtered = filtered.filter(user => user.role === roleFilter);
    }

    // Status filter
    if (statusFilter) {
        const isActive = statusFilter === 'active';
        filtered = filtered.filter(user => user.isActive === isActive);
    }

    // Branch filter
    if (branchFilter) {
        filtered = filtered.filter(user => user.branch && user.branch._id === branchFilter);
    }

    renderUsers(filtered);
}

// Open invite modal
function openInviteModal() {
    document.getElementById('inviteModal').classList.add('show');
    document.getElementById('inviteForm').reset();
}

// Close invite modal
function closeInviteModal() {
    document.getElementById('inviteModal').classList.remove('show');
}

// Handle invite submission
async function handleInvite(e) {
    e.preventDefault();

    const firstName = document.getElementById('inviteFirstName').value.trim();
    const lastName = document.getElementById('inviteLastName').value.trim();
    const email = document.getElementById('inviteEmail').value.trim();
    const role = document.getElementById('inviteRole').value;
    const branch = document.getElementById('inviteBranch').value;

    if (!firstName || !lastName || !email || !role || !branch) {
        showNotification('Please fill all required fields', 'error');
        return;
    }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';

    try {
        const response = await fetch('/api/auth/invite', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                firstName,
                lastName,
                email,
                role,
                branch
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to send invitation');
        }

        showNotification('Invitation sent successfully!', 'success');
        closeInviteModal();
        await loadUsers();

    } catch (error) {
        console.error('Invite error:', error);
        showNotification(error.message || 'Failed to send invitation', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
}

// Toggle user status
async function toggleUserStatus(userId, currentStatus) {
    const action = currentStatus ? 'deactivate' : 'activate';
    
    if (!confirm(`Are you sure you want to ${action} this user?`)) {
        return;
    }

    try {
        const response = await fetch(`/api/users/${userId}/toggle-status`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to update user status');
        }

        showNotification(`User ${action}d successfully`, 'success');
        await loadUsers();

    } catch (error) {
        console.error('Toggle status error:', error);
        showNotification(error.message || 'Failed to update user status', 'error');
    }
}

// Edit user (placeholder - you can expand this)
function editUser(userId) {
    showNotification('Edit functionality coming soon', 'info');
    // TODO: Implement edit user modal
}

// Delete user
async function deleteUser(userId, userName) {
    if (!confirm(`Are you sure you want to permanently delete ${userName}?\n\nThis action cannot be undone.`)) {
        return;
    }

    // Double confirmation for safety
    if (!confirm('This will permanently delete all user data. Are you absolutely sure?')) {
        return;
    }

    try {
        const response = await fetch(`/api/users/${userId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to delete user');
        }

        showNotification('User deleted successfully', 'success');
        await loadUsers();

    } catch (error) {
        console.error('Delete user error:', error);
        showNotification(error.message || 'Failed to delete user', 'error');
    }
}

// Show notification
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
        color: white;
        border-radius: 0.5rem;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
        z-index: 99999;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);