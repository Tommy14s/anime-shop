const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const session = require('express-session');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors({
    origin: true, // Allow all origins currently (e.g. 127.0.0.1:5500, localhost:5500)
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: 'xianren-secret-key-2026',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 } // 1 day
}));

// Serve static files
app.use(express.static(path.join(__dirname)));

// ============ Initialize SQLite Database ============
const db = new sqlite3.Database(path.join(__dirname, 'users.db'), (err) => {
    if (err) {
        console.error('❌ Error opening database', err);
        return;
    }
    db.run('PRAGMA journal_mode = WAL');
    db.run('PRAGMA foreign_keys = ON');
    createTables();
});

function createTables() {
    db.serialize(() => {
        // Users
        db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                display_name TEXT,
                phone TEXT DEFAULT '',
                address TEXT DEFAULT '',
                avatar_initial TEXT DEFAULT '',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Orders
        db.run(`
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subtotal REAL NOT NULL,
                discount REAL DEFAULT 0,
                vat REAL DEFAULT 0,
                grand_total REAL NOT NULL,
                payment_method TEXT DEFAULT '',
                status TEXT DEFAULT 'pending',
                shipping_name TEXT DEFAULT '',
                shipping_phone TEXT DEFAULT '',
                shipping_address TEXT DEFAULT '',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id)
            )
        `);

        // Order Items
        db.run(`
            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                product_name TEXT NOT NULL,
                product_img TEXT DEFAULT '',
                price REAL NOT NULL,
                quantity INTEGER NOT NULL,
                subtotal REAL NOT NULL,
                FOREIGN KEY(order_id) REFERENCES orders(id)
            )
        `);

        // Reviews
        db.run(`
            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                product_name TEXT NOT NULL,
                rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
                comment TEXT DEFAULT '',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id)
            )
        `);

        // Wishlist
        db.run(`
            CREATE TABLE IF NOT EXISTS wishlist (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                product_name TEXT NOT NULL,
                product_img TEXT DEFAULT '',
                product_price REAL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id),
                UNIQUE(user_id, product_id)
            )
        `);

        // Contacts
        db.run(`
            CREATE TABLE IF NOT EXISTS contacts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                subject TEXT DEFAULT '',
                message TEXT NOT NULL,
                status TEXT DEFAULT 'unread',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Shipping Addresses
        db.run(`
            CREATE TABLE IF NOT EXISTS addresses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                label TEXT DEFAULT '',
                recipient_name TEXT NOT NULL,
                phone TEXT DEFAULT '',
                address_line TEXT NOT NULL,
                district TEXT DEFAULT '',
                amphoe TEXT DEFAULT '',
                province TEXT DEFAULT '',
                postal_code TEXT DEFAULT '',
                is_default INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id)
            )
        `);

        console.log('✅ All database tables initialized successfully');
    });
}

// ============ Auth Middleware ============
function requireLogin(req, res, next) {
    if (req.session.userId) {
        next();
    } else {
        res.status(401).json({ success: false, message: 'กรุณาเข้าสู่ระบบก่อน' });
    }
}

// ============ AUTH API Routes ============

// Register
app.post('/api/register', (req, res) => {
    const { username, email, password, displayName } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลให้ครบทุกช่อง' });
    }
    if (username.length < 3) {
        return res.status(400).json({ success: false, message: 'ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร' });
    }
    if (password.length < 4) {
        return res.status(400).json({ success: false, message: 'รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร' });
    }

    db.get('SELECT id FROM users WHERE username = ? OR email = ?', [username, email], (err, existing) => {
        if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการตรวจสอบข้อมูล' });
        if (existing) return res.status(409).json({ success: false, message: 'ชื่อผู้ใช้หรืออีเมลนี้ถูกใช้งานแล้ว' });

        const hashedPassword = bcrypt.hashSync(password, 10);
        const name = displayName || username;
        const initial = name.charAt(0).toUpperCase();

        db.run('INSERT INTO users (username, email, password, display_name, avatar_initial) VALUES (?, ?, ?, ?, ?)',
            [username, email, hashedPassword, name, initial],
            function(err) {
                if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง' });
                res.json({ success: true, message: 'สมัครสมาชิกสำเร็จ! ยินดีต้อนรับสู่โลกเซียน' });
            }
        );
    });
});

// Login
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
    }

    db.get('SELECT * FROM users WHERE username = ? OR email = ?', [username, username], (err, user) => {
        if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดของระบบ' });
        if (!user) return res.status(401).json({ success: false, message: 'ไม่พบบัญชีผู้ใช้นี้ในระบบ' });

        if (!bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({ success: false, message: 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่' });
        }

        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.displayName = user.display_name;

        res.json({
            success: true,
            message: `ยินดีต้อนรับกลับมา ${user.display_name}!`,
            user: {
                id: user.id,
                username: user.username,
                displayName: user.display_name,
                email: user.email,
                initial: user.avatar_initial || user.display_name.charAt(0).toUpperCase()
            }
        });
    });
});

// Check auth status
app.get('/api/me', (req, res) => {
    if (!req.session.userId) {
        return res.json({ loggedIn: false });
    }
    db.get('SELECT id, username, email, display_name, avatar_initial FROM users WHERE id = ?',
        [req.session.userId], (err, user) => {
            if (err || !user) return res.json({ loggedIn: false });
            res.json({
                loggedIn: true,
                user: {
                    id: user.id,
                    username: user.username,
                    displayName: user.display_name,
                    email: user.email,
                    initial: user.avatar_initial || user.display_name.charAt(0).toUpperCase()
                }
            });
        });
});

// Logout
app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true, message: 'ออกจากระบบสำเร็จ' });
});

// ============ PROFILE API Routes ============

// Get profile
app.get('/api/profile', requireLogin, (req, res) => {
    db.get('SELECT id, username, email, display_name, phone, address, avatar_initial, created_at FROM users WHERE id = ?',
        [req.session.userId], (err, user) => {
            if (err || !user) return res.status(404).json({ success: false, message: 'ไม่พบข้อมูล' });
            res.json({ success: true, user });
        });
});

// Update profile
app.put('/api/profile', requireLogin, (req, res) => {
    const { displayName, phone, address } = req.body;
    const name = displayName || req.session.username;
    const initial = name.charAt(0).toUpperCase();

    db.run('UPDATE users SET display_name = ?, phone = ?, address = ?, avatar_initial = ? WHERE id = ?',
        [name, phone || '', address || '', initial, req.session.userId],
        function(err) {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            // Update session
            req.session.displayName = name;
            res.json({
                success: true,
                message: 'บันทึกข้อมูลสำเร็จ!',
                user: { displayName: name, initial }
            });
        });
});

// ============ ORDERS API Routes ============

// Get user orders
app.get('/api/orders', requireLogin, (req, res) => {
    db.all('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
        [req.session.userId], (err, orders) => {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, orders: orders || [] });
        });
});

// Create order
app.post('/api/orders', requireLogin, (req, res) => {
    const { items, subtotal, discount, vat, grandTotal, paymentMethod, shippingInfo } = req.body;

    if (!items || items.length === 0) {
        return res.status(400).json({ success: false, message: 'ไม่มีสินค้าในคำสั่งซื้อ' });
    }

    db.run(`INSERT INTO orders (user_id, subtotal, discount, vat, grand_total, payment_method, status, shipping_name, shipping_phone, shipping_address) 
            VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?)`,
        [req.session.userId, subtotal, discount, vat, grandTotal, paymentMethod,
         shippingInfo.name || '', shippingInfo.phone || '', shippingInfo.address || ''],
        function(err) {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการสร้างคำสั่งซื้อ' });

            const orderId = this.lastID;
            const stmt = db.prepare('INSERT INTO order_items (order_id, product_name, product_img, price, quantity, subtotal) VALUES (?, ?, ?, ?, ?, ?)');

            items.forEach(item => {
                stmt.run(orderId, item.name, item.img || '', item.price, item.qty, item.price * item.qty);
            });

            stmt.finalize((err) => {
                if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการบันทึกสินค้า' });
                res.json({ success: true, orderId, message: `ชำระเงินสำเร็จ! คำสั่งซื้อ #${orderId}` });
            });
        }
    );
});

