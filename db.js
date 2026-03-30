// ============================================
// API Client Module
// All data is stored server-side in SQLite
// This module provides functions to call the API
// ============================================

// ============ API Helper ============

const API_BASE_URL = 'http://localhost:3000';

async function apiCall(url, options = {}) {
    try {
        const res = await fetch(API_BASE_URL + url, {
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include', // Important to save session cookies when using 2 different ports
            ...options
        });
        return await res.json();
    } catch (e) {
        console.error('API Error:', e);
        return { success: false, message: 'เกิดข้อผิดพลาดในการเชื่อมต่อ' };
    }
}

// ============ Auth Functions ============

let _cachedSession = null;
let _sessionChecked = false;

async function getSession() {
    if (_sessionChecked && _cachedSession !== undefined) {
        return _cachedSession;
    }
    const data = await apiCall('/api/me');
    if (data.loggedIn && data.user) {
        _cachedSession = data.user;
    } else {
        _cachedSession = null;
    }
    _sessionChecked = true;
    return _cachedSession;
}

function clearSessionCache() {
    _cachedSession = null;
    _sessionChecked = false;
}

async function registerUser(username, email, password, displayName) {
    const data = await apiCall('/api/register', {
        method: 'POST',
        body: JSON.stringify({ username, email, password, displayName })
    });
    return data;
}

async function loginUser(username, password) {
    const data = await apiCall('/api/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
    });
    if (data.success && data.user) {
        _cachedSession = data.user;
        _sessionChecked = true;
    }
    return data;
}

async function logoutUser() {
    await apiCall('/api/logout', { method: 'POST' });
    clearSessionCache();
    window.location.href = 'main.html';
}

// ============ Profile Functions ============

async function getUserProfile(userId) {
    const data = await apiCall('/api/profile');
    return data.success ? data.user : null;
}

async function updateProfile(userId, displayName, phone, address) {
    const data = await apiCall('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ displayName, phone, address })
    });
    if (data.success && data.user) {
        // Update cached session
        if (_cachedSession) {
            _cachedSession.displayName = data.user.displayName;
            _cachedSession.initial = data.user.initial;
        }
    }
    return data.success;
}

// ============ Order Functions ============

async function createOrder(userId, items, subtotal, discount, vat, grandTotal, paymentMethod, shippingInfo) {
    const data = await apiCall('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ items, subtotal, discount, vat, grandTotal, paymentMethod, shippingInfo })
    });
    return data.success ? data.orderId : null;
}

async function getUserOrders(userId) {
    const data = await apiCall('/api/orders');
    return data.success ? data.orders : [];
}

async function getOrderItems(orderId) {
    const data = await apiCall(`/api/orders/${orderId}/items`);
    return data.success ? data.items : [];
}

// ============ Review Functions ============

async function addReview(userId, productId, productName, rating, comment) {
    const data = await apiCall('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ productId, productName, rating, comment })
    });
    return data.success;
}

async function getAllReviews() {
    const data = await apiCall('/api/reviews');
    return data.success ? data.reviews : [];
}

// ============ Wishlist Functions ============

async function addToWishlist(userId, productId, productName, productImg, productPrice) {
    const data = await apiCall('/api/wishlist', {
        method: 'POST',
        body: JSON.stringify({ productId, productName, productImg, productPrice })
    });
    return data.success;
}

async function removeFromWishlist(userId, productId) {
    const data = await apiCall(`/api/wishlist/${productId}`, {
        method: 'DELETE'
    });
    return data.success;
}

async function getUserWishlist(userId) {
    const data = await apiCall('/api/wishlist');
    return data.success ? data.items : [];
}

async function isInWishlist(userId, productId) {
    const items = await getUserWishlist(userId);
    return items.some(item => item.product_id === productId);
}

// ============ Contact Functions ============

async function submitContact(userId, name, email, subject, message) {
    const data = await apiCall('/api/contacts', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message })
    });
    return data.success;
}

async function getUserContacts(userId) {
    const data = await apiCall('/api/contacts');
    return data.success ? data.messages : [];
}

// ============ Compatibility (no-op) ============
// These exist so old code calling getDB() won't break
async function getDB() { return true; }
async function initDatabase() { return true; }

// ============ Nav UI ============

async function updateAuthUI() {
    const authArea = document.getElementById('authArea');
    if (!authArea) return;

    const session = await getSession();
    if (session) {
        const initial = session.initial || session.displayName.charAt(0).toUpperCase();
        authArea.innerHTML = `
            <div class="nav-user">
                <div class="nav-user-avatar">${initial}</div>
                <span class="nav-user-name">${session.displayName}</span>
                <button class="nav-btn-logout" onclick="logoutUser()">ออกจากระบบ</button>
            </div>
        `;
    } else {
        authArea.innerHTML = `
            <a href="login.html" class="nav-btn-login">เข้าสู่ระบบ</a>
            <a href="register.html" class="nav-btn-register">สมัครสมาชิก</a>
        `;
    }
}

// ============ Common Nav Functions ============

function toggleMenu() {
    document.getElementById('hamburger').classList.toggle('active');
    document.getElementById('navRight').classList.toggle('open');
    document.getElementById('navOverlay').classList.toggle('show');
    document.body.style.overflow = document.getElementById('navRight').classList.contains('open') ? 'hidden' : '';
}

function initNavScroll() {
    window.addEventListener('scroll', () => {
        const nav = document.getElementById('mainNav');
        if (nav) nav.classList.toggle('scrolled', window.scrollY > 50);
    });
}

function initReveal() {
    const els = document.querySelectorAll('.reveal');
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) entry.target.classList.add('visible');
        });
    }, { threshold: 0.1 });
    els.forEach(el => observer.observe(el));
}

// ============ Auto Init ============
document.addEventListener('DOMContentLoaded', () => {
    updateAuthUI();
    initNavScroll();
    initReveal();
});
