const state = { currentUser: null, loginMode: 'user', currentModalId: null, adminFilter: { search: '', status: '' }, bookings: [] };
let localBookings = JSON.parse(localStorage.getItem('wl_bookings') || 'null');
let localUsers = JSON.parse(localStorage.getItem('wl_users') || 'null');

function saveLocalBookings() { localStorage.setItem('wl_bookings', JSON.stringify(localBookings)); }
function saveLocalUsers() { localStorage.setItem('wl_users', JSON.stringify(localUsers)); }

function ensureLocalData() {
  if (!localBookings) {
    localBookings = [
      { id: 1, name: 'Priya Menon', phone: '+91 98000 11111', destination: 'Bali, Indonesia', date: '2025-08-10', travelers: '2 People', notes: 'Honeymoon trip!', status: 'Confirmed', bookedOn: '2025-06-01', user: 'priya@example.com' },
      { id: 2, name: 'Rahul Sharma', phone: '+91 91234 56789', destination: 'Switzerland', date: '2025-09-15', travelers: '3–5 People', notes: '', status: 'Pending', bookedOn: '2025-06-05', user: 'rahul@example.com' },
      { id: 3, name: 'Anita Raj', phone: '+91 87654 32100', destination: 'Kerala, India', date: '2025-07-20', travelers: '1 Person', notes: 'Vegetarian meals.', status: 'Pending', bookedOn: '2025-06-07', user: 'guest' }
    ];
    saveLocalBookings();
  }
  if (!localUsers) {
    localUsers = {
      'admin@wanderlust.com': { email: 'admin@wanderlust.com', password: 'admin123', role: 'admin', name: 'Admin', phone: '' },
      'priya@example.com': { email: 'priya@example.com', password: 'priya123', role: 'user', name: 'Priya Menon', phone: '+91 98000 11111' },
      'rahul@example.com': { email: 'rahul@example.com', password: 'rahul123', role: 'user', name: 'Rahul Sharma', phone: '+91 91234 56789' }
    };
    saveLocalUsers();
  }
}

function parseLocalUrl(path) {
  try {
    return new URL(path, 'http://localhost');
  } catch {
    return null;
  }
}

async function api(path, method = 'GET', body = null) {
  if (window.location.protocol === 'file:') return localApi(path, method, body);

  const options = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) options.body = JSON.stringify(body);
  try {
    const res = await fetch(path, options);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: 'Server error' }));
      throw new Error(err.message || 'API request failed');
    }
    return res.json();
  } catch (error) {
    if (path.startsWith('/api')) return localApi(path, method, body);
    throw error;
  }
}

async function localApi(path, method = 'GET', body = null) {
  ensureLocalData();
  const url = parseLocalUrl(path);
  const pathname = url ? url.pathname : path;
  const params = url ? Object.fromEntries(url.searchParams.entries()) : {};

  if (pathname === '/api/login' && method === 'POST') {
    const email = body.email?.toLowerCase();
    const password = body.password;
    const mode = body.mode;
    if (!email || !password) throw new Error('Email and password are required.');
    const user = localUsers[email];
    if (!user || user.password !== password) throw new Error('Invalid credentials.');
    if (mode === 'admin' && user.role !== 'admin') throw new Error('Admin login required.');
    if (mode === 'user' && user.role !== 'user') throw new Error('User login required.');
    return { email: user.email, name: user.name, role: user.role };
  }

  if (pathname === '/api/register' && method === 'POST') {
    const name = body.name?.trim();
    const phone = body.phone?.trim();
    const email = body.email?.toLowerCase();
    const password = body.password;
    if (!name || !phone || !email || !password) throw new Error('All fields are required.');
    if (localUsers[email]) throw new Error('An account with this email already exists.');
    localUsers[email] = { email, password, role: 'user', name, phone };
    saveLocalUsers();
    return { message: 'User registered successfully.' };
  }

  if (pathname === '/api/bookings' && method === 'GET') {
    if (params.user) {
      return localBookings.filter(b => b.user === params.user);
    }
    return [...localBookings].sort((a, b) => new Date(b.bookedOn) - new Date(a.bookedOn));
  }

  if (pathname === '/api/bookings' && method === 'POST') {
    const name = body.name?.trim();
    const phone = body.phone?.trim();
    const destination = body.destination?.trim();
    const date = body.date;
    if (!name || !phone || !destination || !date) throw new Error('Missing required booking fields.');
    const booking = {
      id: Date.now(),
      name,
      phone,
      destination,
      date,
      travelers: body.travelers || '1 Person',
      notes: body.notes || '',
      status: 'Pending',
      bookedOn: new Date().toISOString().split('T')[0],
      user: body.user || 'guest'
    };
    localBookings.push(booking);
    saveLocalBookings();
    return booking;
  }

  const bookingIdMatch = pathname.match(/^\/api\/bookings\/(\d+)(?:\/status)?$/);
  if (bookingIdMatch) {
    const bookingId = Number(bookingIdMatch[1]);
    const booking = localBookings.find(b => b.id === bookingId);
    if (!booking) throw new Error('Booking not found.');

    if (pathname.endsWith('/status') && method === 'PUT') {
      if (!body.status) throw new Error('Status is required.');
      booking.status = body.status;
      saveLocalBookings();
      return booking;
    }

    if (method === 'DELETE') {
      localBookings = localBookings.filter(b => b.id !== bookingId);
      saveLocalBookings();
      return { message: 'Booking deleted successfully.' };
    }
  }

  throw new Error('Unknown API route: ' + path);
}