// Get order items
app.get('/api/orders/:id/items', requireLogin, (req, res) => {
    db.all('SELECT * FROM order_items WHERE order_id = ?', [req.params.id], (err, items) => {
        if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
        res.json({ success: true, items: items || [] });
    });
});

// ============ REVIEWS API Routes ============

// Get all reviews
app.get('/api/reviews', (req, res) => {
    db.all(`SELECT r.*, u.display_name, u.avatar_initial 
            FROM reviews r JOIN users u ON r.user_id = u.id 
            ORDER BY r.created_at DESC`, [], (err, reviews) => {
        if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
        res.json({ success: true, reviews: reviews || [] });
    });
});

// Add review
app.post('/api/reviews', requireLogin, (req, res) => {
    const { productId, productName, rating, comment } = req.body;

    if (!productId || !rating || !comment) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลให้ครบ' });
    }

    db.run('INSERT INTO reviews (user_id, product_id, product_name, rating, comment) VALUES (?, ?, ?, ?, ?)',
        [req.session.userId, productId, productName, rating, comment],
        function(err) {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, message: 'ส่งรีวิวสำเร็จ!' });
        });
});

// ============ WISHLIST API Routes ============

// Get wishlist
app.get('/api/wishlist', requireLogin, (req, res) => {
    db.all('SELECT * FROM wishlist WHERE user_id = ? ORDER BY created_at DESC',
        [req.session.userId], (err, items) => {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, items: items || [] });
        });
});

