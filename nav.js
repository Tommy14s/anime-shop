// Shared Navigation Builder
// Premium navbar with grouped dropdowns

function buildNav(activePage) {
    return `
    <nav id="mainNav">
        <div class="container">
            <div class="nav-con">
                <div class="logo"><a href="main.html">✦ Anime</a></div>
                <div class="hamburger" id="hamburger" onclick="toggleMenu()">
                    <span></span><span></span><span></span>
                </div>
                <div class="nav-right" id="navRight">
                    <ul class="menu">
                        <li><a href="main.html" ${activePage === 'home' ? 'class="active"' : ''}>
                            <span class="nav-icon">🏠</span>หน้าหลัก</a></li>
                        <li class="nav-dropdown">
                            <a href="#" class="dropdown-trigger ${['books','souvenirs','stickers'].includes(activePage) ? 'active' : ''}">
                                <span class="nav-icon">🛍️</span>สินค้า <span class="dropdown-arrow">▾</span></a>
                            <div class="dropdown-menu">
                                <a href="books.html" ${activePage === 'books' ? 'class="active"' : ''}>
                                    <span class="dd-icon">📚</span>
                                    <div class="dd-text"><strong>หนังสือ</strong><small>การ์ตูน นิยาย Box Set</small></div>
                                </a>
                                <a href="souvenirs.html" ${activePage === 'souvenirs' ? 'class="active"' : ''}>
                                    <span class="dd-icon">🎁</span>
                                    <div class="dd-text"><strong>สินค้าที่ระลึก</strong><small>ฟิกเกอร์ พวงกุญแจ</small></div>
                                </a>
                                <a href="stickers.html" ${activePage === 'stickers' ? 'class="active"' : ''}>
                                    <span class="dd-icon">🏷️</span>
                                    <div class="dd-text"><strong>สติกเกอร์</strong><small>สติกเกอร์ โปสเตอร์</small></div>
                                </a>
                            </div>
                        </li>
                        <li><a href="cart.html" ${activePage === 'cart' ? 'class="active"' : ''}>
                            <span class="nav-icon">🛒</span>ตะกร้า</a></li>
                        <li class="nav-dropdown">
                            <a href="#" class="dropdown-trigger ${['orders','wishlist','profile','addresses'].includes(activePage) ? 'active' : ''}">
                                <span class="nav-icon">👤</span>บัญชี <span class="dropdown-arrow">▾</span></a>
                            <div class="dropdown-menu">
                                <a href="profile.html" ${activePage === 'profile' ? 'class="active"' : ''}>
                                    <span class="dd-icon">⚙️</span>
                                    <div class="dd-text"><strong>โปรไฟล์</strong><small>แก้ไขข้อมูลส่วนตัว</small></div>
                                </a>
                                <a href="addresses.html" ${activePage === 'addresses' ? 'class="active"' : ''}>
                                    <span class="dd-icon">📍</span>
                                    <div class="dd-text"><strong>ที่อยู่จัดส่ง</strong><small>จัดการที่อยู่</small></div>
                                </a>
                                <a href="orders.html" ${activePage === 'orders' ? 'class="active"' : ''}>
                                    <span class="dd-icon">📦</span>
                                    <div class="dd-text"><strong>ประวัติสั่งซื้อ</strong><small>ดูคำสั่งซื้อทั้งหมด</small></div>
                                </a>
                                <a href="wishlist.html" ${activePage === 'wishlist' ? 'class="active"' : ''}>
                                    <span class="dd-icon">💜</span>
                                    <div class="dd-text"><strong>รายการโปรด</strong><small>สินค้าที่ถูกใจ</small></div>
                                </a>
                            </div>
                        </li>
                        <li><a href="reviews.html" ${activePage === 'reviews' ? 'class="active"' : ''}>
                            <span class="nav-icon">⭐</span>รีวิว</a></li>
                        <li><a href="contact.html" ${activePage === 'contact' ? 'class="active"' : ''}>
                            <span class="nav-icon">✉️</span>ติดต่อเรา</a></li>
                    </ul>
                    <div id="authArea" class="nav-auth">
                        <a href="login.html" class="nav-btn-login">เข้าสู่ระบบ</a>
                        <a href="register.html" class="nav-btn-register">สมัครสมาชิก</a>
                    </div>
                </div>
            </div>
        </div>
    </nav>
    <div class="nav-overlay" id="navOverlay" onclick="toggleMenu()"></div>
    `;
}

// Auto-inject nav if placeholder exists
document.addEventListener('DOMContentLoaded', () => {
    const navPlaceholder = document.getElementById('nav-placeholder');
    if (navPlaceholder) {
        const activePage = navPlaceholder.dataset.active || '';
        navPlaceholder.outerHTML = buildNav(activePage);
    }

    // Setup dropdown interactions
    setupDropdowns();
});

function setupDropdowns() {
    // On desktop: hover; on mobile: click
    document.querySelectorAll('.nav-dropdown').forEach(dd => {
        const trigger = dd.querySelector('.dropdown-trigger');
        const menu = dd.querySelector('.dropdown-menu');

        trigger.addEventListener('click', (e) => {
            e.preventDefault();
            // Close all other dropdowns
            document.querySelectorAll('.nav-dropdown.open').forEach(other => {
                if (other !== dd) other.classList.remove('open');
            });
            dd.classList.toggle('open');
        });
    });

    // Close dropdowns when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.nav-dropdown')) {
            document.querySelectorAll('.nav-dropdown.open').forEach(dd => {
                dd.classList.remove('open');
            });
        }
    });
}
