// ===== CONFIG - REPLACE WITH YOUR EMAILJS KEYS =====
emailjs.init("YOUR_PUBLIC_KEY"); 
const EMAIL_SERVICE = "YOUR_SERVICE_ID";
const EMAIL_TEMPLATE = "YOUR_TEMPLATE_ID";

// ===== TOAST NOTIFICATIONS =====
function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = isError? 'error show' : 'show';
  setTimeout(() => toast.className = '', 3000);
}

// ===== BACKEND SIMULATION =====
const Backend = {
  getUsers: () => JSON.parse(localStorage.getItem('users') || '[{"id":1,"name":"Admin","email":"admin@refundpro.com","password":"admin123","isAdmin":true}]'),
  saveUsers: (u) => localStorage.setItem('users', JSON.stringify(u)),
  addUser: (user) => {
    const users = Backend.getUsers();
    user.id = Date.now();
    users.push(user);
    Backend.saveUsers(users);
    sendEmail(user.email, "Welcome to RefundPro", `Hi ${user.name}, your account is ready. Login to submit refunds.`);
    return user;
  },
  findUser: (email, password) => Backend.getUsers().find(u => u.email === email && u.password === password),
  
  getRequests: () => JSON.parse(localStorage.getItem('requests') || '[]'),
  saveRequests: (r) => localStorage.setItem('requests', JSON.stringify(r)),
  addRequest: (req) => {
    const reqs = Backend.getRequests();
    req.id = Date.now();
    req.status = 'pending';
    req.date = new Date().toLocaleDateString();
    req.timeline = [{status: 'Submitted', date: new Date().toLocaleString()}];
    reqs.unshift(req);
    Backend.saveRequests(reqs);
    sendEmail(req.userEmail, "Refund Request Received", 
      `Hi, we received your refund for Order #${req.orderId} for $${req.amount}. Track status in your dashboard.`
    );
    return req;
  },
  updateRequest: (id, updates) => {
    const reqs = Backend.getRequests();
    const idx = reqs.findIndex(r => r.id === id);
    if (idx > -1) {
      reqs[idx] = {...reqs[idx],...updates };
      if (updates.status) {
        reqs[idx].timeline.push({status: updates.status.charAt(0).toUpperCase() + updates.status.slice(1), date: new Date().toLocaleString()});
        sendEmail(reqs[idx].userEmail, `Refund ${updates.status}`, 
          `Your refund for Order #${reqs[idx].orderId} has been ${updates.status}. ${updates.status === 'approved'? 'Payment will be sent in 3-5 days.' : 'Contact support for details.'}`
        );
      }
      Backend.saveRequests(reqs);
    }
  },
  
  getReviews: () => JSON.parse(localStorage.getItem('reviews') || '[]'),
  saveReviews: (r) => localStorage.setItem('reviews', JSON.stringify(r)),
  addReview: (review) => {
    const reviews = Backend.getReviews();
    review.id = Date.now();
    review.date = new Date().toLocaleDateString();
    reviews.unshift(review);
    Backend.saveReviews(reviews);
    return review;
  },
  deleteReview: (id) => Backend.saveReviews(Backend.getReviews().filter(r => r.id!== id)),
  
  getCurrentUser: () => JSON.parse(localStorage.getItem('currentUser')),
  setCurrentUser: (u) => localStorage.setItem('currentUser', JSON.stringify(u)),
  logout: () => localStorage.removeItem('currentUser')
};

// ===== EMAIL FUNCTION =====
function sendEmail(to_email, subject, message) {
  return emailjs.send(EMAIL_SERVICE, EMAIL_TEMPLATE, {
    to_email: to_email, subject: subject, message: message, from_name: "RefundPro"
  }).catch(err => console.log('Email failed:', err));
}

// ===== AUTH GUARD =====
if (!location.pathname.includes('login.html') &&!Backend.getCurrentUser()) {
  location.href = 'login.html';
}

