// ================================================================
// نظام جمعية المدخرات والتمويل - النسخة العملاقة
// الملف الرئيسي - script.js
// برمجة وتطوير: مازن عبد المعز
// ================================================================

// ================================================================
// قاعدة البيانات (LocalStorage)
// ================================================================
class Database {
    constructor() {
        this.isReady = true;
        console.log('✅ قاعدة البيانات جاهزة (LocalStorage)');
    }

    async init() { return true; }

    async add(store, data) {
        const items = await this.getAll(store);
        data.id = Date.now() + Math.random() * 1000;
        items.push(data);
        localStorage.setItem(store, JSON.stringify(items));
        return data.id;
    }

    async get(store, id) {
        const items = await this.getAll(store);
        return items.find(item => item.id === id) || null;
    }

    async getAll(store) {
        const data = localStorage.getItem(store);
        return data ? JSON.parse(data) : [];
    }

    async update(store, data) {
        const items = await this.getAll(store);
        const index = items.findIndex(item => item.id === data.id);
        if (index !== -1) {
            items[index] = data;
            localStorage.setItem(store, JSON.stringify(items));
            return data.id;
        }
        return null;
    }

    async delete(store, id) {
        const items = await this.getAll(store);
        const filtered = items.filter(item => item.id !== id);
        localStorage.setItem(store, JSON.stringify(filtered));
        return true;
    }

    async searchByIndex(store, index, value) {
        const items = await this.getAll(store);
        return items.filter(item => item[index] === value);
    }

    async getSorted(store, orderBy, descending = true) {
        const data = await this.getAll(store);
        return data.sort((a, b) => {
            const valA = a[orderBy] || '';
            const valB = b[orderBy] || '';
            if (typeof valA === 'string') {
                return descending ? valB.localeCompare(valA) : valA.localeCompare(valB);
            }
            return descending ? valB - valA : valA - valB;
        });
    }

    async getSetting(key) {
        const settings = await this.getAll('settings');
        const setting = settings.find(s => s.key === key);
        return setting ? setting.value : null;
    }

    async setSetting(key, value) {
        const settings = await this.getAll('settings');
        const existing = settings.find(s => s.key === key);
        if (existing) {
            existing.value = value;
            await this.update('settings', existing);
        } else {
            await this.add('settings', { key, value });
        }
    }

    async clearAll() {
        const stores = ['users', 'members', 'savings', 'financing', 'installments', 'transactions', 'activityLog'];
        stores.forEach(store => localStorage.removeItem(store));
    }

    async exportData() {
        const stores = ['users', 'members', 'savings', 'financing', 'installments', 'transactions', 'activityLog'];
        const data = {};
        for (const store of stores) {
            data[store] = await this.getAll(store);
        }
        return data;
    }

    async importData(data) {
        const stores = ['users', 'members', 'savings', 'financing', 'installments', 'transactions', 'activityLog'];
        for (const store of stores) {
            if (data[store]) {
                localStorage.setItem(store, JSON.stringify(data[store]));
            }
        }
    }
}

const db = new Database();

// ================================================================
// نظام المصادقة
// ================================================================
class Auth {
    constructor() {
        this.currentUser = null;
        this.isAuthenticated = false;
        this.sessionKey = 'savings_session';
        this.isReady = false;
    }

    async init() {
        if (this.isReady) return;
        await db.init();
        this.isReady = true;
        console.log('✅ نظام المصادقة جاهز');
    }

    async login(username, password) {
        await this.init();
        const users = await db.getAll('users');
        const user = users.find(u => u.username === username);
        if (!user) throw new Error('اسم المستخدم غير موجود');
        if (user.password !== password) throw new Error('كلمة المرور غير صحيحة');
        this.currentUser = user;
        this.isAuthenticated = true;
        user.lastLogin = new Date().toISOString();
        await db.update('users', user);
        await this.logActivity(user.id, 'تسجيل الدخول', `قام ${user.fullName} بتسجيل الدخول`);
        sessionStorage.setItem(this.sessionKey, JSON.stringify({
            userId: user.id,
            expires: Date.now() + 24 * 60 * 60 * 1000
        }));
        return user;
    }

    async checkSession() {
        await this.init();
        const data = sessionStorage.getItem(this.sessionKey);
        if (!data) return false;
        const session = JSON.parse(data);
        if (Date.now() > session.expires) {
            sessionStorage.removeItem(this.sessionKey);
            return false;
        }
        const user = await db.get('users', session.userId);
        if (!user) {
            sessionStorage.removeItem(this.sessionKey);
            return false;
        }
        this.currentUser = user;
        this.isAuthenticated = true;
        return true;
    }

    logout() {
        if (this.currentUser) {
            this.logActivity(this.currentUser.id, 'تسجيل الخروج', `قام ${this.currentUser.fullName} بتسجيل الخروج`);
        }
        this.currentUser = null;
        this.isAuthenticated = false;
        sessionStorage.removeItem(this.sessionKey);
        document.getElementById('dashboardPage').classList.remove('active');
        document.getElementById('loginPage').classList.add('active');
    }

    getCurrentUser() { return this.currentUser; }

    async logActivity(userId, action, details) {
        await db.add('activityLog', { userId, action, details, timestamp: new Date().toISOString() });
    }
}

const auth = new Auth();

// ================================================================
// دوال مساعدة
// ================================================================
function togglePassword() {
    const input = document.getElementById('password');
    const icon = document.getElementById('toggleIcon');
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fas fa-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'fas fa-eye';
    }
}

function showForgotPassword() {
    showAlert('سيتم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني', 'info');
}

function showAlert(message, type = 'info') {
    const alertEl = document.getElementById('loginAlert');
    alertEl.className = 'alert alert-' + type;
    alertEl.innerHTML = `<i class="fas fa-${type === 'error' ? 'exclamation-circle' : type === 'success' ? 'check-circle' : 'info-circle'}"></i> ${message}`;
    alertEl.style.display = 'flex';
    setTimeout(() => { alertEl.style.display = 'none'; }, 5000);
}

// ================================================================
// التنقل بين الصفحات
// ================================================================
let currentPage = 'dashboard';
let pageHistory = [];

function navigateTo(page) {
    if (currentPage && currentPage !== page) {
        pageHistory.push(currentPage);
    }
    currentPage = page;

    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('mainContent');
    sidebar.classList.add('hidden');
    mainContent.classList.add('full-width');

    const backBtn = document.getElementById('backBtn');
    backBtn.classList.add('visible');

    const titles = {
        'dashboard': 'لوحة التحكم',
        'members': 'إدارة الأعضاء',
        'savings': 'المدخرات',
        'loans': 'التمويلات',
        'installments': 'الأقساط',
        'reports': 'التقارير',
        'settings': 'الإعدادات',
        'about': 'عن النظام'
    };
    document.getElementById('pageTitle').innerHTML = titles[page] || page;

    const mainContentEl = document.getElementById('mainContent');
    mainContentEl.className = 'main-content full-width';
    mainContentEl.classList.add('page-' + page);

    document.querySelectorAll('.sidebar-nav a').forEach(link => {
        link.classList.toggle('active', link.dataset.page === page);
    });

    const content = document.getElementById('pageContent');
    content.className = 'page-content';
    content.style.animation = 'none';
    setTimeout(() => {
        content.style.animation = 'pageSlideIn 0.6s ease';
    }, 10);

    switch (page) {
        case 'dashboard': loadDashboardContent(content); break;
        case 'members': loadMembersContent(content); break;
        case 'savings': loadSavingsContent(content); break;
        case 'loans': loadLoansContent(content); break;
        case 'installments': loadInstallmentsContent(content); break;
        case 'reports': loadReportsContent(content); break;
        case 'settings': loadSettingsContent(content); break;
        case 'about': loadAboutContent(content); break;
        default: content.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>الصفحة غير موجودة</p></div>';
    }
}

function goBack() {
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('mainContent');
    const backBtn = document.getElementById('backBtn');

    sidebar.classList.remove('hidden');
    mainContent.classList.remove('full-width');
    backBtn.classList.remove('visible');

    if (pageHistory.length > 0) {
        const prevPage = pageHistory.pop();
        currentPage = prevPage;

        document.querySelectorAll('.sidebar-nav a').forEach(link => {
            link.classList.toggle('active', link.dataset.page === prevPage);
        });

        const titles = {
            'dashboard': 'لوحة التحكم',
            'members': 'إدارة الأعضاء',
            'savings': 'المدخرات',
            'loans': 'التمويلات',
            'installments': 'الأقساط',
            'reports': 'التقارير',
            'settings': 'الإعدادات',
            'about': 'عن النظام'
        };
        document.getElementById('pageTitle').innerHTML = titles[prevPage] || prevPage;

        const mainContentEl = document.getElementById('mainContent');
        mainContentEl.className = 'main-content';
        mainContentEl.classList.add('page-' + prevPage);

        const content = document.getElementById('pageContent');
        content.className = 'page-content';
        content.style.animation = 'none';
        setTimeout(() => {
            content.style.animation = 'pageSlideIn 0.6s ease';
        }, 10);

        switch (prevPage) {
            case 'dashboard': loadDashboardContent(content); break;
            case 'members': loadMembersContent(content); break;
            case 'savings': loadSavingsContent(content); break;
            case 'loans': loadLoansContent(content); break;
            case 'installments': loadInstallmentsContent(content); break;
            case 'reports': loadReportsContent(content); break;
            case 'settings': loadSettingsContent(content); break;
            case 'about': loadAboutContent(content); break;
        }
    } else {
        navigateTo('dashboard');
    }
}

function goHome() {
    pageHistory = [];
    navigateTo('dashboard');
}

function toggleTheme() {
    document.body.classList.toggle('light-mode');
    const isLight = document.body.classList.contains('light-mode');
    const icon = document.querySelector('.theme-toggle i');
    if (icon) {
        icon.className = isLight ? 'fas fa-sun' : 'fas fa-moon';
    }
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
}