function showNotif(barId, message, type = 'success', duration = 5000) {
  const bar = document.getElementById(barId);
  if (!bar) return;
  bar.className = `notif-bar ${type}`;
  bar.innerHTML = `<span><span class="notif-icon">${type === 'success' ? '✅' : type === 'info' ? 'ℹ️' : '⚠️'}</span>${message}</span><button class="notif-close" onclick="hideNotif('${barId}')">×</button>`;
  if (duration) setTimeout(() => hideNotif(barId), duration);
}

function hideNotif(barId) {
  const bar = document.getElementById(barId);
  if (bar) bar.className = 'notif-bar hidden';
}

function goTo(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');
  window.scrollTo(0, 0);
}

function scrollToForm() {
  document.getElementById('booking-section').scrollIntoView({ behavior: 'smooth' });
}

function setDest(dest) {
  document.getElementById('b-dest').value = dest;
  document.getElementById('booking-section').scrollIntoView({ behavior: 'smooth' });
}

function goToDashboardAndBook() {
  goTo('page-home');
  setTimeout(() => scrollToForm(), 200);
}

async function refreshBookings() {
  // Always re-read from localStorage so new bookings (even from guests) are visible
  ensureLocalData();
  localBookings = JSON.parse(localStorage.getItem('wl_bookings') || '[]');

  if (!state.currentUser) return [];
  const url = state.currentUser.role === 'admin'
    ? '/api/bookings'
    : `/api/bookings?user=${encodeURIComponent(state.currentUser.email)}`;
  state.bookings = await api(url);
  return state.bookings;
}

async function submitBooking() {
  const name = document.getElementById('b-name').value.trim();
  const phone = document.getElementById('b-phone').value.trim();
  const dest = document.getElementById('b-dest').value.trim();
  const startDate = document.getElementById('b-start-date').value;
  const endDate = document.getElementById('b-end-date').value;
  const travelers = document.getElementById('b-travelers').value.trim();
  const notes = document.getElementById('b-notes').value.trim();

  if (!name || !phone || !dest || !startDate || !endDate || !travelers) {
    showNotif('home-notif', 'Please fill in all required fields (Name, Phone, Tour Place, Start Date, End Date, Number of Travelers).', 'warning', 4000);
    return;
  }
  if (new Date(endDate) < new Date(startDate)) {
    showNotif('home-notif', 'End Date cannot be before Start Date.', 'warning', 4000);
    return;
  }

  try {
    await api('/api/bookings', 'POST', {
      name,
      phone,
      destination: dest,
      date: startDate,
      travelers: `${travelers} Person(s) | ${startDate} → ${endDate}`,
      notes,
      user: state.currentUser ? state.currentUser.email : 'guest'
    });

    document.getElementById('booking-success').classList.add('show');
    document.getElementById('booking-form-card').style.display = 'none';
    showNotif('home-notif', `🎉 Booking for <strong>${dest}</strong> submitted successfully! We'll contact you soon.`, 'success', 8000);

    // Always refresh bookings from localStorage so admin panel stays in sync
    if (state.currentUser) {
      await refreshBookings();
      if (state.currentUser.role === 'admin') renderAdminDashboard();
      else renderUserDashboard();
    }
  } catch (error) {
    showNotif('home-notif', error.message, 'warning', 5000);
  }
}

