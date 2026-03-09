// API Base URL - Same server
const API_URL = '/api';

// Get token from localStorage
const getToken = () => {
    return localStorage.getItem('token');
};

// Get user from localStorage
const getUser = () => {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
};

// Check if user is authenticated
const isAuthenticated = () => {
    return !!getToken();
};

// Logout user
const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/html/login.html';
};

// API Request Helper
const apiRequest = async (endpoint, options = {}) => {
    const token = getToken();
    
    const config = {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers
        }
    };

    // Add authorization header if token exists
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, config);
        const data = await response.json();

        // Handle unauthorized (401) - token expired
        if (response.status === 401) {
            logout();
            throw new Error('Session expired. Please login again.');
        }

        if (!response.ok) {
            throw new Error(data.error || 'Request failed');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
};

// API Methods
const api = {
    // Auth
    login: (credentials) => apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials)
    }),
    
    register: (userData) => apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
    }),
    
    getMe: () => apiRequest('/auth/me'),
    
    // Branches
    getBranches: () => apiRequest('/branches'),
    
    createBranch: (branchData) => apiRequest('/branches', {
        method: 'POST',
        body: JSON.stringify(branchData)
    }),
    
    // Produce
    getProduce: (filters = '') => apiRequest(`/produce${filters}`),
    
    addProduce: (produceData) => apiRequest('/produce', {
        method: 'POST',
        body: JSON.stringify(produceData)
    }),
    
    // Sales
    getSales: (filters = '') => apiRequest(`/sales${filters}`),
    
    recordSale: (saleData) => apiRequest('/sales', {
        method: 'POST',
        body: JSON.stringify(saleData)
    }),
    
    // Credit
    getCredits: (filters = '') => apiRequest(`/credit${filters}`),
    
    recordCredit: (creditData) => apiRequest('/credit', {
        method: 'POST',
        body: JSON.stringify(creditData)
    }),
    
    // Inventory
    getInventory: (filters = '') => apiRequest(`/inventory${filters}`),
    
    // Reports
    getSalesReport: (params) => apiRequest(`/reports/sales?${new URLSearchParams(params)}`),
    
    getInventoryReport: (params) => apiRequest(`/reports/inventory?${new URLSearchParams(params)}`),
    
    getCreditReport: (params) => apiRequest(`/reports/credit?${new URLSearchParams(params)}`)
};