// ================================================================
// لوحة التحكم
// ================================================================
async function loadDashboardContent(container) {
    const stats = await getStats();
    container.innerHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="icon primary"><i class="fas fa-users"></i></div>
                <span class="number">${stats.members}</span>
                <span class="label">إجمالي الأعضاء</span>
                <span class="trend up">${stats.members > 0 ? Math.round(stats.members * 0.1) : 0}%</span>
            </div>
            <div class="stat-card">
                <div class="icon success"><i class="fas fa-coins"></i></div>
                <span class="number">${stats.totalSavings.toLocaleString()}</span>
                <span class="label">إجمالي المدخرات</span>
                <span class="trend up">${stats.totalSavings > 0 ? Math.round(stats.totalSavings / 10000) : 0}%</span>
            </div>
            <div class="stat-card">
                <div class="icon warning"><i class="fas fa-hand-holding-usd"></i></div>
                <span class="number">${stats.totalLoans.toLocaleString()}</span>
                <span class="label">إجمالي التمويلات</span>
                <span class="trend up">${stats.totalLoans > 0 ? Math.round(stats.totalLoans / 10000) : 0}%</span>
            </div>
            <div class="stat-card">
                <div class="icon danger"><i class="fas fa-credit-card"></i></div>
                <span class="number">${stats.totalPaid.toLocaleString()}</span>
                <span class="label">الأقساط المحصلة</span>
                <span class="trend ${stats.totalPaid > 0 ? 'up' : 'down'}">${stats.totalLoans > 0 ? Math.round((stats.totalPaid / stats.totalLoans) * 100) : 0}%</span>
            </div>
        </div>
        <div class="extra-stats">
            <div class="extra-stat"><span class="number">${stats.activeMembers}</span><span class="label">أعضاء نشطون</span></div>
            <div class="extra-stat"><span class="number">${stats.activeLoans}</span><span class="label">تمويلات مفتوحة</span></div>
            <div class="extra-stat"><span class="number">${stats.paidLoans}</span><span class="label">تمويلات مسددة</span></div>
            <div class="extra-stat"><span class="number">${stats.totalRemaining.toLocaleString()}</span><span class="label">إجمالي المتبقي</span></div>
        </div>
        <div class="activity-section">
            <div class="header"><h3><i class="fas fa-clock"></i> آخر النشاطات</h3></div>
            <div id="activityList">${await getActivities()}</div>
        </div>
    `;
    document.getElementById('membersCount').textContent = stats.members;
    document.getElementById('loansCount').textContent = stats.activeLoans;
}

async function getStats() {
    const members = await db.getAll('members') || [];
    const savings = await db.getAll('savings') || [];
    const financing = await db.getAll('financing') || [];
    const installments = await db.getAll('installments') || [];

    return {
        members: members.length,
        activeMembers: members.filter(m => (m.savingsBalance || 0) > 0).length,
        totalSavings: savings.reduce((s, i) => s + (i.type === 'deposit' ? i.amount : -i.amount), 0),
        totalLoans: financing.reduce((s, i) => s + i.amount, 0),
        totalPaid: installments.filter(i => i.status === 'paid').reduce((s, i) => s + (i.paidAmount || i.amount), 0),
        totalRemaining: financing.reduce((s, i) => s + (i.remaining || 0), 0),
        activeLoans: financing.filter(f => f.status === 'active').length,
        paidLoans: financing.filter(f => f.status === 'paid').length
    };
}

async function getActivities() {
    const activities = await db.getSorted('activityLog', 'timestamp', true);
    const recent = activities.slice(0, 10);
    if (!recent.length) return `<div class="empty-state"><i class="fas fa-inbox"></i><p>لا توجد نشاطات</p></div>`;

    const icons = {
        'تسجيل الدخول': 'sign-in-alt',
        'تسجيل الخروج': 'sign-out-alt',
        'إضافة عضو': 'user-plus',
        'تعديل عضو': 'user-edit',
        'حذف عضو': 'user-minus',
        'إيداع': 'arrow-up',
        'سحب': 'arrow-down',
        'تمويل': 'hand-holding-usd',
        'قسط': 'credit-card'
    };
    const colors = {
        'تسجيل الدخول': 'primary',
        'تسجيل الخروج': 'danger',
        'إضافة عضو': 'success',
        'تعديل عضو': 'warning',
        'حذف عضو': 'danger',
        'إيداع': 'success',
        'سحب': 'danger',
        'تمويل': 'primary',
        'قسط': 'warning'
    };

    return recent.map(a => {
        const icon = icons[a.action] || 'circle';
        const color = colors[a.action] || 'primary';
        return `
            <div class="activity-item">
                <div class="icon ${color}"><i class="fas fa-${icon}"></i></div>
                <div class="text">${a.details || a.action}</div>
                <div class="time">${new Date(a.timestamp).toLocaleString('ar-EG')}</div>
            </div>
        `;
    }).join('');
}

// ================================================================
// محتوى الأعضاء
// ================================================================
let membersData = [];
let editMemberId = null;

async function loadMembersContent(container) {
    membersData = await db.getAll('members') || [];
    const totalSavings = membersData.reduce((s, m) => s + (m.savingsBalance || 0), 0);
    const active = membersData.filter(m => (m.savingsBalance || 0) > 0).length;

    container.innerHTML = `
        <div class="toolbar">
            <div class="toolbar-left">
                <div class="search-box">
                    <span class="icon"><i class="fas fa-search"></i></span>
                    <input type="text" id="memberSearch" placeholder="بحث عن عضو..." oninput="searchMembers()">
                </div>
            </div>
            <div class="toolbar-right">
                <button class="btn-primary" onclick="showAddMember()"><i class="fas fa-user-plus"></i> إضافة عضو</button>
                <button class="btn-clear" onclick="clearAllData()"><i class="fas fa-trash-alt"></i> مسح البيانات</button>
            </div>
        </div>
        <div class="quick-stats">
            <div class="quick-stat highlight"><span class="number">${membersData.length}</span><span class="label">إجمالي الأعضاء</span></div>
            <div class="quick-stat"><span class="number">${active}</span><span class="label">نشط</span></div>
            <div class="quick-stat"><span class="number">${totalSavings.toLocaleString()}</span><span class="label">إجمالي المدخرات</span></div>
        </div>
        <div class="table-container">
            <div class="header"><h3><i class="fas fa-list"></i> قائمة الأعضاء</h3></div>
            <div style="overflow:auto;">
                <table class="data-table">
                    <thead><tr><th>#</th><th>رقم العضو</th><th>الاسم</th><th>الهاتف</th><th>الرصيد</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
                    <tbody id="membersTable">${renderMembersTable(membersData)}</tbody>
                </table>
            </div>
        </div>
    `;
}

function renderMembersTable(members) {
    if (!members.length) {
        return `<tr><td colspan="7" class="empty-state"><i class="fas fa-users"></i><p>لا يوجد أعضاء</p><button class="btn-primary" onclick="showAddMember()">إضافة عضو جديد</button></td></tr>`;
    }
    return members.map((m, i) => `
        <tr>
            <td>${i + 1}</td>
            <td><span class="member-number">${m.memberNumber}</span></td>
            <td><div class="member-info"><div class="member-avatar">${m.fullName?.charAt(0) || '?'}</div><span>${m.fullName}</span></div></td>
            <td>${m.phone || '-'}</td>
            <td>${(m.savingsBalance || 0).toLocaleString()} ريال</td>
            <td><span class="status-badge ${(m.savingsBalance || 0) > 0 ? 'active' : 'inactive'}">${(m.savingsBalance || 0) > 0 ? 'نشط' : 'غير نشط'}</span></td>
            <td>
                <button class="btn-icon" onclick="viewMember(${m.id})" title="عرض"><i class="fas fa-eye"></i></button>
                <button class="btn-icon" onclick="editMember(${m.id})" title="تعديل"><i class="fas fa-edit"></i></button>
                <button class="btn-icon danger" onclick="deleteMember(${m.id})" title="حذف"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

function searchMembers() {
    const q = document.getElementById('memberSearch')?.value.trim().toLowerCase() || '';
    const tbody = document.getElementById('membersTable');
    if (!tbody) return;
    if (!q) {
        tbody.innerHTML = renderMembersTable(membersData);
        return;
    }
    const filtered = membersData.filter(m =>
        m.fullName?.toLowerCase().includes(q) ||
        m.memberNumber?.includes(q) ||
        m.phone?.includes(q)
    );
    tbody.innerHTML = renderMembersTable(filtered);
}

// ================================================================
// دوال الأعضاء
// ================================================================
function showAddMember() {
    editMemberId = null;
    document.getElementById('memberModalTitle').textContent = 'إضافة عضو جديد';
    document.getElementById('memberForm').reset();
    document.getElementById('fNumber').value = 'MEM-' + Date.now().toString().slice(-6);
    document.getElementById('memberModal').classList.add('show');
}

function editMember(id) {
    db.get('members', id).then(m => {
        if (!m) return;
        editMemberId = id;
        document.getElementById('memberModalTitle').textContent = 'تعديل بيانات العضو';
        document.getElementById('fNumber').value = m.memberNumber;
        document.getElementById('fName').value = m.fullName;
        document.getElementById('fPhone').value = m.phone || '';
        document.getElementById('fId').value = m.idNumber || '';
        document.getElementById('fAddress').value = m.address || '';
        document.getElementById('fNotes').value = m.notes || '';
        document.getElementById('memberModal').classList.add('show');
    });
}

function closeMemberModal() {
    document.getElementById('memberModal').classList.remove('show');
    document.getElementById('memberForm').reset();
}

// ================================================================
// ربط نموذج إضافة عضو
// ================================================================
document.getElementById('memberForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const data = {
        memberNumber: document.getElementById('fNumber').value.trim(),
        fullName: document.getElementById('fName').value.trim(),
        phone: document.getElementById('fPhone').value.trim(),
        idNumber: document.getElementById('fId').value.trim(),
        address: document.getElementById('fAddress').value.trim(),
        notes: document.getElementById('fNotes').value.trim(),
        savingsBalance: 0,
        joinDate: new Date().toISOString().split('T')[0],
        updatedAt: new Date().toISOString()
    };
    if (!data.memberNumber || !data.fullName) { 
        alert('❌ رقم العضو والاسم الكامل مطلوبان'); 
        return; 
    }
    try {
        if (editMemberId) {
            const old = await db.get('members', editMemberId);
            data.id = editMemberId;
            data.savingsBalance = old.savingsBalance || 0;
            data.createdAt = old.createdAt;
            await db.update('members', data);
            await auth.logActivity(auth.currentUser.id, 'تعديل عضو', `تعديل بيانات العضو: ${data.fullName}`);
            alert('✅ تم تحديث البيانات بنجاح');
        } else {
            data.createdAt = new Date().toISOString();
            await db.add('members', data);
            await auth.logActivity(auth.currentUser.id, 'إضافة عضو', `إضافة عضو جديد: ${data.fullName}`);
            alert('✅ تم إضافة العضو بنجاح');
        }
        closeMemberModal();
        loadMembersContent(document.getElementById('pageContent'));
    } catch (error) { alert('❌ حدث خطأ: ' + error.message); }
});

async function viewMember(id) {
    const m = await db.get('members', id);
    if (!m) return alert('❌ العضو غير موجود');
    
    const savings = await db.searchByIndex('savings', 'memberId', id);
    const totalSavings = savings.reduce((s, i) => s + i.amount, 0);
    
    if (confirm(`👤 ${m.fullName}\n📋 رقم العضو: ${m.memberNumber}\n📞 الهاتف: ${m.phone || '-'}\n🆔 رقم الهوية: ${m.idNumber || '-'}\n📍 العنوان: ${m.address || '-'}\n💰 الرصيد الحالي: ${(m.savingsBalance || 0).toLocaleString()} ريال\n💵 إجمالي المدخرات: ${totalSavings.toLocaleString()} ريال\n📝 ملاحظات: ${m.notes || '-'}\n\nهل تريد عرض كشف الحساب؟`)) {
        showMemberStatement(id);
    }
}