function switchTab(mode) {
  state.loginMode = mode;
  document.querySelectorAll('.login-tab').forEach((t, i) => {
    const active = (mode === 'user' && i === 0) || (mode === 'admin' && i === 1);
    t.classList.toggle('active', active);
  });
  document.getElementById('admin-hint').classList.toggle('show', mode === 'admin');
}

async function handleLogin() {
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const pass = document.getElementById('login-password').value;
  const err = document.getElementById('login-error');
  err.classList.remove('show');

  try {
    const user = await api('/api/login', 'POST', { email, password: pass, mode: state.loginMode });
    state.currentUser = user;
    await refreshBookings();
    if (user.role === 'admin') {
      renderAdminDashboard();
      goTo('page-admin');
      startAdminPolling();
      showNotif('admin-notif', `Welcome back, <strong>${user.name}</strong>! You are logged in as Admin.`, 'info', 5000);
    } else {
      renderUserDashboard();
      goTo('page-user');
      showNotif('user-notif', `Welcome back, <strong>${user.name}</strong>! Here are your bookings.`, 'info', 5000);
    }
  } catch (error) {
    err.textContent = error.message || 'Invalid credentials. Please try again.';
    err.classList.add('show');
  }
}

async function handleRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const phone = document.getElementById('reg-phone').value.trim();
  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const password = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-confirm').value;
  const err = document.getElementById('register-error');
  const notif = document.getElementById('register-notif');

  err.textContent = '';
  err.classList.remove('show');
  notif.className = 'notif-bar hidden';

  if (!name || !phone || !email || !password || !confirm) {
    err.textContent = 'All fields are required.';
    err.classList.add('show');
    return;
  }
  if (password.length < 6) {
    err.textContent = 'Password must be at least 6 characters.';
    err.classList.add('show');
    return;
  }
  if (password !== confirm) {
    err.textContent = 'Passwords do not match.';
    err.classList.add('show');
    return;
  }

  try {
    await api('/api/register', 'POST', { name, phone, email, password });
    notif.className = 'notif-bar success';
    notif.innerHTML = `✅ Account created! You can now sign in.`;
    setTimeout(() => {
      document.getElementById('login-email').value = email;
      goTo('page-login');
    }, 1800);
  } catch (error) {
    err.textContent = error.message;
    err.classList.add('show');
  }
}

function logout() {
  state.currentUser = null;
  stopAdminPolling();
  document.getElementById('login-email').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('login-error').classList.remove('show');
  switchTab('user');
  goTo('page-login');
}

