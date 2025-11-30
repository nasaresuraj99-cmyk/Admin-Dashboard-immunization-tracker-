// Global variables
let currentAdmin = null;
let allUsers = [];
let allFacilityData = [];
let filteredUsers = [];
let filteredFacilityData = [];

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeFirebaseAuth();
    setupEventListeners();
});

// Firebase Authentication
function initializeFirebaseAuth() {
    if (!window.firebase) {
        console.error('Firebase not loaded');
        return;
    }

    const { onAuthStateChanged, auth } = window.firebase;
    
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            // User is signed in, check if admin
            try {
                const isAdmin = await checkAdminRole(user.uid);
                if (isAdmin) {
                    currentAdmin = user;
                    showAdminDashboard();
                    await loadAllData();
                } else {
                    showNotification('Access denied: Admin privileges required', 'error');
                    await logout();
                }
            } catch (error) {
                console.error('Error checking admin role:', error);
                showNotification('Error verifying admin access', 'error');
            }
        } else {
            // User is signed out
            currentAdmin = null;
            showAuthScreen();
        }
    });
}

// Check if user has admin role
async function checkAdminRole(uid) {
    try {
        const { doc, getDoc, db } = window.firebase;
        const userDoc = await getDoc(doc(db, 'users', uid));
        
        if (userDoc.exists()) {
            const userData = userDoc.data();
            return userData.role === 'admin';
        }
        return false;
    } catch (error) {
        console.error('Error checking admin role:', error);
        return false;
    }
}

// Setup event listeners
function setupEventListeners() {
    // Login form
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    
    // Create user form
    document.getElementById('createUserForm').addEventListener('submit', handleCreateUser);
    
    // Edit user form
    document.getElementById('editUserForm').addEventListener('submit', handleEditUser);
    
    // Create facility data form
    document.getElementById('createFacilityDataForm').addEventListener('submit', handleCreateFacilityData);
    
    // Edit facility data form
    document.getElementById('editFacilityDataForm').addEventListener('submit', handleEditFacilityData);
}

// Authentication handlers
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const loginButton = document.getElementById('loginButton');
    
    // Show loading state
    loginButton.disabled = true;
    loginButton.textContent = 'Logging in...';
    
    try {
        const { signInWithEmailAndPassword, auth } = window.firebase;
        await signInWithEmailAndPassword(auth, email, password);
        // Auth state change will handle the rest
    } catch (error) {
        let errorMessage = 'Login failed. Please check your credentials.';
        
        switch (error.code) {
            case 'auth/user-not-found':
                errorMessage = 'No admin account found with this email.';
                break;
            case 'auth/wrong-password':
                errorMessage = 'Invalid password.';
                break;
            case 'auth/invalid-email':
                errorMessage = 'Invalid email address.';
                break;
            case 'auth/too-many-requests':
                errorMessage = 'Too many failed attempts. Please try again later.';
                break;
        }
        
        showNotification(errorMessage, 'error', 'authNotification');
    } finally {
        // Reset button state
        loginButton.disabled = false;
        loginButton.textContent = 'Login';
    }
}

async function logout() {
    try {
        const { signOut, auth } = window.firebase;
        await signOut(auth);
        showNotification('Logged out successfully', 'success');
    } catch (error) {
        console.error('Logout error:', error);
    }
}

// UI Management
function showAuthScreen() {
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('adminDashboard').style.display = 'none';
}

function showAdminDashboard() {
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('adminDashboard').style.display = 'block';
    
    // Update user info
    document.getElementById('userInfo').textContent = currentAdmin.email;
}

function showSection(sectionId) {
    // Hide all sections
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => {
        section.classList.remove('active');
    });
    
    // Remove active class from all tabs
    const tabs = document.querySelectorAll('.nav-tab');
    tabs.forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Show the selected section and activate the tab
    document.getElementById(sectionId).classList.add('active');
    event.currentTarget.classList.add('active');
    
    // Load section-specific data
    switch(sectionId) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'users':
            loadUsersData();
            break;
        case 'facilityData':
            loadFacilityData();
            break;
        case 'reports':
            loadReportsData();
            break;
    }
}