async function deleteMember(id) {
    if (!confirm('هل أنت متأكد من حذف هذا العضو؟')) return;
    try {
        await db.delete('members', id);
        await auth.logActivity(auth.currentUser.id, 'حذف عضو', 'حذف عضو');
        loadMembersContent(document.getElementById('pageContent'));
    } catch (error) { alert('❌ خطأ في الحذف'); }
}

// ================================================================
// كشف حساب العضو
// ================================================================
async function showMemberStatement(memberId) {
    try {
        const member = await db.get('members', memberId);
        if (!member) {
            alert('❌ العضو غير موجود');
            return;
        }

        const savings = await db.searchByIndex('savings', 'memberId', memberId);
        const financing = await db.searchByIndex('financing', 'memberId', memberId);
        const installments = await db.getAll('installments');
        
        const totalSavings = savings.reduce((s, i) => s + (i.type === 'deposit' ? i.amount : -i.amount), 0);
        const totalDeposits = savings.filter(s => s.type === 'deposit').reduce((s, i) => s + i.amount, 0);
        const totalWithdraws = savings.filter(s => s.type === 'withdraw').reduce((s, i) => s + i.amount, 0);
        
        const totalLoans = financing.reduce((s, f) => s + f.amount, 0);
        const totalPaid = financing.reduce((s, f) => s + (f.paid || 0), 0);
        const totalRemaining = financing.reduce((s, f) => s + (f.remaining || 0), 0);
        
        const memberLoanIds = financing.map(f => f.id);
        const memberInstallments = installments.filter(i => memberLoanIds.includes(i.financingId));
        const paidInstallments = memberInstallments.filter(i => i.status === 'paid').length;
        const pendingInstallments = memberInstallments.filter(i => i.status === 'pending').length;
        
        const months = new Set(savings.map(s => {
            const d = new Date(s.date);
            return `${d.getFullYear()}-${d.getMonth()}`;
        })).size;

        const content = document.getElementById('statementContent');
        content.innerHTML = `
            <div style="display:flex;align-items:center;gap:15px;margin-bottom:20px;padding-bottom:15px;border-bottom:1px solid var(--border);">
                <div style="width:60px;height:60px;border-radius:50%;background:var(--gradient);display:flex;align-items:center;justify-content:center;color:white;font-size:28px;font-weight:700;">${member.fullName?.charAt(0) || '?'}</div>
                <div>
                    <div style="color:white;font-size:20px;font-weight:700;">${member.fullName}</div>
                    <div style="color:var(--text-muted);font-size:14px;">رقم العضو: ${member.memberNumber}</div>
                    <div style="color:var(--text-muted);font-size:14px;">الهاتف: ${member.phone || '-'}</div>
                </div>
            </div>
            
            <div class="statement-grid">
                <div class="statement-item"><span class="label">💰 إجمالي المدخرات</span><span class="value ${totalSavings >= 0 ? 'positive' : 'negative'}">${totalSavings.toLocaleString()} ريال</span></div>
                <div class="statement-item"><span class="label">📥 إجمالي الإيداعات</span><span class="value positive">${totalDeposits.toLocaleString()} ريال</span></div>
                <div class="statement-item"><span class="label">📤 إجمالي السحوبات</span><span class="value negative">${totalWithdraws.toLocaleString()} ريال</span></div>
                <div class="statement-item"><span class="label">💼 إجمالي التمويلات</span><span class="value primary">${totalLoans.toLocaleString()} ريال</span></div>
                <div class="statement-item"><span class="label">✅ المبلغ المسدد</span><span class="value positive">${totalPaid.toLocaleString()} ريال</span></div>
                <div class="statement-item"><span class="label">📉 المبلغ المتبقي</span><span class="value ${totalRemaining > 0 ? 'negative' : 'positive'}">${totalRemaining.toLocaleString()} ريال</span></div>
                <div class="statement-item"><span class="label">📋 الأقساط المدفوعة</span><span class="value positive">${paidInstallments}</span></div>
                <div class="statement-item"><span class="label">⏳ الأقساط المتبقية</span><span class="value negative">${pendingInstallments}</span></div>
                <div class="statement-item"><span class="label">📅 أشهر الادخار</span><span class="value primary">${months} شهر</span></div>
            </div>
            
            <div style="margin-top:15px;">
                <h4 style="color:white;margin-bottom:10px;">📊 ملخص العمليات</h4>
                <div class="statement-details">
                    <div class="statement-detail"><span class="label">عدد عمليات الإيداع</span><span class="value">${savings.filter(s => s.type === 'deposit').length}</span></div>
                    <div class="statement-detail"><span class="label">عدد عمليات السحب</span><span class="value">${savings.filter(s => s.type === 'withdraw').length}</span></div>
                    <div class="statement-detail"><span class="label">عدد التمويلات</span><span class="value">${financing.length}</span></div>
                    <div class="statement-detail"><span class="label">عدد الأقساط</span><span class="value">${memberInstallments.length}</span></div>
                    ${financing.length > 0 ? `<div class="statement-detail"><span class="label">آخر تمويل</span><span class="value">${financing[financing.length-1]?.number || '-'}</span></div>` : ''}
                </div>
            </div>
            
            <div style="margin-top:15px;display:flex;gap:10px;flex-wrap:wrap;">
                <button onclick="window.print()" style="padding:8px 20px;background:var(--accent);border:none;border-radius:10px;color:white;font-family:var(--font);cursor:pointer;display:flex;align-items:center;gap:8px;">
                    <i class="fas fa-print"></i> طباعة
                </button>
                <button onclick="document.getElementById('statementModal').classList.remove('show')" style="padding:8px 20px;background:rgba(255,255,255,0.05);border:1px solid var(--border);border-radius:10px;color:white;font-family:var(--font);cursor:pointer;">
                    إغلاق
                </button>
            </div>
        `;
        
        document.getElementById('statementModal').classList.add('show');
        
    } catch (error) {
        console.error('❌ خطأ:', error);
        alert('❌ حدث خطأ في عرض الكشف');
    }
}

// ================================================================
// مسح جميع البيانات
// ================================================================
async function clearAllData() {
    if (!confirm('⚠️ تحذير: سيتم حذف جميع البيانات بما فيها الأعضاء والمدخرات والتمويلات والأقساط. هل أنت متأكد؟')) return;
    if (!confirm('⚠️ تأكيد نهائي: هل تريد مسح جميع البيانات؟')) return;
    
    try {
        const stores = ['users', 'members', 'savings', 'financing', 'installments', 'transactions', 'activityLog'];
        for (const store of stores) {
            localStorage.removeItem(store);
        }
        
        await db.add('users', {
            username: 'admin',
            password: 'admin123',
            fullName: 'مدير النظام',
            role: 'admin',
            createdAt: new Date().toISOString()
        });
        
        await auth.logActivity(auth.currentUser.id, 'مسح البيانات', 'تم مسح جميع البيانات');
        
        alert('✅ تم مسح جميع البيانات بنجاح');
        
        const currentPage = document.querySelector('.sidebar-nav a.active')?.dataset.page || 'dashboard';
        navigateTo(currentPage);
        
    } catch (error) {
        console.error('❌ خطأ في مسح البيانات:', error);
        alert('❌ حدث خطأ: ' + error.message);
    }
}

// ================================================================
// ================================================================
// ================================================================
// ================================================================
// محتوى المدخرات (مصحح 100%)
// ================================================================
let savingsData = [];

async function loadSavingsContent(container) {
    const members = await db.getAll('members') || [];
    savingsData = await db.getAll('savings') || [];
    const deposits = savingsData.filter(s => s.type === 'deposit').reduce((s, i) => s + i.amount, 0);
    const withdraws = savingsData.filter(s => s.type === 'withdraw').reduce((s, i) => s + i.amount, 0);
    const net = deposits - withdraws;

    container.innerHTML = `
        <div class="toolbar">
            <div class="toolbar-left">
                <select class="select-filter" id="savingsFilter" onchange="filterSavings()">
                    <option value="all">جميع العمليات</option>
                    <option value="deposit">إيداع</option>
                    <option value="withdraw">سحب</option>
                </select>
            </div>
            <div class="toolbar-right">
                <button class="btn-primary" onclick="showAddSavings()"><i class="fas fa-plus"></i> عملية جديدة</button>
                <button class="btn-clear" onclick="clearAllData()"><i class="fas fa-trash-alt"></i> مسح البيانات</button>
            </div>
        </div>
        <div class="savings-stats">
            <div class="stat-card-mini"><span class="icon primary"><i class="fas fa-wallet"></i></span><span class="number">${net.toLocaleString()}</span><span class="label">صافي المدخرات</span></div>
            <div class="stat-card-mini"><span class="icon success"><i class="fas fa-arrow-up"></i></span><span class="number">${deposits.toLocaleString()}</span><span class="label">إجمالي الإيداعات</span></div>
            <div class="stat-card-mini"><span class="icon danger"><i class="fas fa-arrow-down"></i></span><span class="number">${withdraws.toLocaleString()}</span><span class="label">إجمالي السحوبات</span></div>
            <div class="stat-card-mini"><span class="icon primary"><i class="fas fa-users"></i></span><span class="number">${new Set(savingsData.map(s => s.memberId)).size}</span><span class="label">الأعضاء النشطون</span></div>
        </div>
        <div class="table-container">
            <div class="header"><h3><i class="fas fa-coins"></i> سجل المدخرات</h3></div>
            <div style="overflow:auto;">
                <table class="data-table">
                    <thead><tr><th>#</th><th>العضو</th><th>النوع</th><th>المبلغ</th><th>التاريخ</th><th>الإجراءات</th></tr></thead>
                    <tbody id="savingsTable">${renderSavingsTable(savingsData, members)}</tbody>
                </table>
            </div>
        </div>
    `;
    const select = document.getElementById('sMember');
    if (select) {
        select.innerHTML = '<option value="">اختر العضو</option>' + members.map(m => `<option value="${m.id}">${m.fullName}</option>`).join('');
    }
}

function renderSavingsTable(savings, members) {
    if (!savings.length) {
        return `<tr><td colspan="6" class="empty-state"><i class="fas fa-coins"></i><p>لا توجد عمليات مدخرات</p></td></tr>`;
    }
    return savings.map((s, i) => {
        const member = members.find(m => m.id === s.memberId);
        const isDeposit = s.type === 'deposit';
        return `
            <tr>
                <td>${i + 1}</td>
                <td><div class="member-info"><div class="member-avatar">${member?.fullName?.charAt(0) || '?'}</div><span>${member?.fullName || 'غير معروف'}</span></div></td>
                <td><span class="type-badge ${isDeposit ? 'deposit' : 'withdraw'}">${isDeposit ? 'إيداع' : 'سحب'}</span></td>
                <td style="${isDeposit ? 'color:var(--secondary-light);' : 'color:var(--danger-light);'}">${isDeposit ? '+' : '-'} ${s.amount.toLocaleString()} ريال</td>
                <td>${new Date(s.date).toLocaleDateString('ar-EG')}</td>
                <td><button class="btn-icon danger" onclick="deleteSavings(${s.id})"><i class="fas fa-trash"></i></button></td>
            </tr>
        `;
    }).join('');
}