function formatDate(str) {
  if (!str) return '—';
  const d = new Date(str + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

async function renderUserDashboard() {
  const u = state.currentUser;
  document.getElementById('user-welcome').textContent = `Welcome, ${u.name}!`;
  const myBookings = state.bookings || [];

  document.getElementById('user-stats').innerHTML = `
    <div class="stat-card"><div class="stat-num">${myBookings.length}</div><div class="stat-label">Total Bookings</div></div>
    <div class="stat-card green"><div class="stat-num">${myBookings.filter(b => b.status === 'Confirmed').length}</div><div class="stat-label">Confirmed</div></div>
    <div class="stat-card gold"><div class="stat-num">${myBookings.filter(b => b.status === 'Pending').length}</div><div class="stat-label">Pending</div></div>
  `;

  const tbody = document.getElementById('user-tbody');
  if (!myBookings.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="icon">🌍</div><p>No bookings yet. <a style="color:var(--terracotta);cursor:pointer;" onclick="goToDashboardAndBook()">Book your first tour!</a></p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = myBookings.map((b, i) => `
    <tr>
      <td style="color:var(--muted);">${i + 1}</td>
      <td style="font-weight:600;">${b.destination}</td>
      <td>${formatDate(b.date)}</td>
      <td>${b.travelers}</td>
      <td><span class="badge badge-${b.status.toLowerCase()}">${b.status}</span></td>
      <td style="color:var(--muted);">${formatDate(b.bookedOn)}</td>
    </tr>
  `).join('');
}

async function renderAdminDashboard() {
  const total = state.bookings.length;
  const confirmed = state.bookings.filter(b => b.status === 'Confirmed').length;
  const pending = state.bookings.filter(b => b.status === 'Pending').length;
  const cancelled = state.bookings.filter(b => b.status === 'Cancelled').length;
  document.getElementById('admin-stats').innerHTML = `
    <div class="stat-card"><div class="stat-num">${total}</div><div class="stat-label">Total Bookings</div></div>
    <div class="stat-card green"><div class="stat-num">${confirmed}</div><div class="stat-label">Confirmed</div></div>
    <div class="stat-card gold"><div class="stat-num">${pending}</div><div class="stat-label">Pending</div></div>
    <div class="stat-card" style="border-left-color:#C0392B;"><div class="stat-num">${cancelled}</div><div class="stat-label">Cancelled</div></div>
  `;
  renderAdminTable();
}

function renderAdminTable() {
  const { search, status } = state.adminFilter;
  const filtered = state.bookings.filter(b => {
    const searchLower = search.toLowerCase();
    const matchesSearch = !search || b.name.toLowerCase().includes(searchLower) || b.destination.toLowerCase().includes(searchLower) || b.phone.includes(searchLower);
    const matchesStatus = !status || b.status === status;
    return matchesSearch && matchesStatus;
  });
  const tbody = document.getElementById('admin-tbody');
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><div class="icon">📭</div><p>No bookings match your filter.</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = filtered.map((b, i) => `
    <tr>
      <td style="color:var(--muted);">${i + 1}</td>
      <td style="font-weight:600;">${b.name}</td>
      <td>${b.phone}</td>
      <td>${b.destination}</td>
      <td>${formatDate(b.date)}</td>
      <td>${b.travelers}</td>
      <td><span class="badge badge-${b.status.toLowerCase()}">${b.status}</span></td>
      <td style="color:var(--muted);">${formatDate(b.bookedOn)}</td>
      <td>
        <button class="action-btn confirm" onclick="openModal(${b.id})">View</button>
        <button class="action-btn confirm" onclick="updateStatus(${b.id}, 'Confirmed')">✓</button>
        <button class="action-btn cancel-btn" onclick="updateStatus(${b.id}, 'Cancelled')">✗</button>
        <button class="action-btn delete" onclick="deleteBooking(${b.id})">🗑</button>
      </td>
    </tr>
  `).join('');
}

function filterAdminTable(val) {
  state.adminFilter.search = val.toLowerCase();
  renderAdminTable();
}

function filterAdminStatus(val) {
  state.adminFilter.status = val;
  renderAdminTable();
}

async function updateStatus(id, newStatus) {
  await api(`/api/bookings/${id}/status`, 'PUT', { status: newStatus });
  await refreshBookings();
  renderAdminDashboard();
  showNotif('admin-notif', `Booking status updated to ${newStatus}.`, 'success', 4000);
}

async function deleteBooking(id) {
  if (!confirm('Delete this booking?')) return;
  await api(`/api/bookings/${id}`, 'DELETE');
  await refreshBookings();
  renderAdminDashboard();
  showNotif('admin-notif', 'Booking deleted successfully.', 'info', 4000);
}

function openModal(id) {
  const booking = state.bookings.find(b => b.id === id);
  if (!booking) return;
  state.currentModalId = id;
  document.getElementById('modal-content').innerHTML = `
    <div class="modal-row"><span class="key">Name</span><span>${booking.name}</span></div>
    <div class="modal-row"><span class="key">Phone</span><span>${booking.phone}</span></div>
    <div class="modal-row"><span class="key">Tour Place</span><span>${booking.destination}</span></div>
    <div class="modal-row"><span class="key">Travel Date</span><span>${formatDate(booking.date)}</span></div>
    <div class="modal-row"><span class="key">Travelers</span><span>${booking.travelers}</span></div>
    <div class="modal-row"><span class="key">Status</span><span><span class="badge badge-${booking.status.toLowerCase()}">${booking.status}</span></span></div>
    ${booking.notes ? `<div class="modal-row"><span class="key">Notes</span><span style="max-width:230px;text-align:right;">${booking.notes}</span></div>` : ''}
    <div class="modal-row"><span class="key">Booked On</span><span style="color:var(--muted);">${formatDate(booking.bookedOn)}</span></div>
  `;
  document.getElementById('booking-modal').classList.add('show');
}

function closeModal(e) {
  if (e.target === document.getElementById('booking-modal')) {
    document.getElementById('booking-modal').classList.remove('show');
  }
}

async function modalAction(action) {
  const id = state.currentModalId;
  if (!id) return;
  if (action === 'confirm') await updateStatus(id, 'Confirmed');
  else if (action === 'cancel') await updateStatus(id, 'Cancelled');
  else if (action === 'delete') await deleteBooking(id);
  document.getElementById('booking-modal').classList.remove('show');
}

function showAdminTab(tab) {
  document.getElementById('admin-tab-bookings').style.display = tab === 'bookings' ? '' : 'none';
  document.getElementById('admin-tab-users').style.display = tab === 'users' ? '' : 'none';
  document.getElementById('tab-btn-bookings').classList.toggle('primary', tab === 'bookings');
  document.getElementById('tab-btn-users').classList.toggle('primary', tab === 'users');
  if (tab === 'users') renderUsersTable();
}

function renderUsersTable(filter = '') {
  ensureLocalData();
  const users = Object.values(localUsers);
  const tbody = document.getElementById('users-tbody');
  const filtered = filter
    ? users.filter(u => u.name.toLowerCase().includes(filter) || u.email.toLowerCase().includes(filter))
    : users;
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="icon">👤</div><p>No users found.</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = filtered.map((u, i) => `
    <tr>
      <td style="color:var(--muted);">${i + 1}</td>
      <td style="font-weight:600;">${u.name}</td>
      <td>${u.email}</td>
      <td>${u.phone || '—'}</td>
      <td><span class="role-badge ${u.role}">${u.role === 'admin' ? '👑 Admin' : '👤 User'}</span></td>
      <td>
        ${u.email === state.currentUser.email
          ? `<span style="color:var(--muted);font-size:0.8rem;">— You —</span>`
          : u.role === 'user'
            ? `<button class="action-btn confirm" onclick="promptRoleChange('${u.email}', 'admin')">👑 Make Admin</button>`
            : `<button class="action-btn cancel-btn" onclick="promptRoleChange('${u.email}', 'user')">👤 Revoke Admin</button>`
        }
      </td>
    </tr>
  `).join('');
}

function filterUsersTable(val) {
  renderUsersTable(val.toLowerCase());
}

let _pendingRoleChange = null;
function promptRoleChange(email, newRole) {
  _pendingRoleChange = { email, newRole };
  const u = localUsers[email];
  document.getElementById('make-admin-modal-title').textContent = newRole === 'admin' ? '👑 Make Admin' : '👤 Revoke Admin';
  document.getElementById('make-admin-modal-body').textContent =
    newRole === 'admin'
      ? `Are you sure you want to promote ${u.name} (${u.email}) to Admin? They will have full access to the admin dashboard.`
      : `Are you sure you want to revoke Admin access from ${u.name} (${u.email})? They will become a regular user.`;
  document.getElementById('make-admin-modal').classList.add('show');
}

function closeMakeAdminModal(e) {
  if (e.target === document.getElementById('make-admin-modal')) {
    document.getElementById('make-admin-modal').classList.remove('show');
  }
}

function confirmRoleChange() {
  if (!_pendingRoleChange) return;
  const { email, newRole } = _pendingRoleChange;
  localUsers[email].role = newRole;
  saveLocalUsers();
  _pendingRoleChange = null;
  document.getElementById('make-admin-modal').classList.remove('show');
  renderUsersTable();
  showNotif('admin-notif', `${localUsers[email].name}'s role updated to <strong>${newRole}</strong>.`, 'success', 4000);
}

// ── Admin auto-refresh polling ──
let _adminPollInterval = null;

function startAdminPolling() {
  stopAdminPolling();
  _adminPollInterval = setInterval(async () => {
    if (state.currentUser && state.currentUser.role === 'admin') {
      await refreshBookings();
      renderAdminDashboard();
    }
  }, 30000); // refresh every 30 seconds
}

function stopAdminPolling() {
  if (_adminPollInterval) {
    clearInterval(_adminPollInterval);
    _adminPollInterval = null;
  }
}

async function manualAdminRefresh() {
  await refreshBookings();
  renderAdminDashboard();
  showNotif('admin-notif', 'Bookings refreshed successfully.', 'success', 3000);
}

// ── initApp: sets up date constraints and keyboard shortcuts ──
function initApp() {
  const today = new Date().toISOString().split('T')[0];
  const startDate = document.getElementById('b-start-date');
  const endDate = document.getElementById('b-end-date');
  if (startDate) {
    startDate.min = today;
    startDate.addEventListener('change', () => {
      if (endDate) endDate.min = startDate.value || today;
    });
  }
  if (endDate) endDate.min = today;
  const loginPassword = document.getElementById('login-password');
  if (loginPassword) {
    loginPassword.addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });
  }
}

document.addEventListener('DOMContentLoaded', initApp);