// ===== LOGIN/SIGNUP PAGE =====
if (document.getElementById('loginForm')) {
  window.showTab = (tab) => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.add('hidden'));
    event.target.classList.add('active');
    document.getElementById(tab + 'Form').classList.remove('hidden');
  };

  document.getElementById('loginForm').onsubmit = e => {
    e.preventDefault();
    const user = Backend.findUser(loginEmail.value, loginPassword.value);
    if (user) {
      Backend.setCurrentUser(user);
      location.href = user.isAdmin? 'admin.html' : 'index.html';
    } else {
      showToast('Invalid email or password', true);
    }
  };

  document.getElementById('signupForm').onsubmit = e => {
    e.preventDefault();
    const users = Backend.getUsers();
    if (users.find(u => u.email === signupEmail.value)) {
      return showToast('Email already registered', true);
    }
    const newUser = Backend.addUser({
      name: signupName.value, email: signupEmail.value,
      password: signupPassword.value, isAdmin: false
    });
    Backend.setCurrentUser(newUser);
    showToast('Account created! Welcome email sent.');
    setTimeout(() => location.href = 'index.html', 1000);
  };
}

// ===== FORGOT PASSWORD =====
window.forgotPassword = () => {
  const email = prompt("Enter your email to reset password:");
  if (!email) return;
  const users = Backend.getUsers();
  const user = users.find(u => u.email === email);
  if (user) {
    const newPass = Math.random().toString(36).slice(-8);
    user.password = newPass;
    Backend.saveUsers(users);
    sendEmail(email, "Password Reset - RefundPro", `Your new temporary password is: ${newPass}\nPlease login and change it immediately.`);
    showToast('New password sent to your email');
  } else {
    showToast('Email not found', true);
  }
};

// ===== USER DASHBOARD =====
if (document.getElementById('refundForm')) {
  const user = Backend.getCurrentUser();
  document.getElementById('userEmail').textContent = user.name || user.email;
  if (user.isAdmin) document.getElementById('adminLink').classList.remove('hidden');
  
  document.getElementById('refundForm').onsubmit = async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true; btn.textContent = 'Submitting...';
    
    const file = document.getElementById('receiptImage').files[0];
    let receiptBase64 = null;
    if (file) {
      receiptBase64 = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
    }
    
    Backend.addRequest({
      userId: user.id, userEmail: user.email, orderId: orderId.value,
      amount: amount.value, reason: reason.value, receipt: receiptBase64
    });
    e.target.reset();
    loadUserRequests();
    showToast('Refund request submitted! Check email.');
    btn.disabled = false; btn.textContent = 'Submit Request';
  };
  
  loadUserRequests();
  loadReviews();

  document.getElementById('reviewForm').onsubmit = e => {
    e.preventDefault();
    Backend.addReview({
      name: reviewName.value, rating: reviewRating.value, text: reviewText.value
    });
    e.target.reset();
    loadReviews();
    showToast('Thanks for your review!');
  };
}

function loadUserRequests() {
  const user = Backend.getCurrentUser();
  const reqs = Backend.getRequests().filter(r => r.userId === user.id);
  document.getElementById('userRequests').innerHTML = reqs.length? reqs.map(r => `
    <div class="request-item">
      <strong>Order #${r.orderId}</strong> - $${r.amount}
      <span class="badge ${r.status}">${r.status}</span>
      <p>${r.reason}</p>
      ${r.receipt? `<img src="${r.receipt}" style="max-width:200px; margin:.5rem 0; border-radius:4px;">` : ''}
      <div class="timeline">
        ${r.timeline? r.timeline.map(t => `<div class="timeline-item"><b>${t.status}</b> - ${t.date}</div>`).join('') : ''}
      </div>
    </div>
  `).join('') : '<p>No refund requests yet. Submit your first one!</p>';
}

function loadReviews() {
  const container = document.getElementById('reviewsList');
  if (!container) return;
  const reviews = Backend.getReviews();
  container.innerHTML = reviews.length? reviews.map(r => `
    <div class="review-item">
      <div class="review-header">
        <span>${r.name}</span>
        <span class="review-date">${r.date}</span>
      </div>
      <div class="review-stars">${'⭐'.repeat(r.rating)}</div>
      <p>${r.text}</p>
    </div>
  `).join('') : '<p>No reviews yet. Be the first!</p>';
}