function filterSavings() {
    const type = document.getElementById('savingsFilter')?.value;
    const tbody = document.getElementById('savingsTable');
    if (!tbody) return;
    if (type && type !== 'all') {
        const filtered = savingsData.filter(s => s.type === type);
        db.getAll('members').then(members => {
            tbody.innerHTML = renderSavingsTable(filtered, members);
        });
    } else {
        db.getAll('members').then(members => {
            tbody.innerHTML = renderSavingsTable(savingsData, members);
        });
    }
}

// ================================================================
// دوال المدخرات (مصححة 100%)
// ================================================================
function showAddSavings() {
    document.getElementById('savingsForm').reset();
    document.getElementById('currentBalance').textContent = '0.00 ريال';
    document.getElementById('savingsModal').classList.add('show');
    db.getAll('members').then(members => {
        const select = document.getElementById('sMember');
        select.innerHTML = '<option value="">اختر العضو</option>' + members.map(m => `<option value="${m.id}">${m.fullName}</option>`).join('');
    });
}

function closeSavingsModal() {
    document.getElementById('savingsModal').classList.remove('show');
}

// ================================================================
// ربط نموذج إضافة مدخرات (مصحح)
// ================================================================
document.getElementById('savingsForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const memberSelect = document.getElementById('sMember');
    const memberId = memberSelect.value ? parseInt(memberSelect.value) : null;
    const type = document.getElementById('sType').value;
    const amount = parseFloat(document.getElementById('sAmount').value);
    
    if (!memberId || isNaN(memberId) || memberId <= 0) {
        alert('❌ يرجى اختيار العضو');
        return;
    }
    
    if (!amount || isNaN(amount) || amount <= 0) {
        alert('❌ يرجى إدخال مبلغ صحيح');
        return;
    }
    
    try {
        const member = await db.get('members', memberId);
        if (!member) {
            alert('❌ العضو غير موجود');
            return;
        }
        
        if (type === 'withdraw' && (member.savingsBalance || 0) < amount) {
            alert('❌ الرصيد غير كافٍ للسحب');
            return;
        }
        
        await db.add('savings', { 
            memberId, 
            type, 
            amount, 
            date: new Date().toISOString() 
        });
        
        const newBalance = type === 'deposit' ? 
            (member.savingsBalance || 0) + amount : 
            (member.savingsBalance || 0) - amount;
        member.savingsBalance = newBalance;
        await db.update('members', member);
        
        await auth.logActivity(auth.currentUser.id, type === 'deposit' ? 'إيداع' : 'سحب', 
            `${type === 'deposit' ? 'إيداع' : 'سحب'} مبلغ ${amount} للعضو ${member.fullName}`);
        
        closeSavingsModal();
        loadSavingsContent(document.getElementById('pageContent'));
        alert('✅ تمت العملية بنجاح');
        
    } catch (error) {
        console.error('❌ خطأ:', error);
        alert('❌ حدث خطأ: ' + error.message);
    }
});

// ================================================================
// تحديث الرصيد عند اختيار العضو
// ================================================================
document.getElementById('sMember').addEventListener('change', async function() {
    const id = parseInt(this.value);
    if (id && !isNaN(id)) {
        const member = await db.get('members', id);
        document.getElementById('currentBalance').textContent = 
            `${(member?.savingsBalance || 0).toFixed(2)} ريال`;
    } else {
        document.getElementById('currentBalance').textContent = '0.00 ريال';
    }
});

async function deleteSavings(id) {
    if (!confirm('هل أنت متأكد من الحذف؟')) return;
    try {
        const s = await db.get('savings', id);
        if (!s) return;
        const member = await db.get('members', s.memberId);
        const newBalance = s.type === 'deposit' ? 
            (member.savingsBalance || 0) - s.amount : 
            (member.savingsBalance || 0) + s.amount;
        member.savingsBalance = newBalance;
        await db.update('members', member);
        await db.delete('savings', id);
        loadSavingsContent(document.getElementById('pageContent'));
    } catch (error) { alert('❌ خطأ في الحذف'); }
}

// ================================================================
// محتوى التمويلات (مصحح 100%)
// ================================================================
let loansData = [];

async function loadLoansContent(container) {
    const members = await db.getAll('members') || [];
    loansData = await db.getAll('financing') || [];
    const total = loansData.reduce((s, i) => s + i.amount, 0);
    const remaining = loansData.reduce((s, i) => s + (i.remaining || 0), 0);

    container.innerHTML = `
        <div class="toolbar">
            <div class="toolbar-left">
                <select class="select-filter" id="loanFilter" onchange="filterLoans()">
                    <option value="all">جميع التمويلات</option>
                    <option value="active">مفتوحة</option>
                    <option value="paid">مسددة</option>
                </select>
            </div>
            <div class="toolbar-right">
                <button class="btn-primary" onclick="showAddLoan()"><i class="fas fa-plus"></i> تمويل جديد</button>
                <button class="btn-clear" onclick="clearAllData()"><i class="fas fa-trash-alt"></i> مسح البيانات</button>
            </div>
        </div>
        <div class="loan-stats">
            <div class="stat-card-mini"><span class="icon primary"><i class="fas fa-hand-holding-usd"></i></span><span class="number">${total.toLocaleString()}</span><span class="label">إجمالي التمويلات</span></div>
            <div class="stat-card-mini"><span class="icon success"><i class="fas fa-check-circle"></i></span><span class="number">${loansData.filter(f => f.status === 'active').length}</span><span class="label">مفتوحة</span></div>
            <div class="stat-card-mini"><span class="icon primary"><i class="fas fa-check-double"></i></span><span class="number">${loansData.filter(f => f.status === 'paid').length}</span><span class="label">مسددة</span></div>
            <div class="stat-card-mini"><span class="icon danger"><i class="fas fa-exclamation-triangle"></i></span><span class="number">${remaining.toLocaleString()}</span><span class="label">المتبقي</span></div>
        </div>
        <div class="table-container">
            <div class="header"><h3><i class="fas fa-list"></i> قائمة التمويلات</h3></div>
            <div style="overflow:auto;">
                <table class="data-table">
                    <thead><tr><th>#</th><th>رقم التمويل</th><th>العضو</th><th>المبلغ</th><th>الأقساط</th><th>المتبقي</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
                    <tbody id="loansTable">${renderLoansTable(loansData, members)}</tbody>
                </table>
            </div>
        </div>
    `;
}

function renderLoansTable(loans, members) {
    if (!loans.length) {
        return `<tr><td colspan="8" class="empty-state"><i class="fas fa-hand-holding-usd"></i><p>لا توجد تمويلات</p></td></tr>`;
    }
    return loans.map((f, i) => {
        const member = members.find(m => m.id === f.memberId);
        return `
            <tr>
                <td>${i + 1}</td>
                <td><span class="loan-number">${f.number}</span></td>
                <td><div class="member-info"><div class="member-avatar">${member?.fullName?.charAt(0) || '?'}</div><span>${member?.fullName || 'غير معروف'}</span></div></td>
                <td>${f.amount.toLocaleString()} ريال</td>
                <td>${f.totalInstallments}</td>
                <td style="${(f.remaining || 0) > 0 ? 'color:var(--danger-light);' : 'color:var(--secondary-light);'}">${(f.remaining || 0).toLocaleString()} ريال</td>
                <td><span class="status-badge ${f.status === 'paid' ? 'paid' : 'active'}">${f.status === 'paid' ? 'مسدد' : 'مفتوح'}</span></td>
                <td>
                    <button class="btn-icon" onclick="viewLoan(${f.id})"><i class="fas fa-eye"></i></button>
                    <button class="btn-icon" onclick="payInstallment(${f.id})"><i class="fas fa-credit-card"></i></button>
                    <button class="btn-icon danger" onclick="deleteLoan(${f.id})"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

function filterLoans() {
    const status = document.getElementById('loanFilter')?.value;
    const tbody = document.getElementById('loansTable');
    if (!tbody) return;
    if (status && status !== 'all') {
        const filtered = loansData.filter(f => f.status === status);
        db.getAll('members').then(members => { tbody.innerHTML = renderLoansTable(filtered, members); });
    } else {
        db.getAll('members').then(members => { tbody.innerHTML = renderLoansTable(loansData, members); });
    }
}

// ================================================================
// دوال التمويلات (مصححة 100%)
// ================================================================
function showAddLoan() {
    document.getElementById('loanForm').reset();
    document.getElementById('installmentAmount').textContent = '0.00 ريال';
    document.getElementById('loanModal').classList.add('show');
    db.getAll('members').then(members => {
        const select = document.getElementById('lMember');
        select.innerHTML = '<option value="">اختر العضو</option>' + members.map(m => `<option value="${m.id}">${m.fullName}</option>`).join('');
    });
}

function closeLoanModal() {
    document.getElementById('loanModal').classList.remove('show');
}

// ================================================================
// ربط نموذج إضافة تمويل (مصحح)
// ================================================================
document.getElementById('loanForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const memberSelect = document.getElementById('lMember');
    const memberId = memberSelect.value ? parseInt(memberSelect.value) : null;
    const amount = parseFloat(document.getElementById('lAmount').value);
    const totalInstallments = parseInt(document.getElementById('lInstallments').value);
    const interestRate = parseFloat(document.getElementById('lInterest').value) || 0;
    
    if (!memberId || isNaN(memberId) || memberId <= 0) {
        alert('❌ يرجى اختيار العضو');
        return;
    }
    if (!amount || isNaN(amount) || amount <= 0) {
        alert('❌ يرجى إدخال مبلغ صحيح');
        return;
    }
    if (!totalInstallments || isNaN(totalInstallments) || totalInstallments < 1) {
        alert('❌ يرجى إدخال عدد الأقساط');
        return;
    }
    
    try {
        const installmentAmount = amount * (1 + interestRate / 100) / totalInstallments;
        const number = 'FIN-' + Date.now();
        const loan = {
            memberId: memberId,
            amount: amount,
            totalInstallments: totalInstallments,
            installmentAmount: installmentAmount,
            number: number,
            status: 'active',
            paid: 0,
            remaining: amount * (1 + interestRate / 100),
            date: new Date().toISOString().split('T')[0]
        };
        const id = await db.add('financing', loan);
        
        for (let i = 1; i <= totalInstallments; i++) {
            const dueDate = new Date();
            dueDate.setMonth(dueDate.getMonth() + i);
            await db.add('installments', {
                financingId: id,
                number: i,
                amount: installmentAmount,
                dueDate: dueDate.toISOString().split('T')[0],
                status: 'pending',
                paidAmount: 0
            });
        }
        
        const member = await db.get('members', memberId);
        await auth.logActivity(auth.currentUser.id, 'تمويل', `تمويل جديد للعضو ${member.fullName}`);
        closeLoanModal();
        loadLoansContent(document.getElementById('pageContent'));
        alert('✅ تم إضافة التمويل بنجاح');
        
    } catch (error) {
        console.error('❌ خطأ:', error);
        alert('❌ حدث خطأ: ' + error.message);
    }
});

// ================================================================
// عرض التمويل
// ================================================================
async function viewLoan(id) {
    const loan = await db.get('financing', id);
    if (!loan) return alert('❌ التمويل غير موجود');
    const member = await db.get('members', loan.memberId);
    const installments = await db.searchByIndex('installments', 'financingId', id);
    let msg = `📋 رقم التمويل: ${loan.number}\n👤 العضو: ${member?.fullName || 'غير معروف'}\n💰 المبلغ: ${loan.amount.toLocaleString()} ريال\n📊 الأقساط: ${loan.totalInstallments}\n✅ المسدد: ${(loan.paid || 0).toLocaleString()} ريال\n📉 المتبقي: ${(loan.remaining || 0).toLocaleString()} ريال\n📌 الحالة: ${loan.status === 'paid' ? 'مسدد' : 'مفتوح'}\n\n📋 الأقساط:\n`;
    installments.forEach((inst, i) => {
        msg += `${i+1}. #${inst.number} - ${inst.amount.toFixed(2)} ريال - ${inst.dueDate} - ${inst.status === 'paid' ? 'مدفوع' : 'معلق'}\n`;
    });
    alert(msg);
}

