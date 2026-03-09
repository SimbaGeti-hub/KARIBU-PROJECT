// ====================================
// USER PROFILE
// ====================================

const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user) {
    window.location.href = '/html/login.html';
}

document.addEventListener('DOMContentLoaded', async () => {
    await loadProfileData();
    setupForms();
    setupLogout();
});

// ---- Load Profile Data ----
async function loadProfileData() {
    try {
        const response = await fetch('/api/users/profile', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to load profile');
        }

        const u = data.data;

        // Profile overview
        document.getElementById('profileFullName').textContent = `${u.firstName} ${u.lastName}`;
        document.getElementById('profileRole').textContent = u.role.charAt(0).toUpperCase() + u.role.slice(1);
        document.getElementById('profileEmployeeId').textContent = u.employeeId ? `ID: ${u.employeeId}` : '';
        document.getElementById('profileEmail').textContent = u.email || '-';
        document.getElementById('profilePhone').textContent = u.phone || '-';
        document.getElementById('profileBranch').textContent = u.branch?.name || 'N/A';
        document.getElementById('profileMemberSince').textContent = new Date(u.createdAt).toLocaleDateString('en-UG', {
            year: 'numeric', month: 'long', day: 'numeric'
        });

        // Pre-fill edit form
        document.getElementById('firstName').value = u.firstName || '';
        document.getElementById('lastName').value = u.lastName || '';
        document.getElementById('email').value = u.email || '';
        document.getElementById('phone').value = u.phone || '';
        document.getElementById('address').value = u.address || '';

    } catch (error) {
        console.error('Error loading profile:', error);
        showNotification('Failed to load profile data', 'error');
    }
}

// ---- Setup Forms ----
function setupForms() {
    // Edit Profile Form
    document.getElementById('editProfileForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const firstName = document.getElementById('firstName').value.trim();
        const lastName = document.getElementById('lastName').value.trim();
        const email = document.getElementById('email').value.trim();
        const phone = document.getElementById('phone').value.trim();
        const address = document.getElementById('address').value.trim();

        if (!firstName || !lastName || !email || !phone) {
            showNotification('Please fill all required fields', 'error');
            return;
        }

        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Updating...';

        try {
            const response = await fetch('/api/users/profile', {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ firstName, lastName, email, phone, address })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to update profile');
            }

            // Update localStorage with new user data
            const updatedUser = { ...user, firstName, lastName, email, phone };
            localStorage.setItem('user', JSON.stringify(updatedUser));

            showNotification('Profile updated successfully!', 'success');
            await loadProfileData();

        } catch (error) {
            console.error('Update profile error:', error);
            showNotification(error.message || 'Failed to update profile', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Update Profile';
        }
    });

    // Change Password Form
    document.getElementById('changePasswordForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        if (!currentPassword || !newPassword || !confirmPassword) {
            showNotification('Please fill all password fields', 'error');
            return;
        }

        if (newPassword.length < 8) {
            showNotification('New password must be at least 8 characters', 'error');
            return;
        }

        if (newPassword !== confirmPassword) {
            showNotification('New passwords do not match', 'error');
            return;
        }

        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Changing...';

        try {
            const response = await fetch('/api/users/change-password', {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ currentPassword, newPassword })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to change password');
            }

            showNotification('Password changed successfully!', 'success');
            e.target.reset();

        } catch (error) {
            console.error('Change password error:', error);
            showNotification(error.message || 'Failed to change password', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Change Password';
        }
    });
}

// ---- Setup Logout ----
function setupLogout() {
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

// ---- Show Notification ----
function showNotification(message, type = 'success') {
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
        z-index: 99999;
        animation: slideIn 0.3s ease;
        font-weight: 500;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}