// Add to wishlist
app.post('/api/wishlist', requireLogin, (req, res) => {
    const { productId, productName, productImg, productPrice } = req.body;

    db.run('INSERT OR IGNORE INTO wishlist (user_id, product_id, product_name, product_img, product_price) VALUES (?, ?, ?, ?, ?)',
        [req.session.userId, productId, productName, productImg || '', productPrice || 0],
        function(err) {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, message: 'เพิ่มในรายการโปรดแล้ว!' });
        });
});

// Remove from wishlist
app.delete('/api/wishlist/:productId', requireLogin, (req, res) => {
    db.run('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?',
        [req.session.userId, req.params.productId],
        function(err) {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, message: 'ลบออกจากรายการโปรดแล้ว' });
        });
});

// ============ CONTACTS API Routes ============

// Get user contacts
app.get('/api/contacts', requireLogin, (req, res) => {
    db.all('SELECT * FROM contacts WHERE user_id = ? ORDER BY created_at DESC',
        [req.session.userId], (err, messages) => {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, messages: messages || [] });
        });
});

// Submit contact
app.post('/api/contacts', (req, res) => {
    const { name, email, subject, message } = req.body;

    if (!name || !email || !message) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลให้ครบ' });
    }

    const userId = req.session.userId || null;

    db.run('INSERT INTO contacts (user_id, name, email, subject, message) VALUES (?, ?, ?, ?, ?)',
        [userId, name, email, subject || '', message],
        function(err) {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, message: 'ส่งข้อความสำเร็จ! เราจะตอบกลับโดยเร็ว' });
        });
});

// ============ ADDRESSES API Routes ============

// Get all addresses
app.get('/api/addresses', requireLogin, (req, res) => {
    db.all('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC',
        [req.session.userId], (err, addresses) => {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, addresses: addresses || [] });
        });
});