// ================================================================
// دفع القسط (الخصم التلقائي - مصحح)
// ================================================================
async function payInstallment(id) {
    const loan = await db.get('financing', id);
    if (!loan) return alert('❌ التمويل غير موجود');
    if (loan.status === 'paid') return alert('✅ التمويل مسدد بالكامل');

    const installments = await db.searchByIndex('installments', 'financingId', id);
    const pending = installments.filter(i => i.status === 'pending');
    if (!pending.length) return alert('❌ لا توجد أقساط مستحقة');

    const next = pending[0];
    const amount = next.amount;
    
    if (!confirm(`دفع القسط رقم ${next.number} بمبلغ ${amount.toFixed(2)} ريال؟`)) return;

    try {
        // 1. تحديث القسط
        next.status = 'paid';
        next.paidAmount = amount;
        next.paymentDate = new Date().toISOString().split('T')[0];
        await db.update('installments', next);

        // 2. تحديث التمويل (الخصم التلقائي)
        loan.paid = (loan.paid || 0) + amount;
        loan.remaining = (loan.remaining || 0) - amount;
        if (loan.remaining <= 0) loan.status = 'paid';
        await db.update('financing', loan);

        // 3. تسجيل النشاط
        const member = await db.get('members', loan.memberId);
        await auth.logActivity(auth.currentUser.id, 'قسط', 
            `دفع قسط رقم ${next.number} بمبلغ ${amount} للعضو ${member.fullName}`);

        // 4. تحديث الواجهة
        loadLoansContent(document.getElementById('pageContent'));
        alert(`✅ تم دفع القسط بنجاح\n💰 المبلغ: ${amount.toFixed(2)} ريال\n📉 المتبقي: ${loan.remaining.toFixed(2)} ريال`);
        
    } catch (error) {
        console.error('❌ خطأ:', error);
        alert('❌ حدث خطأ: ' + error.message);
    }
}

// ================================================================
// حذف التمويل
// ================================================================
async function deleteLoan(id) {
    if (!confirm('هل أنت متأكد من الحذف؟ سيتم حذف جميع الأقساط المرتبطة')) return;
    try {
        const installments = await db.searchByIndex('installments', 'financingId', id);
        for (const inst of installments) await db.delete('installments', inst.id);
        await db.delete('financing', id);
        loadLoansContent(document.getElementById('pageContent'));
    } catch (error) { alert('❌ خطأ في الحذف'); }
}

// ================================================================
// حساب قيمة القسط تلقائياً
// ================================================================
['lAmount', 'lInstallments', 'lInterest'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => {
        const amount = parseFloat(document.getElementById('lAmount').value) || 0;
        const installments = parseInt(document.getElementById('lInstallments').value) || 1;
        const interest = parseFloat(document.getElementById('lInterest').value) || 0;
        if (amount > 0 && installments > 0) {
            const total = amount * (1 + interest / 100);
            const installment = total / installments;
            document.getElementById('installmentAmount').textContent = installment.toFixed(2) + ' ريال';
        } else {
            document.getElementById('installmentAmount').textContent = '0.00 ريال';
        }
    });
});

// ================================================================
// محتوى الأقساط
// ================================================================
let installmentsData = [];

async function loadInstallmentsContent(container) {
    const members = await db.getAll('members') || [];
    const financing = await db.getAll('financing') || [];
    installmentsData = await db.getAll('installments') || [];
    const paid = installmentsData.filter(i => i.status === 'paid').length;
    const pending = installmentsData.filter(i => i.status === 'pending').length;
    const total = installmentsData.reduce((s, i) => s + i.amount, 0);

    container.innerHTML = `
        <div class="toolbar">
            <div class="toolbar-left">
                <select class="select-filter" id="instFilter" onchange="filterInstallments()">
                    <option value="all">جميع الأقساط</option>
                    <option value="paid">مدفوعة</option>
                    <option value="pending">معلقة</option>
                </select>
            </div>
            <div class="toolbar-right">
                <button class="btn-secondary" onclick="exportInstallments()"><i class="fas fa-file-export"></i> تصدير</button>
                <button class="btn-clear" onclick="clearAllData()"><i class="fas fa-trash-alt"></i> مسح البيانات</button>
            </div>
        </div>
        <div class="inst-stats">
            <div class="stat-card-mini"><span class="icon primary"><i class="fas fa-credit-card"></i></span><span class="number">${installmentsData.length}</span><span class="label">إجمالي الأقساط</span></div>
            <div class="stat-card-mini"><span class="icon success"><i class="fas fa-check-circle"></i></span><span class="number">${paid}</span><span class="label">مدفوعة</span></div>
            <div class="stat-card-mini"><span class="icon warning"><i class="fas fa-clock"></i></span><span class="number">${pending}</span><span class="label">معلقة</span></div>
            <div class="stat-card-mini"><span class="icon primary"><i class="fas fa-coins"></i></span><span class="number">${total.toFixed(2)}</span><span class="label">إجمالي المبالغ</span></div>
        </div>
        <div class="table-container">
            <div class="header"><h3><i class="fas fa-list"></i> جدول الأقساط</h3></div>
            <div style="overflow:auto;">
                <table class="data-table">
                    <thead><tr><th>#</th><th>رقم التمويل</th><th>العضو</th><th>القسط</th><th>المبلغ</th><th>تاريخ الاستحقاق</th><th>الحالة</th></tr></thead>
                    <tbody id="instTable">${renderInstallmentsTable(installmentsData, financing, members)}</tbody>
                </table>
            </div>
        </div>
    `;
}

function renderInstallmentsTable(installments, financing, members) {
    if (!installments.length) {
        return `<tr><td colspan="7" class="empty-state"><i class="fas fa-credit-card"></i><p>لا توجد أقساط</p></td></tr>`;
    }
    return installments.map((inst, i) => {
        const fin = financing.find(f => f.id === inst.financingId);
        const member = members.find(m => m.id === fin?.memberId);
        return `
            <tr>
                <td>${i + 1}</td>
                <td><span class="loan-number">${fin?.number || '-'}</span></td>
                <td><div class="member-info"><div class="member-avatar">${member?.fullName?.charAt(0) || '?'}</div><span>${member?.fullName || 'غير معروف'}</span></div></td>
                <td>#${inst.number}</td>
                <td>${inst.amount.toFixed(2)} ريال</td>
                <td>${inst.dueDate}</td>
                <td><span class="status-badge ${inst.status === 'paid' ? 'paid' : 'pending'}">${inst.status === 'paid' ? 'مدفوع' : 'معلق'}</span></td>
            </tr>
        `;
    }).join('');
}

function filterInstallments() {
    const status = document.getElementById('instFilter')?.value;
    const tbody = document.getElementById('instTable');
    if (!tbody) return;
    if (status && status !== 'all') {
        const filtered = installmentsData.filter(i => i.status === status);
        db.getAll('financing').then(financing => {
            db.getAll('members').then(members => {
                tbody.innerHTML = renderInstallmentsTable(filtered, financing, members);
            });
        });
    } else {
        db.getAll('financing').then(financing => {
            db.getAll('members').then(members => {
                tbody.innerHTML = renderInstallmentsTable(installmentsData, financing, members);
            });
        });
    }
}

function exportInstallments() {
    if (!installmentsData.length) return alert('لا توجد بيانات للتصدير');
    db.getAll('financing').then(financing => {
        db.getAll('members').then(members => {
            let csv = 'رقم التمويل,العضو,رقم القسط,المبلغ,تاريخ الاستحقاق,الحالة\n';
            installmentsData.forEach(inst => {
                const fin = financing.find(f => f.id === inst.financingId);
                const member = members.find(m => m.id === fin?.memberId);
                csv += `${fin?.number || '-'},${member?.fullName || 'غير معروف'},${inst.number},${inst.amount},${inst.dueDate},${inst.status === 'paid' ? 'مدفوع' : 'معلق'}\n`;
            });
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `installments_${new Date().toISOString().split('T')[0]}.csv`;
            link.click();
        });
    });
}

// ================================================================
// محتوى التقارير
// ================================================================
function loadReportsContent(container) {
    container.innerHTML = `
        <div class="reports-grid">
            <div class="report-card" onclick="generateReport('members')">
                <span class="icon primary"><i class="fas fa-users"></i></span>
                <h3>تقرير الأعضاء</h3>
                <p>عرض جميع الأعضاء</p>
            </div>
            <div class="report-card" onclick="generateReport('savings')">
                <span class="icon success"><i class="fas fa-coins"></i></span>
                <h3>تقرير المدخرات</h3>
                <p>عرض عمليات المدخرات</p>
            </div>
            <div class="report-card" onclick="generateReport('loans')">
                <span class="icon warning"><i class="fas fa-hand-holding-usd"></i></span>
                <h3>تقرير التمويلات</h3>
                <p>عرض جميع التمويلات</p>
            </div>
            <div class="report-card" onclick="generateReport('installments')">
                <span class="icon danger"><i class="fas fa-credit-card"></i></span>
                <h3>تقرير الأقساط</h3>
                <p>عرض الأقساط</p>
            </div>
            <div class="report-card" onclick="generateReport('financial')">
                <span class="icon primary"><i class="fas fa-chart-pie"></i></span>
                <h3>تقرير مالي</h3>
                <p>ملخص مالي كامل</p>
            </div>
            <div class="report-card" onclick="generateReport('debts')">
                <span class="icon danger"><i class="fas fa-exclamation-triangle"></i></span>
                <h3>تقرير الديون</h3>
                <p>عرض الديون والمتبقي</p>
            </div>
        </div>
        <div class="report-container" id="reportContainer">
            <div class="header"><h3><i class="fas fa-file-alt"></i> اختر تقريراً</h3></div>
            <div class="empty-report"><i class="fas fa-file-alt"></i><p>اضغط على أي تقرير لعرض البيانات</p></div>
        </div>
    `;
}