// ===== ADMIN PANEL =====
if (document.getElementById('allRequests')) {
  const user = Backend.getCurrentUser();
  if (!user.isAdmin) location.href = 'index.html';
  document.getElementById('adminEmail').textContent = user.email;
  loadAdminData();
}

function loadAdminData() {
  const reqs = Backend.getRequests();
  document.getElementById('totalCount').textContent = reqs.length;
  document.getElementById('pendingCount').textContent = reqs.filter(r => r.status === 'pending').length;
  document.getElementById('approvedCount').textContent = reqs.filter(r => r.status === 'approved').length;
  document.getElementById('rejectedCount').textContent = reqs.filter(r => r.status === 'rejected').length;
  
  document.getElementById('allRequests').innerHTML = reqs.map(r => `
    <div class="request-item">
      <strong>${r.userEmail}</strong> - Order #${r.orderId} - $${r.amount}
      <span class="badge ${r.status}">${r.status}</span>
      <p>${r.reason}</p>
      ${r.receipt? `<img src="${r.receipt}" style="max-width:200px; margin:.5rem 0; border-radius:4px;">` : ''}
      <small>${r.date}</small>
      ${r.status === 'pending'? `
        <br>
        <button class="action-btn approve" onclick="updateStatus(${r.id}, 'approved')">Approve</button>
        <button class="action-btn reject" onclick="updateStatus(${r.id}, 'rejected')">Reject</button>
      ` : ''}
    </div>
  `).join('') || '<p>No requests</p>';

  const reviews = Backend.getReviews();
  document.getElementById('adminReviews').innerHTML = reviews.map(r => `
    <div class="review-item">
      <div class="review-header">
        <span>${r.name}</span>
        <span class="review-date">${r.date}</span>
      </div>
      <div class="review-stars">${'⭐'.repeat(r.rating)}</div>
      <p>${r.text}</p>
      <button class="action-btn delete" onclick="deleteReview(${r.id})">Delete Review</button>
    </div>
  `).join('') || '<p>No reviews</p>';

  const users = Backend.getUsers();
  document.getElementById('allUsers').innerHTML = users.map(u => `
    <div class="user-item">
      <strong>${u.name}</strong> - ${u.email}
      ${u.isAdmin? '<span class="badge approved">Admin</span>' : '<span class="badge pending">User</span>'}
    </div>
  `).join('');

  // Analytics Chart
  const ctx = document.getElementById('refundChart');
  if (ctx) {
    const last7Days = [...Array(7)].map((_, i) => {
      const d = new Date(); d.setDate(d.getDate() - i);
      return d.toLocaleDateString();
    }).reverse();
    const counts = last7Days.map(date => reqs.filter(r => r.date === date).length);
    new Chart(ctx, {
      type: 'line',
      data: {
        labels: last7Days,
        datasets: [{ label: 'Refund Requests', data: counts, borderColor: '#3498db', tension: 0.3 }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }
}

window.updateStatus = (id, status) => {
  Backend.updateRequest(id, { status });
  loadAdminData();
  showToast(`Request ${status}. Email sent to user.`);
};

window.deleteReview = (id) => {
  if (confirm('Delete this review?')) {
    Backend.deleteReview(id);
    loadAdminData();
    showToast('Review deleted');
  }
};

window.exportCSV = () => {
  const reqs = Backend.getRequests();
  const csv = ['Order ID,Email,Amount,Status,Date,Reason'].concat(
    reqs.map(r => `"${r.orderId}","${r.userEmail}","${r.amount}","${r.status}","${r.date}","${r.reason.replace(/"/g,'""')}"`)
  ).join('\n');
  const blob = new Blob([csv], {type: 'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'refund_requests.csv'; a.click();
};

window.logout = () => {
  Backend.logout();
  location.href = 'login.html';
};