// Add address
app.post('/api/addresses', requireLogin, (req, res) => {
    const { label, recipientName, phone, addressLine, district, amphoe, province, postalCode, isDefault } = req.body;

    if (!recipientName || !addressLine) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลให้ครบ' });
    }

    // If setting as default, unset all others first
    const setAsDefault = isDefault ? 1 : 0;
    const afterUnset = () => {
        db.run(`INSERT INTO addresses (user_id, label, recipient_name, phone, address_line, district, amphoe, province, postal_code, is_default) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [req.session.userId, label || '', recipientName, phone || '', addressLine, district || '', amphoe || '', province || '', postalCode || '', setAsDefault],
            function(err) {
                if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
                res.json({ success: true, id: this.lastID, message: 'เพิ่มที่อยู่สำเร็จ!' });
            }
        );
    };

    if (setAsDefault) {
        db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.session.userId], afterUnset);
    } else {
        // If this is the first address, make it default
        db.get('SELECT COUNT(*) as count FROM addresses WHERE user_id = ?', [req.session.userId], (err, row) => {
            if (!err && row && row.count === 0) {
                db.run(`INSERT INTO addresses (user_id, label, recipient_name, phone, address_line, district, amphoe, province, postal_code, is_default) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                    [req.session.userId, label || '', recipientName, phone || '', addressLine, district || '', amphoe || '', province || '', postalCode || ''],
                    function(err) {
                        if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
                        res.json({ success: true, id: this.lastID, message: 'เพิ่มที่อยู่สำเร็จ!' });
                    }
                );
            } else {
                afterUnset();
            }
        });
    }
});

// Update address
app.put('/api/addresses/:id', requireLogin, (req, res) => {
    const { label, recipientName, phone, addressLine, district, amphoe, province, postalCode, isDefault } = req.body;

    if (!recipientName || !addressLine) {
        return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลให้ครบ' });
    }

    const setAsDefault = isDefault ? 1 : 0;
    const doUpdate = () => {
        db.run(`UPDATE addresses SET label = ?, recipient_name = ?, phone = ?, address_line = ?, 
                district = ?, amphoe = ?, province = ?, postal_code = ?, is_default = ? 
                WHERE id = ? AND user_id = ?`,
            [label || '', recipientName, phone || '', addressLine, district || '', amphoe || '', province || '', postalCode || '', setAsDefault, req.params.id, req.session.userId],
            function(err) {
                if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
                res.json({ success: true, message: 'แก้ไขที่อยู่สำเร็จ!' });
            }
        );
    };

    if (setAsDefault) {
        db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.session.userId], doUpdate);
    } else {
        doUpdate();
    }
});

// Delete address
app.delete('/api/addresses/:id', requireLogin, (req, res) => {
    db.run('DELETE FROM addresses WHERE id = ? AND user_id = ?',
        [req.params.id, req.session.userId],
        function(err) {
            if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
            res.json({ success: true, message: 'ลบที่อยู่สำเร็จ!' });
        });
});

// Set default address
app.put('/api/addresses/:id/default', requireLogin, (req, res) => {
    db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.session.userId], (err) => {
        if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
        db.run('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?',
            [req.params.id, req.session.userId],
            function(err) {
                if (err) return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด' });
                res.json({ success: true, message: 'ตั้งเป็นที่อยู่เริ่มต้นแล้ว!' });
            });
    });
});

// ============ Default Route ============
app.get('/api/*', (req, res) => {
    res.send(`
        <div style="font-family: sans-serif; text-align: center; margin-top: 50px;">
            <h2>⚠️ คุณมาผิดหน้าครับ (นี่คือเส้นทาง API หลังบ้าน)</h2>
            <p>หน้าเว็บสำหรับการใช้งานคือไฟล์นามสกุล <code>.html</code></p>
            <p>👉 คลิกเพื่อไปที่หน้า <a href="/login.html" style="color: blue;">เข้าสู่ระบบ</a> หรือ <a href="/register.html" style="color: blue;">สมัครสมาชิก</a></p>
        </div>
    `);
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'main.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🌟 ===================================`);
    console.log(`   Anime Shop Server Running!`);
    console.log(`   http://localhost:${PORT}`);
    console.log(`🌟 ===================================\n`);
});