async function generateReport(type) {
    const container = document.getElementById('reportContainer');
    if (!container) return;

    try {
        let html = `<div class="header"><h3><i class="fas fa-file-alt"></i> ${getReportTitle(type)}</h3></div>`;

        switch (type) {
            case 'members': {
                const members = await db.getAll('members') || [];
                const totalSavings = members.reduce((s, m) => s + (m.savingsBalance || 0), 0);
                html += `
                    <div class="report-summary">
                        <div class="summary-item"><span class="label">إجمالي الأعضاء</span><span class="value">${members.length}</span></div>
                        <div class="summary-item"><span class="label">نشط</span><span class="value">${members.filter(m => (m.savingsBalance || 0) > 0).length}</span></div>
                        <div class="summary-item"><span class="label">إجمالي المدخرات</span><span class="value positive">${totalSavings.toLocaleString()}</span></div>
                    </div>
                    <div style="overflow:auto;max-height:350px;">
                        <table class="report-table">
                            <thead><tr><th>#</th><th>رقم العضو</th><th>الاسم</th><th>الهاتف</th><th>الرصيد</th></tr></thead>
                            <tbody>${members.map((m, i) => `
                                <tr><td>${i+1}</td><td>${m.memberNumber}</td><td>${m.fullName}</td><td>${m.phone || '-'}</td><td>${(m.savingsBalance || 0).toLocaleString()} ريال</td></tr>
                            `).join('')}</tbody>
                        </table>
                    </div>
                    <div class="report-actions">
                        <button class="pdf"><i class="fas fa-file-pdf"></i> PDF</button>
                        <button class="excel"><i class="fas fa-file-excel"></i> Excel</button>
                        <button class="print" onclick="window.print()"><i class="fas fa-print"></i> طباعة</button>
                    </div>
                `;
                break;
            }
            case 'savings': {
                const savings = await db.getAll('savings') || [];
                const members = await db.getAll('members') || [];
                const deposits = savings.filter(s => s.type === 'deposit').reduce((s, i) => s + i.amount, 0);
                const withdraws = savings.filter(s => s.type === 'withdraw').reduce((s, i) => s + i.amount, 0);
                html += `
                    <div class="report-summary">
                        <div class="summary-item"><span class="label">إجمالي الإيداعات</span><span class="value positive">${deposits.toLocaleString()}</span></div>
                        <div class="summary-item"><span class="label">إجمالي السحوبات</span><span class="value negative">${withdraws.toLocaleString()}</span></div>
                        <div class="summary-item"><span class="label">صافي المدخرات</span><span class="value ${deposits - withdraws >= 0 ? 'positive' : 'negative'}">${(deposits - withdraws).toLocaleString()}</span></div>
                    </div>
                    <div style="overflow:auto;max-height:350px;">
                        <table class="report-table">
                            <thead><tr><th>#</th><th>العضو</th><th>النوع</th><th>المبلغ</th><th>التاريخ</th></tr></thead>
                            <tbody>${savings.map((s, i) => {
                                const member = members.find(m => m.id === s.memberId);
                                const isDeposit = s.type === 'deposit';
                                return `
                                    <tr>
                                        <td>${i+1}</td>
                                        <td>${member?.fullName || 'غير معروف'}</td>
                                        <td><span style="padding:2px 12px;border-radius:12px;font-size:12px;${isDeposit ? 'background:rgba(16,185,129,0.1);color:var(--secondary-light);' : 'background:rgba(239,68,68,0.1);color:var(--danger-light);'}">${isDeposit ? 'إيداع' : 'سحب'}</span></td>
                                        <td style="${isDeposit ? 'color:var(--secondary-light);' : 'color:var(--danger-light);'}">${isDeposit ? '+' : '-'} ${s.amount.toLocaleString()} ريال</td>
                                        <td>${new Date(s.date).toLocaleDateString('ar-EG')}</td>
                                    </tr>
                                `;
                            }).join('')}</tbody>
                        </table>
                    </div>
                    <div class="report-actions">
                        <button class="pdf"><i class="fas fa-file-pdf"></i> PDF</button>
                        <button class="excel"><i class="fas fa-file-excel"></i> Excel</button>
                        <button class="print" onclick="window.print()"><i class="fas fa-print"></i> طباعة</button>
                    </div>
                `;
                break;
            }
            case 'loans': {
                const loans = await db.getAll('financing') || [];
                const members = await db.getAll('members') || [];
                const total = loans.reduce((s, i) => s + i.amount, 0);
                const remaining = loans.reduce((s, i) => s + (i.remaining || 0), 0);
                html += `
                    <div class="report-summary">
                        <div class="summary-item"><span class="label">إجمالي التمويلات</span><span class="value">${total.toLocaleString()}</span></div>
                        <div class="summary-item"><span class="label">مفتوحة</span><span class="value">${loans.filter(f => f.status === 'active').length}</span></div>
                        <div class="summary-item"><span class="label">مسددة</span><span class="value positive">${loans.filter(f => f.status === 'paid').length}</span></div>
                        <div class="summary-item"><span class="label">المتبقي</span><span class="value negative">${remaining.toLocaleString()}</span></div>
                    </div>
                    <div style="overflow:auto;max-height:350px;">
                        <table class="report-table">
                            <thead><tr><th>#</th><th>رقم التمويل</th><th>العضو</th><th>المبلغ</th><th>الأقساط</th><th>المتبقي</th><th>الحالة</th></tr></thead>
                            <tbody>${loans.map((f, i) => {
                                const member = members.find(m => m.id === f.memberId);
                                return `
                                    <tr>
                                        <td>${i+1}</td>
                                        <td style="color:var(--primary-light);">${f.number}</td>
                                        <td>${member?.fullName || 'غير معروف'}</td>
                                        <td>${f.amount.toLocaleString()} ريال</td>
                                        <td>${f.totalInstallments}</td>
                                        <td style="${(f.remaining || 0) > 0 ? 'color:var(--danger-light);' : 'color:var(--secondary-light);'}">${(f.remaining || 0).toLocaleString()} ريال</td>
                                        <td><span style="padding:2px 12px;border-radius:12px;font-size:12px;${f.status === 'paid' ? 'background:rgba(16,185,129,0.1);color:var(--secondary-light);' : 'background:rgba(108,60,225,0.1);color:var(--primary-light);'}">${f.status === 'paid' ? 'مسدد' : 'مفتوح'}</span></td>
                                    </tr>
                                `;
                            }).join('')}</tbody>
                        </table>
                    </div>
                    <div class="report-actions">
                        <button class="pdf"><i class="fas fa-file-pdf"></i> PDF</button>
                        <button class="excel"><i class="fas fa-file-excel"></i> Excel</button>
                        <button class="print" onclick="window.print()"><i class="fas fa-print"></i> طباعة</button>
                    </div>
                `;
                break;
            }
            case 'installments': {
                const installments = await db.getAll('installments') || [];
                const financing = await db.getAll('financing') || [];
                const members = await db.getAll('members') || [];
                const paid = installments.filter(i => i.status === 'paid').length;
                const pending = installments.filter(i => i.status === 'pending').length;
                const total = installments.reduce((s, i) => s + i.amount, 0);
                html += `
                    <div class="report-summary">
                        <div class="summary-item"><span class="label">إجمالي الأقساط</span><span class="value">${installments.length}</span></div>
                        <div class="summary-item"><span class="label">مدفوعة</span><span class="value positive">${paid}</span></div>
                        <div class="summary-item"><span class="label">معلقة</span><span class="value negative">${pending}</span></div>
                        <div class="summary-item"><span class="label">إجمالي المبالغ</span><span class="value">${total.toFixed(2)}</span></div>
                    </div>
                    <div style="overflow:auto;max-height:350px;">
                        <table class="report-table">
                            <thead><tr><th>#</th><th>رقم التمويل</th><th>العضو</th><th>القسط</th><th>المبلغ</th><th>تاريخ الاستحقاق</th><th>الحالة</th></tr></thead>
                            <tbody>${installments.map((inst, i) => {
                                const fin = financing.find(f => f.id === inst.financingId);
                                const member = members.find(m => m.id === fin?.memberId);
                                return `
                                    <tr>
                                        <td>${i+1}</td>
                                        <td style="color:var(--primary-light);">${fin?.number || '-'}</td>
                                        <td>${member?.fullName || 'غير معروف'}</td>
                                        <td>#${inst.number}</td>
                                        <td>${inst.amount.toFixed(2)} ريال</td>
                                        <td>${inst.dueDate}</td>
                                        <td><span style="padding:2px 12px;border-radius:12px;font-size:12px;${inst.status === 'paid' ? 'background:rgba(16,185,129,0.1);color:var(--secondary-light);' : 'background:rgba(245,158,11,0.1);color:var(--accent-light);'}">${inst.status === 'paid' ? 'مدفوع' : 'معلق'}</span></td>
                                    </tr>
                                `;
                            }).join('')}</tbody>
                        </table>
                    </div>
                    <div class="report-actions">
                        <button class="pdf"><i class="fas fa-file-pdf"></i> PDF</button>
                        <button class="excel"><i class="fas fa-file-excel"></i> Excel</button>
                        <button class="print" onclick="window.print()"><i class="fas fa-print"></i> طباعة</button>
                    </div>
                `;
                break;
            }
            case 'financial': {
                const members = await db.getAll('members') || [];
                const savings = await db.getAll('savings') || [];
                const loans = await db.getAll('financing') || [];
                const installments = await db.getAll('installments') || [];
                const totalSavings = savings.reduce((s, i) => s + (i.type === 'deposit' ? i.amount : -i.amount), 0);
                const totalLoans = loans.reduce((s, i) => s + i.amount, 0);
                const totalPaid = installments.filter(i => i.status === 'paid').reduce((s, i) => s + i.amount, 0);
                const totalRemaining = loans.reduce((s, i) => s + (i.remaining || 0), 0);
                html += `
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:15px;margin-bottom:20px;">
                        <div style="background:rgba(108,60,225,0.05);padding:18px;border-radius:12px;text-align:center;border:1px solid rgba(108,60,225,0.08);">
                            <span style="display:block;color:var(--primary-light);font-size:24px;font-weight:800;">${totalSavings.toLocaleString()}</span>
                            <span style="color:rgba(255,255,255,0.4);font-size:12px;">إجمالي المدخرات</span>
                        </div>
                        <div style="background:rgba(255,255,255,0.02);padding:18px;border-radius:12px;text-align:center;border:1px solid var(--border);">
                            <span style="display:block;color:white;font-size:24px;font-weight:800;">${totalLoans.toLocaleString()}</span>
                            <span style="color:rgba(255,255,255,0.4);font-size:12px;">إجمالي التمويلات</span>
                        </div>
                        <div style="background:rgba(16,185,129,0.05);padding:18px;border-radius:12px;text-align:center;border:1px solid rgba(16,185,129,0.08);">
                            <span style="display:block;color:var(--secondary-light);font-size:24px;font-weight:800;">${totalPaid.toFixed(2)}</span>
                            <span style="color:rgba(255,255,255,0.4);font-size:12px;">إجمالي المسدد</span>
                        </div>
                        <div style="background:rgba(239,68,68,0.05);padding:18px;border-radius:12px;text-align:center;border:1px solid rgba(239,68,68,0.08);">
                            <span style="display:block;color:var(--danger-light);font-size:24px;font-weight:800;">${totalRemaining.toLocaleString()}</span>
                            <span style="color:rgba(255,255,255,0.4);font-size:12px;">إجمالي المتبقي</span>
                        </div>
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:15px;">
                        <div style="background:rgba(255,255,255,0.02);padding:15px;border-radius:10px;text-align:center;">
                            <span style="color:rgba(255,255,255,0.4);font-size:13px;">نسبة التحصيل</span>
                            <div style="background:rgba(255,255,255,0.05);border-radius:10px;height:16px;overflow:hidden;margin-top:6px;">
                                <div style="background:var(--gradient);height:100%;width:${totalLoans > 0 ? (totalPaid / totalLoans * 100).toFixed(1) : 0}%;transition:width 1s ease;"></div>
                            </div>
                            <span style="display:block;color:white;font-size:18px;font-weight:700;margin-top:4px;">${totalLoans > 0 ? (totalPaid / totalLoans * 100).toFixed(1) : 0}%</span>
                        </div>
                        <div style="background:rgba(255,255,255,0.02);padding:15px;border-radius:10px;text-align:center;">
                            <span style="color:rgba(255,255,255,0.4);font-size:13px;">نسبة المتبقي</span>
                            <div style="background:rgba(255,255,255,0.05);border-radius:10px;height:16px;overflow:hidden;margin-top:6px;">
                                <div style="background:var(--gradient-danger);height:100%;width:${totalLoans > 0 ? (totalRemaining / totalLoans * 100).toFixed(1) : 0}%;transition:width 1s ease;"></div>
                            </div>
                            <span style="display:block;color:white;font-size:18px;font-weight:700;margin-top:4px;">${totalLoans > 0 ? (totalRemaining / totalLoans * 100).toFixed(1) : 0}%</span>
                        </div>
                    </div>
                    <div class="report-actions">
                        <button class="pdf"><i class="fas fa-file-pdf"></i> PDF</button>
                        <button class="excel"><i class="fas fa-file-excel"></i> Excel</button>
                        <button class="print" onclick="window.print()"><i class="fas fa-print"></i> طباعة</button>
                    </div>
                `;
                break;
            }
            case 'debts': {
                const loans = await db.getAll('financing') || [];
                const members = await db.getAll('members') || [];
                const active = loans.filter(f => f.status === 'active');
                const totalDebt = active.reduce((s, i) => s + (i.remaining || 0), 0);
                html += `
                    <div class="report-summary">
                        <div class="summary-item"><span class="label">إجمالي الديون</span><span class="value negative">${totalDebt.toLocaleString()}</span></div>
                        <div class="summary-item"><span class="label">عدد المدينين</span><span class="value">${active.length}</span></div>
                        <div class="summary-item"><span class="label">متوسط الدين</span><span class="value">${active.length > 0 ? (totalDebt / active.length).toFixed(2) : 0}</span></div>
                    </div>
                    <div style="overflow:auto;max-height:350px;">
                        <table class="report-table">
                            <thead><tr><th>#</th><th>رقم التمويل</th><th>العضو</th><th>المبلغ الكلي</th><th>المسدد</th><th>المتبقي</th><th>الأقساط</th></tr></thead>
                            <tbody>${active.map((f, i) => {
                                const member = members.find(m => m.id === f.memberId);
                                return `
                                    <tr>
                                        <td>${i+1}</td>
                                        <td style="color:var(--primary-light);">${f.number}</td>
                                        <td>${member?.fullName || 'غير معروف'}</td>
                                        <td>${f.amount.toLocaleString()} ريال</td>
                                        <td style="color:var(--secondary-light);">${(f.paid || 0).toLocaleString()} ريال</td>
                                        <td style="color:var(--danger-light);font-weight:700;">${(f.remaining || 0).toLocaleString()} ريال</td>
                                        <td>${f.totalInstallments}</td>
                                    </tr>
                                `;
                            }).join('')}</tbody>
                        </table>
                    </div>
                    <div class="report-actions">
                        <button class="pdf"><i class="fas fa-file-pdf"></i> PDF</button>
                        <button class="excel"><i class="fas fa-file-excel"></i> Excel</button>
                        <button class="print" onclick="window.print()"><i class="fas fa-print"></i> طباعة</button>
                    </div>
                `;
                break;
            }
        }

        container.innerHTML = html;
    } catch (error) {
        container.innerHTML = `<div class="empty-report"><i class="fas fa-exclamation-triangle" style="color:var(--danger-light);"></i><p>حدث خطأ: ${error.message}</p></div>`;
    }
}