// Data Loading Functions
async function loadAllData() {
    showLoading(true);
    try {
        await Promise.all([
            loadUsersData(),
            loadFacilityData(),
            loadDashboardData()
        ]);
    } catch (error) {
        console.error('Error loading data:', error);
        showNotification('Error loading data', 'error');
    } finally {
        showLoading(false);
    }
}

async function loadUsersData() {
    try {
        const { collection, getDocs, db } = window.firebase;
        const usersSnapshot = await getDocs(collection(db, 'users'));
        
        allUsers = [];
        usersSnapshot.forEach(doc => {
            allUsers.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        filteredUsers = [...allUsers];
        renderUsersTable();
        updateUserFilters();
    } catch (error) {
        console.error('Error loading users:', error);
        throw error;
    }
}

async function loadFacilityData() {
    try {
        // This would typically come from your facility data collection
        // For now, we'll create some sample data and also extract from users
        const sampleFacilityData = [
            {
                id: '1',
                facilityName: 'Korle Bu Teaching Hospital',
                district: 'Accra Metropolitan',
                region: 'Greater Accra',
                contact: '0302-665401',
                childrenCount: 1250,
                lastUpdated: new Date().toISOString()
            },
            {
                id: '2',
                facilityName: 'Komfo Anokye Teaching Hospital',
                district: 'Kumasi Metropolitan',
                region: 'Ashanti',
                contact: '0322-023456',
                childrenCount: 980,
                lastUpdated: new Date().toISOString()
            }
        ];

        // Also extract facility data from users
        const userFacilities = allUsers.reduce((facilities, user) => {
            if (user.facilityName && !facilities.some(f => f.facilityName === user.facilityName)) {
                facilities.push({
                    id: `user_${user.id}`,
                    facilityName: user.facilityName,
                    district: 'Various',
                    region: 'Various',
                    contact: 'N/A',
                    childrenCount: 0,
                    lastUpdated: user.lastUpdated || new Date().toISOString()
                });
            }
            return facilities;
        }, []);

        allFacilityData = [...sampleFacilityData, ...userFacilities];
        filteredFacilityData = [...allFacilityData];
        renderFacilityDataTable();
        updateFacilityFilters();
    } catch (error) {
        console.error('Error loading facility data:', error);
        throw error;
    }
}

async function loadDashboardData() {
    const stats = {
        totalUsers: allUsers.length,
        totalAdmins: allUsers.filter(user => user.role === 'admin').length,
        totalFacilities: allFacilityData.length,
        activeUsers: allUsers.length, // Simplified - you might want to track active sessions
        recentRegistrations: allUsers.filter(user => {
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            return new Date(user.createdAt) > weekAgo;
        }).length
    };

    renderStats(stats);
    renderRecentActivity();
}

// Render Functions
function renderStats(stats) {
    const statsGrid = document.getElementById('statsGrid');
    statsGrid.innerHTML = `
        <div class="stat-card">
            <div class="stat-value">${stats.totalUsers}</div>
            <div class="stat-label">Total Users</div>
        </div>
        <div class="stat-card">
            <div class="stat-value">${stats.totalAdmins}</div>
            <div class="stat-label">Administrators</div>
        </div>
        <div class="stat-card">
            <div class="stat-value">${stats.totalFacilities}</div>
            <div class="stat-label">Facilities</div>
        </div>
        <div class="stat-card">
            <div class="stat-value">${stats.recentRegistrations}</div>
            <div class="stat-label">New Users (7 days)</div>
        </div>
    `;
}

function renderRecentActivity() {
    const recentActivity = document.getElementById('recentActivity');
    const recentUsers = allUsers
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);
    
    if (recentUsers.length === 0) {
        recentActivity.innerHTML = '<p>No recent activity</p>';
        return;
    }
    
    const activityHTML = recentUsers.map(user => `
        <div style="padding: 0.5rem 0; border-bottom: 1px solid #F1F5F9;">
            <strong>${user.name || user.email}</strong> 
            <span class="badge ${user.role === 'admin' ? 'badge-warning' : 'badge-info'}">${user.role}</span>
            <br>
            <small>${user.facilityName} • ${formatDate(user.createdAt)}</small>
        </div>
    `).join('');
    
    recentActivity.innerHTML = activityHTML;
}

function renderUsersTable() {
    const tbody = document.getElementById('usersTableBody');
    
    if (filteredUsers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 2rem;">No users found</td></tr>';
        return;
    }
    
    tbody.innerHTML = filteredUsers.map(user => `
        <tr>
            <td>${user.name || 'N/A'}</td>
            <td>${user.email}</td>
            <td>
                <span class="badge ${user.role === 'admin' ? 'badge-warning' : 'badge-info'}">
                    ${user.role}
                </span>
            </td>
            <td>${user.facilityName || 'N/A'}</td>
            <td><code style="font-size: 0.8rem;">${user.id}</code></td>
            <td>
                <span class="badge badge-success">Active</span>
            </td>
            <td>
                <div class="table-actions">
                    <button class="action-btn edit" onclick="editUser('${user.id}')">✏️ Edit</button>
                    ${user.id !== currentAdmin.uid ? 
                        `<button class="action-btn delete" onclick="confirmDeleteUser('${user.id}', '${user.email}')">🗑️ Delete</button>` : 
                        '<button class="action-btn" disabled>Current User</button>'
                    }
                </div>
            </td>
        </tr>
    `).join('');
}

function renderFacilityDataTable() {
    const tbody = document.getElementById('facilityDataTableBody');
    
    if (filteredFacilityData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 2rem;">No facility data found</td></tr>';
        return;
    }
    
    tbody.innerHTML = filteredFacilityData.map(facility => `
        <tr>
            <td>${facility.facilityName}</td>
            <td>${facility.district}</td>
            <td>${facility.region}</td>
            <td>${facility.contact || 'N/A'}</td>
            <td>${facility.childrenCount}</td>
            <td>${formatDate(facility.lastUpdated)}</td>
            <td>
                <div class="table-actions">
                    <button class="action-btn edit" onclick="editFacilityData('${facility.id}')">✏️ Edit</button>
                    <button class="action-btn delete" onclick="confirmDeleteFacilityData('${facility.id}', '${facility.facilityName}')">🗑️ Delete</button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Filter Functions
function filterUsers() {
    const searchTerm = document.getElementById('userSearch').value.toLowerCase();
    const roleFilter = document.getElementById('roleFilter').value;
    const facilityFilter = document.getElementById('facilityFilter').value;
    
    filteredUsers = allUsers.filter(user => {
        const matchesSearch = !searchTerm || 
            (user.name && user.name.toLowerCase().includes(searchTerm)) ||
            user.email.toLowerCase().includes(searchTerm) ||
            (user.facilityName && user.facilityName.toLowerCase().includes(searchTerm));
        
        const matchesRole = !roleFilter || user.role === roleFilter;
        const matchesFacility = !facilityFilter || user.facilityName === facilityFilter;
        
        return matchesSearch && matchesRole && matchesFacility;
    });
    
    renderUsersTable();
}

function filterFacilityData() {
    const searchTerm = document.getElementById('facilitySearch').value.toLowerCase();
    const regionFilter = document.getElementById('regionFilter').value;
    const districtFilter = document.getElementById('districtFilter').value;
    
    filteredFacilityData = allFacilityData.filter(facility => {
        const matchesSearch = !searchTerm || 
            facility.facilityName.toLowerCase().includes(searchTerm) ||
            facility.district.toLowerCase().includes(searchTerm) ||
            facility.region.toLowerCase().includes(searchTerm);
        
        const matchesRegion = !regionFilter || facility.region === regionFilter;
        const matchesDistrict = !districtFilter || facility.district === districtFilter;
        
        return matchesSearch && matchesRegion && matchesDistrict;
    });
    
    renderFacilityDataTable();
}

function updateUserFilters() {
    const facilityFilter = document.getElementById('facilityFilter');
    const facilities = [...new Set(allUsers.map(user => user.facilityName).filter(Boolean))];
    
    facilityFilter.innerHTML = '<option value="">All Facilities</option>';
    facilities.forEach(facility => {
        const option = document.createElement('option');
        option.value = facility;
        option.textContent = facility;
        facilityFilter.appendChild(option);
    });
}

function updateFacilityFilters() {
    const regionFilter = document.getElementById('regionFilter');
    const districtFilter = document.getElementById('districtFilter');
    
    const regions = [...new Set(allFacilityData.map(facility => facility.region))];
    const districts = [...new Set(allFacilityData.map(facility => facility.district))];
    
    regionFilter.innerHTML = '<option value="">All Regions</option>';
    regions.forEach(region => {
        const option = document.createElement('option');
        option.value = region;
        option.textContent = region;
        regionFilter.appendChild(option);
    });
    
    districtFilter.innerHTML = '<option value="">All Districts</option>';
    districts.forEach(district => {
        const option = document.createElement('option');
        option.value = district;
        option.textContent = district;
        districtFilter.appendChild(option);
    });
}

// User CRUD Operations
function showCreateUserModal() {
    document.getElementById('createUserModal').style.display = 'block';
}

function closeCreateUserModal() {
    document.getElementById('createUserModal').style.display = 'none';
    document.getElementById('createUserForm').reset();
}

async function handleCreateUser(e) {
    e.preventDefault();
    
    const name = document.getElementById('newUserName').value;
    const email = document.getElementById('newUserEmail').value;
    const password = document.getElementById('newUserPassword').value;
    const facilityName = document.getElementById('newUserFacility').value;
    const role = document.getElementById('newUserRole').value;
    
    try {
        const { createUserWithEmailAndPassword, auth, doc, setDoc, db } = window.firebase;
        
        // Create user in Firebase Authentication
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // Create user document in Firestore
        await setDoc(doc(db, 'users', user.uid), {
            name: name,
            email: email,
            role: role,
            facilityName: facilityName,
            createdAt: new Date().toISOString(),
            lastUpdated: new Date().toISOString()
        });
        
        showNotification(`User ${email} created successfully`, 'success');
        closeCreateUserModal();
        await loadUsersData();
        
    } catch (error) {
        console.error('Error creating user:', error);
        let errorMessage = 'Failed to create user. ';
        
        switch (error.code) {
            case 'auth/email-already-in-use':
                errorMessage += 'Email already exists.';
                break;
            case 'auth/invalid-email':
                errorMessage += 'Invalid email address.';
                break;
            case 'auth/weak-password':
                errorMessage += 'Password is too weak.';
                break;
            default:
                errorMessage += error.message;
        }
        
        showNotification(errorMessage, 'error');
    }
}

async function editUser(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    
    document.getElementById('editUserId').value = user.id;
    document.getElementById('editUserName').value = user.name || '';
    document.getElementById('editUserEmail').value = user.email;
    document.getElementById('editUserFacility').value = user.facilityName || '';
    document.getElementById('editUserRole').value = user.role;
    
    document.getElementById('editUserModal').style.display = 'block';
}

function closeEditUserModal() {
    document.getElementById('editUserModal').style.display = 'none';
    document.getElementById('editUserForm').reset();
}

async function handleEditUser(e) {
    e.preventDefault();
    
    const userId = document.getElementById('editUserId').value;
    const name = document.getElementById('editUserName').value;
    const email = document.getElementById('editUserEmail').value;
    const facilityName = document.getElementById('editUserFacility').value;
    const role = document.getElementById('editUserRole').value;
    
    try {
        const { doc, updateDoc, db } = window.firebase;
        
        await updateDoc(doc(db, 'users', userId), {
            name: name,
            email: email,
            facilityName: facilityName,
            role: role,
            lastUpdated: new Date().toISOString()
        });
        
        showNotification('User updated successfully', 'success');
        closeEditUserModal();
        await loadUsersData();
        
    } catch (error) {
        console.error('Error updating user:', error);
        showNotification('Failed to update user: ' + error.message, 'error');
    }
}

function confirmDeleteUser(userId, userEmail) {
    document.getElementById('deleteMessage').textContent = 
        `Are you sure you want to delete user "${userEmail}"? This action cannot be undone.`;
    
    document.getElementById('confirmDeleteButton').onclick = () => deleteUser(userId);
    document.getElementById('confirmDeleteModal').style.display = 'block';
}

async function deleteUser(userId) {
    try {
        const { doc, deleteDoc, db, deleteUser, auth } = window.firebase;
        
        // Delete user document from Firestore
        await deleteDoc(doc(db, 'users', userId));
        
        // Note: Deleting the auth user requires Admin SDK or a Cloud Function
        // For client-side, we only delete the Firestore document
        // The auth user will remain but won't have access to the app
        
        showNotification('User deleted successfully', 'success');
        closeConfirmDeleteModal();
        await loadUsersData();
        
    } catch (error) {
        console.error('Error deleting user:', error);
        showNotification('Failed to delete user: ' + error.message, 'error');
    }
}

// Facility Data CRUD Operations
function showCreateFacilityDataModal() {
    document.getElementById('createFacilityDataModal').style.display = 'block';
}

function closeCreateFacilityDataModal() {
    document.getElementById('createFacilityDataModal').style.display = 'none';
    document.getElementById('createFacilityDataForm').reset();
}

async function handleCreateFacilityData(e) {
    e.preventDefault();
    
    const facilityName = document.getElementById('newFacilityName').value;
    const district = document.getElementById('newFacilityDistrict').value;
    const region = document.getElementById('newFacilityRegion').value;
    const contact = document.getElementById('newFacilityContact').value;
    const childrenCount = parseInt(document.getElementById('newFacilityChildren').value) || 0;
    
    try {
        const { collection, addDoc, db } = window.firebase;
        
        // Add facility data to Firestore
        await addDoc(collection(db, 'facilities'), {
            facilityName: facilityName,
            district: district,
            region: region,
            contact: contact,
            childrenCount: childrenCount,
            createdAt: new Date().toISOString(),
            lastUpdated: new Date().toISOString()
        });
        
        showNotification('Facility data added successfully', 'success');
        closeCreateFacilityDataModal();
        await loadFacilityData();
        
    } catch (error) {
        console.error('Error adding facility data:', error);
        showNotification('Failed to add facility data: ' + error.message, 'error');
    }
}

async function editFacilityData(facilityId) {
    const facility = allFacilityData.find(f => f.id === facilityId);
    if (!facility) return;
    
    document.getElementById('editFacilityDataId').value = facility.id;
    document.getElementById('editFacilityName').value = facility.facilityName;
    document.getElementById('editFacilityDistrict').value = facility.district;
    document.getElementById('editFacilityRegion').value = facility.region;
    document.getElementById('editFacilityContact').value = facility.contact || '';
    document.getElementById('editFacilityChildren').value = facility.childrenCount;
    
    document.getElementById('editFacilityDataModal').style.display = 'block';
}

function closeEditFacilityDataModal() {
    document.getElementById('editFacilityDataModal').style.display = 'none';
    document.getElementById('editFacilityDataForm').reset();
}

async function handleEditFacilityData(e) {
    e.preventDefault();
    
    const facilityId = document.getElementById('editFacilityDataId').value;
    const facilityName = document.getElementById('editFacilityName').value;
    const district = document.getElementById('editFacilityDistrict').value;
    const region = document.getElementById('editFacilityRegion').value;
    const contact = document.getElementById('editFacilityContact').value;
    const childrenCount = parseInt(document.getElementById('editFacilityChildren').value) || 0;
    
    try {
        // For demo purposes, we're updating the local array
        // In a real app, you would update Firestore
        const facilityIndex = allFacilityData.findIndex(f => f.id === facilityId);
        if (facilityIndex !== -1) {
            allFacilityData[facilityIndex] = {
                ...allFacilityData[facilityIndex],
                facilityName,
                district,
                region,
                contact,
                childrenCount,
                lastUpdated: new Date().toISOString()
            };
            
            filteredFacilityData = [...allFacilityData];
            renderFacilityDataTable();
        }
        
        showNotification('Facility data updated successfully', 'success');
        closeEditFacilityDataModal();
        
    } catch (error) {
        console.error('Error updating facility data:', error);
        showNotification('Failed to update facility data: ' + error.message, 'error');
    }
}

function confirmDeleteFacilityData(facilityId, facilityName) {
    document.getElementById('deleteMessage').textContent = 
        `Are you sure you want to delete facility data for "${facilityName}"? This action cannot be undone.`;
    
    document.getElementById('confirmDeleteButton').onclick = () => deleteFacilityData(facilityId);
    document.getElementById('confirmDeleteModal').style.display = 'block';
}

async function deleteFacilityData(facilityId) {
    try {
        // For demo purposes, we're removing from the local array
        // In a real app, you would delete from Firestore
        allFacilityData = allFacilityData.filter(f => f.id !== facilityId);
        filteredFacilityData = [...allFacilityData];
        renderFacilityDataTable();
        
        showNotification('Facility data deleted successfully', 'success');
        closeConfirmDeleteModal();
        
    } catch (error) {
        console.error('Error deleting facility data:', error);
        showNotification('Failed to delete facility data: ' + error.message, 'error');
    }
}

function closeConfirmDeleteModal() {
    document.getElementById('confirmDeleteModal').style.display = 'none';
}

// Reports Functions
function loadReportsData() {
    const reportsContent = document.getElementById('reportsContent');
    
    const reportsHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-value">${allUsers.length}</div>
                <div class="stat-label">Total Users</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${allFacilityData.length}</div>
                <div class="stat-label">Total Facilities</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${allUsers.filter(u => u.role === 'admin').length}</div>
                <div class="stat-label">Administrators</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${allUsers.filter(u => u.role === 'user').length}</div>
                <div class="stat-label">Regular Users</div>
            </div>
        </div>
        
        <div class="table-container" style="margin-top: 2rem;">
            <h3 style="padding: 1rem; margin: 0; border-bottom: 1px solid #F1F5F9;">User Distribution by Role</h3>
            <div style="padding: 1rem;">
                <canvas id="roleChart" width="400" height="200"></canvas>
            </div>
        </div>
        
        <div class="table-container" style="margin-top: 2rem;">
            <h3 style="padding: 1rem; margin: 0; border-bottom: 1px solid #F1F5F9;">Facility Distribution by Region</h3>
            <div style="padding: 1rem;">
                <canvas id="regionChart" width="400" height="200"></canvas>
            </div>
        </div>
    `;
    
    reportsContent.innerHTML = reportsHTML;
    
    // Initialize charts
    setTimeout(() => {
        initializeCharts();
    }, 100);
}

function initializeCharts() {
    // Role distribution chart
    const roleCtx = document.getElementById('roleChart').getContext('2d');
    const roleData = {
        labels: ['Admins', 'Users'],
        datasets: [{
            data: [
                allUsers.filter(u => u.role === 'admin').length,
                allUsers.filter(u => u.role === 'user').length
            ],
            backgroundColor: ['#FFD700', '#0066CC']
        }]
    };
    
    // Region distribution chart
    const regionCtx = document.getElementById('regionChart').getContext('2d');
    const regions = [...new Set(allFacilityData.map(f => f.region))];
    const regionData = {
        labels: regions,
        datasets: [{
            label: 'Facilities per Region',
            data: regions.map(region => 
                allFacilityData.filter(f => f.region === region).length
            ),
            backgroundColor: '#006400'
        }]
    };
    
    // Simple bar chart implementation (in a real app, you might use Chart.js)
    renderSimpleBarChart(roleCtx, roleData, 'User Roles');
    renderSimpleBarChart(regionCtx, regionData, 'Facilities by Region');
}

function renderSimpleBarChart(ctx, data, title) {
    // Simple bar chart rendering
    const maxValue = Math.max(...data.datasets[0].data);
    const barWidth = 40;
    const spacing = 20;
    const startX = 50;
    const startY = ctx.canvas.height - 50;
    const chartHeight = ctx.canvas.height - 100;
    
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    
    // Draw bars
    data.labels.forEach((label, index) => {
        const value = data.datasets[0].data[index];
        const barHeight = (value / maxValue) * chartHeight;
        const x = startX + index * (barWidth + spacing);
        const y = startY - barHeight;
        
        ctx.fillStyle = data.datasets[0].backgroundColor;
        ctx.fillRect(x, y, barWidth, barHeight);
        
        // Draw label
        ctx.fillStyle = '#1E293B';
        ctx.font = '12px Inter';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + barWidth / 2, startY + 20);
        
        // Draw value
        ctx.fillText(value, x + barWidth / 2, y - 10);
    });
}

function generateComprehensiveReport() {
    const reportData = {
        generatedAt: new Date().toISOString(),
        totalUsers: allUsers.length,
        totalFacilities: allFacilityData.length,
        userDistribution: allUsers.reduce((acc, user) => {
            acc[user.role] = (acc[user.role] || 0) + 1;
            return acc;
        }, {}),
        facilityDistribution: allFacilityData.reduce((acc, facility) => {
            acc[facility.region] = (acc[facility.region] || 0) + 1;
            return acc;
        }, {}),
        recentActivity: allUsers
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 10)
            .map(user => ({
                name: user.name,
                email: user.email,
                role: user.role,
                facility: user.facilityName,
                createdAt: user.createdAt
            }))
    };
    
    // Download as JSON
    const dataStr = JSON.stringify(reportData, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `admin_report_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    showNotification('Comprehensive report generated and downloaded', 'success');
}

function exportReports() {
    const csvContent = generateReportsCSV();
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `admin_reports_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function generateReportsCSV() {
    let csvContent = "data:text/csv;charset=utf-8,";
    
    // Users data
    csvContent += "USERS REPORT\n";
    csvContent += "Name,Email,Role,Facility,Created At\n";
    allUsers.forEach(user => {
        csvContent += `"${user.name || ''}","${user.email}","${user.role}","${user.facilityName || ''}","${formatDate(user.createdAt)}"\n`;
    });
    
    csvContent += "\nFACILITIES REPORT\n";
    csvContent += "Facility Name,District,Region,Contact,Children Count,Last Updated\n";
    allFacilityData.forEach(facility => {
        csvContent += `"${facility.facilityName}","${facility.district}","${facility.region}","${facility.contact || ''}",${facility.childrenCount},"${formatDate(facility.lastUpdated)}"\n`;
    });
    
    return csvContent;
}

// Utility Functions
function showLoading(show) {
    document.getElementById('loadingIndicator').style.display = show ? 'block' : 'none';
}

function showNotification(message, type = 'info', containerId = 'notificationArea') {
    const container = document.getElementById(containerId);
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    container.appendChild(notification);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 5000);
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function refreshData() {
    loadAllData();
    showNotification('Data refreshed successfully', 'success');
}

function refreshUsers() {
    loadUsersData();
    showNotification('Users list refreshed', 'success');
}

function refreshFacilityData() {
    loadFacilityData();
    showNotification('Facility data refreshed', 'success');
}

function exportAllData() {
    const allData = {
        users: allUsers,
        facilityData: allFacilityData,
        exportedAt: new Date().toISOString()
    };
    
    const dataStr = JSON.stringify(allData, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `admin_export_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    showNotification('All data exported successfully', 'success');
}

// Load reports data when needed
function loadReportsData() {
    // This would be implemented based on your specific reporting needs
    const reportsContent = document.getElementById('reportsContent');
    reportsContent.innerHTML = `
        <div class="table-container">
            <h3 style="padding: 1rem; margin: 0; border-bottom: 1px solid #F1F5F9;">Reports & Analytics</h3>
            <div style="padding: 2rem; text-align: center;">
                <p>Comprehensive reports and analytics will be displayed here.</p>
                <p>Use the buttons above to generate and export reports.</p>
            </div>
        </div>
    `;
}