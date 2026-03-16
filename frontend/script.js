const STORAGE_KEY = 'fullstack_demo_v1';
let window_db = { accounts: [], departments: [], employees: [], requests: [] };
let currentUser = null;
let sessionTimer = null;

// ------ SESSION COUNTDOWN TIMER ------
function startSessionTimer() {
    clearSessionTimer();
    const token = sessionStorage.getItem('authToken');
    if (!token) return;

    // Decode JWT payload (base64url → JSON) without any library
    try {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        const expiresAt = payload.exp * 1000; // convert to ms

        const badge = document.getElementById('session-countdown');

        sessionTimer = setInterval(() => {
            const remaining = Math.round((expiresAt - Date.now()) / 1000);
            if (remaining <= 0) {
                clearSessionTimer();
                alert('Your session has expired. You will be logged out.');
                logout();
            } else {
                if (badge) badge.textContent = remaining + 's';
            }
        }, 1000);
    } catch (e) {
        console.error('Could not decode token for countdown', e);
    }
}

function clearSessionTimer() {
    if (sessionTimer) {
        clearInterval(sessionTimer);
        sessionTimer = null;
    }
    const badge = document.getElementById('session-countdown');
    if (badge) badge.textContent = '';
}

// PHASE 4: PERSISTENCE & INITIALIZATION
async function init() {
    // Step 3: On page load, check if sessionStorage.authToken exists
    const token = sessionStorage.getItem('authToken');
    
    if (token) {
        try {
            // Decode the token (or call /api/profile) to get the user role
            const response = await fetch('http://localhost:3000/api/profile', {
                headers: getAuthHeader()
            });
            
            if (response.ok) {
                const data = await response.json();
                setAuthState(true, data.user);
                startSessionTimer();
            } else {
                sessionStorage.removeItem('authToken');
            }
        } catch (err) {
            console.error("Connection to backend failed");
        }
    }
    handleRouting();
}

// Step 2: Add Auth Header to Protected Requests
function getAuthHeader() {
    const token = sessionStorage.getItem('authToken');
    return token ? { Authorization: `Bearer ${token}` } : {};
}

// PHASE 2: ROUTING LOGIC
function handleRouting() {
    const hash = window.location.hash || '#/';
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

    const protectedRoutes = ['#/profile', '#/requests', '#/employees', '#/accounts', '#/edit-profile'];
    if (protectedRoutes.includes(hash) && !currentUser) {
        window.location.hash = '#/login';
        return;
    }

    const pageId = hash === '#/' ? 'home-page' : hash.replace('#/', '') + '-page';
    const target = document.getElementById(pageId);
    
    if (target) {
        target.classList.add('active');
        if (hash === '#/profile') renderProfile();
        if (hash === '#/accounts') renderAccounts();
        if (hash === '#/edit-profile') prepareEditForm();
    }
}

window.addEventListener('hashchange', handleRouting);

// PHASE 3: AUTH LOGIC
document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-pw').value;

    try {
        const response = await fetch('http://localhost:3000/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, role: 'user' })
        });

        const data = await response.json();

        if (response.ok) {
            alert("Registration Successful!");
            window.location.hash = '#/login';
        } else {
            alert(data.error);
        }
    } catch (err) {
        alert("Network error during registration");
    }
});

// Step 1: Replace localStorage Logic with Login API
document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-email').value;
    const password = document.getElementById('login-pw').value;
    
    // Only 'admin' and 'alice' may log in without '@'
    if (!username.includes('@') && username !== 'admin' && username !== 'alice') {
        alert('Please include "@" in your username.');
        return;
    }

    try {
        const response = await fetch('http://localhost:3000/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            // Save token in memory (or sessionStorage for page refresh)
            sessionStorage.setItem('authToken', data.token);
            setAuthState(true, data.user);
            startSessionTimer();
            window.location.hash = '#/profile';
        } else {
            alert('Login failed: ' + data.error);
        }
    } catch (err) {
        alert('Network error');
    }
});

// NAVBAR & BODY STATE
function setAuthState(isAuth, user) {
    currentUser = isAuth ? user : null;
    const body = document.body;
    const dropdownText = document.getElementById('dropdown-text');
    
    if (isAuth) {
        body.classList.replace('not-authenticated', 'authenticated');
        if (dropdownText) {
            dropdownText.innerText = user.role === 'admin' ? 'Admin' : user.username;
        }
        // Step 3: Show/hide buttons based on role
        if (user.role === 'admin') {
            body.classList.add('is-admin');
        }
    } else {
        body.className = 'not-authenticated';
        if (dropdownText) dropdownText.innerText = 'Account';
        sessionStorage.removeItem('authToken');
    }
}

function logout() {
    clearSessionTimer();
    setAuthState(false);
    window.location.hash = '#/';
}

// PHASE 5: PROFILE VIEW
function renderProfile() {
    const container = document.getElementById('profile-details');
    if (currentUser) {
        container.innerHTML = `
            <div class="text-center"> 
                <h1 class="fw-bold mb-2">${currentUser.username}</h1>
                <div class="mb-4">
                    <span class="text-muted">Role:</span> 
                    <span class="fw-bold text-dark">${currentUser.role.toUpperCase()}</span>
                </div>
                <a href="#/edit-profile" class="btn btn-outline-primary px-4 py-1">Edit Profile</a>
            </div>
        `;
    }
}

// PHASE 6: ADMIN VIEW
async function renderAccounts() {
    const list = document.getElementById('accounts-list');
    if (!list) return;

    try {
        const res = await fetch('http://localhost:3000/api/admin/dashboard', {
            headers: getAuthHeader()
        });

        if (res.ok) {
            const data = await res.json();
            list.innerHTML = `<tr><td colspan="5" class="text-center">${data.message}</td></tr>`;
        } else {
            list.innerHTML = `<tr><td colspan="5" class="text-center text-danger">Access Denied!</td></tr>`;
        }
    } catch (err) {
        console.error("Failed to fetch admin data");
    }
}

init();