function getReportTitle(type) {
    const titles = {
        'members': 'تقرير الأعضاء',
        'savings': 'تقرير المدخرات',
        'loans': 'تقرير التمويلات',
        'installments': 'تقرير الأقساط',
        'financial': 'تقرير مالي',
        'debts': 'تقرير الديون'
    };
    return titles[type] || 'تقرير';
}

// ================================================================
// محتوى الإعدادات
// ================================================================
async function loadSettingsContent(container) {
    const orgName = await db.getSetting('orgName') || 'جمعية المدخرات والتمويل';
    const currency = await db.getSetting('currency') || 'ريال';
    const interestRate = await db.getSetting('interestRate') || '5';
    const maxInstallments = await db.getSetting('maxInstallments') || '24';

    const members = await db.getAll('members') || [];
    const transactions = await db.getAll('transactions') || [];
    const loans = await db.getAll('financing') || [];
    const installments = await db.getAll('installments') || [];

    container.innerHTML = `
        <div class="settings-grid">
            <div class="settings-card">
                <h3><i class="fas fa-sliders-h"></i> الإعدادات العامة</h3>
                <form id="settingsForm">
                    <div class="form-group"><label>اسم الجمعية</label><input type="text" id="sOrgName" value="${orgName}"></div>
                    <div class="form-group"><label>العملة</label><input type="text" id="sCurrency" value="${currency}"></div>
                    <div class="form-group"><label>نسبة الفائدة %</label><input type="number" id="sInterestRate" value="${interestRate}" step="0.1"></div>
                    <div class="form-group"><label>الحد الأقصى للأقساط</label><input type="number" id="sMaxInstallments" value="${maxInstallments}"></div>
                    <button type="submit" class="btn-save"><i class="fas fa-save"></i> حفظ</button>
                </form>
            </div>

            <div class="settings-card">
                <h3><i class="fas fa-palette"></i> المظهر</h3>
                <div style="margin-bottom:15px;">
                    <label style="color:var(--text-muted);font-size:13px;display:block;margin-bottom:8px;">الوضع</label>
                    <div class="theme-options">
                        <button onclick="setTheme('dark')" class="active"><i class="fas fa-moon"></i> ليلي</button>
                        <button onclick="setTheme('light')"><i class="fas fa-sun"></i> فاتح</button>
                    </div>
                </div>
                <div>
                    <label style="color:var(--text-muted);font-size:13px;display:block;margin-bottom:8px;">اللون الأساسي</label>
                    <div class="color-options">
                        <button class="color-btn active" style="background:#6C3CE1" onclick="setColor('#6C3CE1')"></button>
                        <button class="color-btn" style="background:#10B981" onclick="setColor('#10B981')"></button>
                        <button class="color-btn" style="background:#EF4444" onclick="setColor('#EF4444')"></button>
                        <button class="color-btn" style="background:#F59E0B" onclick="setColor('#F59E0B')"></button>
                        <button class="color-btn" style="background:#3B82F6" onclick="setColor('#3B82F6')"></button>
                        <button class="color-btn" style="background:#EC4899" onclick="setColor('#EC4899')"></button>
                    </div>
                </div>
            </div>

            <div class="settings-card">
                <h3><i class="fas fa-database"></i> النسخ الاحتياطي</h3>
                <div class="backup-actions">
                    <button class="backup" onclick="createBackup()"><i class="fas fa-download"></i> إنشاء نسخة</button>
                    <button class="restore" onclick="restoreBackup()"><i class="fas fa-upload"></i> استعادة</button>
                    <button class="reset" onclick="resetSystem()"><i class="fas fa-exclamation-triangle"></i> إعادة تعيين</button>
                </div>
                <input type="file" id="backupFile" accept=".json" style="display:none" onchange="handleRestore(event)">
                <div style="margin-top:12px;padding:12px;background:rgba(255,255,255,0.02);border-radius:10px;border:1px solid var(--border);">
                    <p style="color:var(--text-muted);font-size:12px;margin:0;"><i class="fas fa-info-circle" style="color:var(--primary-light);"></i> النسخ الاحتياطية يتم حفظها في ملفات JSON</p>
                </div>
            </div>

            <div class="settings-card">
                <h3><i class="fas fa-info-circle"></i> معلومات النظام</h3>
                <div class="info-row"><span class="label">الإصدار</span><span class="value">2.0.0</span></div>
                <div class="info-row"><span class="label">قاعدة البيانات</span><span class="value">LocalStorage</span></div>
                <div class="info-row"><span class="label">عدد الأعضاء</span><span class="value">${members.length}</span></div>
                <div class="info-row"><span class="label">عدد العمليات</span><span class="value">${transactions.length}</span></div>
                <div class="info-row"><span class="label">عدد التمويلات</span><span class="value">${loans.length}</span></div>
                <div class="info-row"><span class="label">عدد الأقساط</span><span class="value">${installments.length}</span></div>
                <div class="info-row"><span class="label">برمجة وتطوير</span><span class="value" style="color:var(--primary-light);">مازن عبد المعز</span></div>
                <div class="info-row" style="border-bottom: none; padding-top: 10px;">
                    <button class="btn-clear" onclick="clearAllData()" style="width:100%;justify-content:center;margin-top:5px;">
                        <i class="fas fa-trash-alt"></i> مسح جميع البيانات
                    </button>
                </div>
            </div>
        </div>
    `;

    document.getElementById('settingsForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        await db.setSetting('orgName', document.getElementById('sOrgName').value);
        await db.setSetting('currency', document.getElementById('sCurrency').value);
        await db.setSetting('interestRate', document.getElementById('sInterestRate').value);
        await db.setSetting('maxInstallments', document.getElementById('sMaxInstallments').value);
        showToast('✅ تم حفظ الإعدادات');
    });
}

// ================================================================
// دوال الإعدادات
// ================================================================
function setTheme(theme) {
    document.querySelectorAll('.theme-options button').forEach(b => b.classList.remove('active'));
    if (theme === 'light') {
        document.body.classList.add('light-mode');
        document.querySelector('.theme-options button:nth-child(2)')?.classList.add('active');
    } else {
        document.body.classList.remove('light-mode');
        document.querySelector('.theme-options button:nth-child(1)')?.classList.add('active');
    }
    localStorage.setItem('theme', theme);
    showToast('✅ تم تغيير المظهر');
}

function setColor(color) {
    document.documentElement.style.setProperty('--primary', color);
    document.documentElement.style.setProperty('--primary-light', color);
    localStorage.setItem('primaryColor', color);
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
    document.querySelector(`.color-btn[style*="${color}"]`)?.classList.add('active');
    showToast('✅ تم تغيير اللون الأساسي');
}

async function createBackup() {
    try {
        const data = await db.exportData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `backup_${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        showToast('✅ تم إنشاء النسخة الاحتياطية');
    } catch (error) { showToast('❌ حدث خطأ: ' + error.message, 'error'); }
}

function restoreBackup() { document.getElementById('backupFile').click(); }

async function handleRestore(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (!confirm('سيتم استبدال جميع البيانات. هل أنت متأكد؟')) return;
    try {
        const text = await file.text();
        const data = JSON.parse(text);
        const stores = ['users', 'members', 'savings', 'financing', 'installments', 'transactions', 'activityLog'];
        for (const store of stores) {
            if (data[store]) {
                localStorage.setItem(store, JSON.stringify(data[store]));
            }
        }
        showToast('✅ تم استعادة البيانات بنجاح');
        setTimeout(() => location.reload(), 1000);
    } catch (error) { showToast('❌ الملف غير صالح: ' + error.message, 'error'); }
    event.target.value = '';
}

async function resetSystem() {
    if (!confirm('⚠️ تحذير: سيتم حذف جميع البيانات. هل أنت متأكد؟')) return;
    if (!confirm('⚠️ تأكيد نهائي؟')) return;
    try {
        await db.clearAll();
        await db.add('users', {
            username: 'admin',
            password: 'admin123',
            fullName: 'مدير النظام',
            role: 'admin',
            createdAt: new Date().toISOString()
        });
        showToast('✅ تم إعادة تعيين النظام');
        setTimeout(() => location.reload(), 1500);
    } catch (error) { showToast('❌ حدث خطأ: ' + error.message, 'error'); }
}

function showToast(message, type = 'success') {
    const colors = { success: 'rgba(16,185,129,0.1)', error: 'rgba(239,68,68,0.1)', info: 'rgba(59,130,246,0.1)' };
    const borderColors = { success: '#10B981', error: '#EF4444', info: '#3B82F6' };
    const textColors = { success: '#10B981', error: '#EF4444', info: '#3B82F6' };
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed; top: 20px; left: 50%; transform: translateX(-50%);
        background: ${colors[type] || colors.success};
        border: 1px solid ${borderColors[type] || borderColors.success};
        color: ${textColors[type] || textColors.success};
        padding: 12px 25px; border-radius: 10px; font-size: 14px; font-weight: 500;
        z-index: 9999; backdrop-filter: blur(20px); animation: fadeIn 0.3s ease;
        max-width: 90%; font-family: 'Tajawal', sans-serif;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.5s'; setTimeout(() => toast.remove(), 500); }, 3000);
}

// ================================================================
// محتوى عن النظام
// ================================================================
function loadAboutContent(container) {
    container.innerHTML = `
        <div class="about-container">
            <div class="about-header">
                <div class="logo-big"><i class="fas fa-university"></i></div>
                <h1>نظام جمعية المدخرات والتمويل</h1>
                <p>نظام متكامل لإدارة المدخرات والتمويل والأقساط</p>
                <span class="version">الإصدار 2.0.0</span>
            </div>
            <div class="about-grid">
                <div class="about-card"><span class="icon primary"><i class="fas fa-users"></i></span><h3>إدارة الأعضاء</h3><p>إضافة وتعديل وحذف وبحث</p></div>
                <div class="about-card"><span class="icon success"><i class="fas fa-coins"></i></span><h3>نظام المدخرات</h3><p>إيداع وسحب مع تحديث الرصيد</p></div>
                <div class="about-card"><span class="icon warning"><i class="fas fa-hand-holding-usd"></i></span><h3>نظام التمويل</h3><p>تمويل مع جدولة الأقساط</p></div>
                <div class="about-card"><span class="icon danger"><i class="fas fa-credit-card"></i></span><h3>نظام الأقساط</h3><p>تتبع المدفوعات والمتبقي</p></div>
                <div class="about-card"><span class="icon primary"><i class="fas fa-chart-bar"></i></span><h3>التقارير</h3><p>تقارير متنوعة مع تصدير</p></div>
                <div class="about-card"><span class="icon success"><i class="fas fa-database"></i></span><h3>النسخ الاحتياطي</h3><p>إنشاء واستعادة النسخ</p></div>
            </div>
            <div class="about-info">
                <h3><i class="fas fa-info-circle"></i> معلومات النظام</h3>
                <div class="info-row"><span class="label">اسم المشروع</span><span class="value">نظام جمعية المدخرات والتمويل</span></div>
                <div class="info-row"><span class="label">الإصدار</span><span class="value">2.0.0</span></div>
                <div class="info-row"><span class="label">قاعدة البيانات</span><span class="value">LocalStorage</span></div>
                <div class="info-row"><span class="label">الواجهة</span><span class="value">HTML + CSS + JavaScript</span></div>
                <div class="info-row"><span class="label">اللغة</span><span class="value">العربية</span></div>
                <div class="info-row" style="border-bottom: none; padding-top: 10px;">
                    <button class="btn-clear" onclick="clearAllData()" style="width:100%;justify-content:center;">
                        <i class="fas fa-trash-alt"></i> مسح جميع البيانات
                    </button>
                </div>
            </div>
            <div class="about-info">
                <h3><i class="fas fa-code"></i> التقنيات المستخدمة</h3>
                <div class="tech-tags">
                    <span class="tech-tag">HTML5</span>
                    <span class="tech-tag">CSS3</span>
                    <span class="tech-tag">JavaScript</span>
                    <span class="tech-tag">LocalStorage</span>
                    <span class="tech-tag">Font Awesome</span>
                    <span class="tech-tag">تصميم متجاوب</span>
                    <span class="tech-tag">ES6</span>
                </div>
            </div>
            <div class="about-footer">
                <p>© 2024 نظام جمعية المدخرات والتمويل - جميع الحقوق محفوظة</p>
                <span class="developer-name">برمجة وتطوير: مازن عبد المعز</span>
                <div class="social">
                    <a href="#" title="GitHub"><i class="fab fa-github"></i></a>
                    <a href="#" title="LinkedIn"><i class="fab fa-linkedin"></i></a>
                    <a href="#" title="Twitter"><i class="fab fa-twitter"></i></a>
                </div>
            </div>
        </div>
    `;
}

// ================================================================
// تهيئة النظام الرئيسية
// ================================================================
document.addEventListener('DOMContentLoaded', async function() {
    createParticles();

    await db.init();
    await auth.init();

    const users = await db.getAll('users');
    if (users.length === 0) {
        await db.add('users', {
            username: 'admin',
            password: 'admin123',
            fullName: 'مدير النظام',
            role: 'admin',
            createdAt: new Date().toISOString()
        });
    }

    const sessionValid = await auth.checkSession();
    if (sessionValid) {
        document.getElementById('loginPage').classList.remove('active');
        document.getElementById('dashboardPage').classList.add('active');
        const user = auth.getCurrentUser();
        if (user) {
            document.getElementById('userName').textContent = user.fullName;
            document.getElementById('userRole').textContent = user.role === 'admin' ? 'مدير' : 'مستخدم';
            document.getElementById('userAvatar').textContent = user.fullName?.charAt(0) || 'م';
        }
        loadDashboardContent(document.getElementById('pageContent'));
    }

    document.getElementById('loginForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value.trim();
        const loginBtn = document.getElementById('loginBtn');

        document.getElementById('loginAlert').style.display = 'none';

        if (!username || !password) {
            showAlert('يرجى إدخال اسم المستخدم وكلمة المرور', 'error');
            return;
        }

        loginBtn.disabled = true;
        loginBtn.innerHTML = '<span class="spinner"></span> جاري تسجيل الدخول...';

        try {
            const user = await auth.login(username, password);
            if (user) {
                showAlert('✅ تم تسجيل الدخول بنجاح... جاري التحويل', 'success');
                document.getElementById('loginPage').classList.remove('active');
                document.getElementById('dashboardPage').classList.add('active');
                document.getElementById('userName').textContent = user.fullName;
                document.getElementById('userRole').textContent = user.role === 'admin' ? 'مدير' : 'مستخدم';
                document.getElementById('userAvatar').textContent = user.fullName?.charAt(0) || 'م';
                loadDashboardContent(document.getElementById('pageContent'));
                loginBtn.disabled = false;
                loginBtn.innerHTML = `
                    <span class="btn-text">تسجيل الدخول</span>
                    <span class="btn-icon"><i class="fas fa-arrow-left"></i></span>
                `;
            }
        } catch (error) {
            showAlert(error.message || '❌ فشل تسجيل الدخول', 'error');
            loginBtn.disabled = false;
            loginBtn.innerHTML = `
                <span class="btn-text">تسجيل الدخول</span>
                <span class="btn-icon"><i class="fas fa-arrow-left"></i></span>
            `;
        }
    });

    document.getElementById('menuToggle').addEventListener('click', function() {
        document.getElementById('sidebar').classList.toggle('open');
    });

    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.add('light-mode');
        document.querySelector('.theme-toggle i').className = 'fas fa-sun';
    }

    const now = new Date();
    document.getElementById('currentDate').textContent = now.toLocaleDateString('ar-EG', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
});

// ================================================================
// دوال مساعدة
// ================================================================
function createParticles() {
    const container = document.getElementById('bgParticles');
    if (!container) return;
    for (let i = 0; i < 50; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.width = (Math.random() * 3 + 1) + 'px';
        particle.style.height = particle.style.width;
        particle.style.animationDuration = (Math.random() * 30 + 20) + 's';
        particle.style.animationDelay = (Math.random() * 25) + 's';
        particle.style.opacity = Math.random() * 0.3 + 0.1;
        container.appendChild(particle);
    }
}

function logout() {
    if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
        auth.logout();
    }
}

console.log('🚀 نظام جمعية المدخرات والتمويل - النسخة العملاقة جاهز!');
console.log('👤 المستخدم الافتراضي: admin / admin123');
console.log('💻 برمجة وتطوير: مازن عبد المعز');