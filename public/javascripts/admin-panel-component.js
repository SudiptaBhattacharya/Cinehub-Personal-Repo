
// public/javascripts/admin-panel-component.js
const AdminPanelComponent = {
  template: `
    <section class="admin-panel">
      <h2>Admin Panel</h2>
      <div v-if="!user || user.role !== 'admin'" class="error-message">
        <p>Access Denied. You must be an administrator to view this page.</p>
        <button @click="$emit('go-home')">Go to Home</button>
      </div>
      <div v-else>
        <p v-if="adminLoading">Loading users...</p>
        <p v-if="adminMessage" :class="{ 'error': adminError, 'success': !adminError }" aria-live="polite">{{ adminMessage }}</p>

        <h3>Add New User</h3>
        <form @submit.prevent="addUser" class="add-user-form">
          <input type="text" v-model="newUser.username" placeholder="Display Name" aria-label="New user display name" required />
          <input type="email" v-model="newUser.address" placeholder="Email Address" aria-label="New user email address" required />
          <input type="password" v-model="newUser.password" placeholder="Password" aria-label="New user password" required />
          <select v-model="newUser.role" aria-label="New user role">
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit" :disabled="addUserDisabled">Add User</button>
        </form>

        <h3>Manage Existing Users</h3>
        <div class="user-list-container">
          <ul class="user-list">
            <li v-for="adminUser in adminUsers" :key="adminUser.id" class="user-item">
              <div v-if="editingUser && editingUser.id === adminUser.id" class="edit-form">
                <label>Display Name:<input type="text" v-model="editingUser.username" required /></label>
                <label>Email:<input type="email" v-model="editingUser.address" required /></label>
                <label>New Password (optional):<input type="password" v-model="editingUser.newPassword" /></label>
                <label>Role:
                  <select v-model="editingUser.role">
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
                <button @click="updateUser">Save</button>
                <button @click="cancelEdit">Cancel</button>
              </div>
              <div v-else class="user-display">
                <span><strong>ID:</strong> {{ adminUser.id }}</span>
                <span><strong>Username:</strong> {{ adminUser.username }}</span>
                <span><strong>Email:</strong> {{ adminUser.address }}</span>
                <span><strong>Role:</strong> {{ adminUser.role }}</span>
                <span><strong>Created:</strong> {{ new Date(adminUser.created_at).toLocaleDateString() }}</span>
                <button @click="editUser(adminUser)" class="edit-button">Edit</button>
                <button @click="deleteUser(adminUser.id)" class="delete-button">Delete</button>
              </div>
            </li>
          </ul>
          <p v-if="!adminUsers.length && !adminLoading" class="no-users-found">No users found.</p>

          <!-- Reviews Moderation -->
<h3>Moderate User Reviews</h3>
<div class="review-list-container">
  <ul class="review-list">
    <li v-for="review in adminReviews" :key="review.id" class="review-item">
      <div v-if="editingReview && editingReview.id === review.id" class="edit-form">
        <label>Rating:<input type="number" min="1" max="10" v-model.number="editingReview.rating" /></label>
        <label>Review:<textarea v-model="editingReview.review_text"></textarea></label>
        <button @click="updateReview">Save</button>
        <button @click="cancelEditReview">Cancel</button>
      </div>
      <div v-else class="review-display">
        <span><strong>ID:</strong> {{ review.id }}</span>
        <span><strong>User:</strong> {{ review.username }}</span>
        <span><strong>Movie ID:</strong> {{ review.tmdb_id }}</span>
        <span><strong>Rating:</strong> {{ review.rating }}</span>
        <span>{{ review.review_text }}</span>
        <button @click="editReview(review)" class="edit-button">Edit</button>
        <button @click="deleteReview(review.id)" class="delete-button">Delete</button>
      </div>
    </li>
  </ul>
  <p v-if="!adminReviews.length && !adminLoading" class="no-users-found">No reviews found.</p>
</div>

<!-- Discussions Moderation -->
<h3>Moderate Discussions</h3>
<div class="discussion-list-container">
  <ul class="discussion-list">
    <li v-for="discussion in adminDiscussions" :key="discussion.id" class="discussion-item">
      <div v-if="editingDiscussion && editingDiscussion.id === discussion.id" class="edit-form">
        <label>Title:<input type="text" v-model="editingDiscussion.title" /></label>
        <label>Content:<textarea v-model="editingDiscussion.content"></textarea></label>
        <button @click="updateDiscussion">Save</button>
        <button @click="cancelEditDiscussion">Cancel</button>
      </div>
      <div v-else class="discussion-display">
        <span><strong>ID:</strong> {{ discussion.id }}</span>
        <span><strong>User:</strong> {{ discussion.username }}</span>
        <span><strong>Title:</strong> {{ discussion.title }}</span>
        <span>{{ discussion.content }}</span>
        <button @click="editDiscussion(discussion)" class="edit-button">Edit</button>
        <button @click="deleteDiscussion(discussion.id)" class="delete-button">Delete</button>
      </div>
    </li>
  </ul>
  <p v-if="!adminDiscussions.length && !adminLoading" class="no-users-found">No discussions found.</p>
</div>
        </div>
      </div>
    </section>
  `,
  props: ['user'], // Receive the user object to check role
  data() {
    return {
      adminUsers: [], // List of users fetched for admin panel
      newUser: { username: '', password: '', address: '', role: 'user', avatar_base64: null }, // For adding new user
      editingUser: null, // Holds user data when in edit mode
      adminMessage: '', // Messages for admin actions
      adminError: false, // Flag for error state of admin messages
      adminLoading: false, // Loading state for fetching user list

      //variables to allow to moderate user reviews and discussions
      adminReviews: [],
      editingReview: null,
      adminDiscussions: [],
      editingDiscussion: null,
    };
  },
  computed: {
    addUserDisabled() {
      // Basic validation for adding new user
      return !(this.newUser.username.length >= 3 &&
               /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.newUser.address) && // Email validation
               this.newUser.password.length >= 6);
    }
  },
  watch: {
    user: {
      // Watch for changes in the 'user' prop (e.g., after login/logout)
      handler(newUser) {
        if (newUser && newUser.role === 'admin') {
          this.fetchAdminUsers(); // Fetch users if logged in as admin
          this.fetchAdminReviews();
          this.fetchAdminDiscussions();
        } else {
          this.adminUsers = []; // Clear user list if not admin
        }
      },
      immediate: true // Run handler immediately on component creation
    }
  },
  mounted() {
    if (this.user && this.user.role === 'admin') {
      this.fetchAdminReviews(); // Fetch reviews if logged in as admin
      this.fetchAdminDiscussions(); //fetch discussions if admin is logged in
    }
  },
  methods: {
    async fetchAdminUsers() {
      if (!this.user || this.user.role !== 'admin') {
          this.adminUsers = []; // Ensure list is clear if not admin
          return;
      }
      this.adminLoading = true;
      try {
        const response = await axios.get('/api/admin/users'); // Use the new admin API endpoint
        this.adminUsers = response.data.users || [];
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to fetch users';
        this.adminError = true;
        console.error('Admin: Failed to fetch users:', err.response?.data || err.message);
      } finally {
        this.adminLoading = false;
        // Clear message after a few seconds
        setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
      }
    },
    async addUser() {
      this.adminMessage = '';
      this.adminError = false;
      try {
        const response = await axios.post('/api/admin/users', this.newUser); // Use the new admin API endpoint
        this.adminMessage = response.data.message;
        this.adminError = false; // Set to false on success
        this.newUser = { username: '', password: '', address: '', role: 'user', avatar_base64: null }; // Reset form
        await this.fetchAdminUsers(); // Refresh list
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to add user';
        this.adminError = true;
        console.error('Admin: Failed to add user:', err.response?.data || err.message);
      } finally {
        setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
      }
    },
    editUser(user) {
      // Create a deep copy to avoid direct mutation of the list item when editing
      // Also add 'newPassword' field for editing (it's optional)
      this.editingUser = { ...user, newPassword: '' };
    },
    cancelEdit() {
      this.editingUser = null; // Exit edit mode
    },
    async updateUser() {
      if (!this.editingUser) return;
      this.adminMessage = '';
      this.adminError = false;
      try {
        // Construct payload, only include newPassword if provided
        const payload = {
            username: this.editingUser.username,
            address: this.editingUser.address,
            role: this.editingUser.role,
            avatar_base64: this.editingUser.avatar_base64, // Keep existing avatar or allow change
        };
        if (this.editingUser.newPassword) {
            payload.newPassword = this.editingUser.newPassword;
        }

        const response = await axios.put(`/api/admin/users/${this.editingUser.id}`, payload); // Use the new admin API endpoint
        this.adminMessage = response.data.message;
        this.adminError = false; // Set to false on success
        this.editingUser = null; // Clear editing state
        await this.fetchAdminUsers(); // Refresh list
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to update user';
        this.adminError = true;
        console.error('Admin: Failed to update user:', err.response?.data || err.message);
      } finally {
        setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
      }
    },
    async deleteUser(userId) {
      if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) return;
      this.adminMessage = '';
      this.adminError = false;
      try {
        const response = await axios.delete(`/api/admin/users/${userId}`); // Use the new admin API endpoint
        this.adminMessage = response.data.message;
        this.adminError = false; // Set to false on success
        await this.fetchAdminUsers(); // Refresh list
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to delete user';
        this.adminError = true;
        console.error('Admin: Failed to delete user:', err.response?.data || err.message);
      } finally {
        setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
      }
    },

    //moderate reviews and discussions
    async fetchAdminReviews() {
      try {
        const response = await axios.get('/api/admin/reviews');
        this.adminReviews = response.data.reviews || [];
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to fetch reviews';
        this.adminError = true;
      }
    },
    async fetchAdminDiscussions() {
      try {
        const response = await axios.get('/api/admin/discussions');
        this.adminDiscussions = response.data.discussions || [];
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to fetch discussions';
        this.adminError = true;
      }
    },
    editReview(review) {
      this.editingReview = { ...review };
    },
    cancelEditReview() {
      this.editingReview = null;
    },
    async updateReview() {
      try {
        await axios.put(`/api/admin/reviews/${this.editingReview.id}`, {
          rating: this.editingReview.rating,
          review_text: this.editingReview.review_text
        });
        this.editingReview = null;
        this.fetchAdminReviews();
      } catch (err) {
        this.adminMessage = 'Failed to update review.';
        this.adminError = true;
      }
    },
    async deleteReview(id) {
      if (!confirm('Delete this review?')) return;
      try {
        await axios.delete(`/api/admin/reviews/${id}`);
        this.fetchAdminReviews();
      } catch (err) {
        this.adminMessage = 'Failed to delete review.';
        this.adminError = true;
      }
    },
    editDiscussion(discussion) {
      this.editingDiscussion = { ...discussion };
    },
    cancelEditDiscussion() {
      this.editingDiscussion = null;
    },
    async updateDiscussion() {
      try {
        await axios.put(`/api/admin/discussions/${this.editingDiscussion.id}`, {
          title: this.editingDiscussion.title,
          content: this.editingDiscussion.content
        });
        this.editingDiscussion = null;
        this.fetchAdminDiscussions();
      } catch (err) {
        this.adminMessage = 'Failed to update discussion.';
        this.adminError = true;
      }
    },
    async deleteDiscussion(id) {
      if (!confirm('Delete this discussion?')) return;
      try {
        await axios.delete(`/api/admin/discussions/${id}`);
        this.fetchAdminDiscussions();
      } catch (err) {
        this.adminMessage = 'Failed to delete discussion.';
        this.adminError = true;
      }
    },
  }
};
window.AdminPanelComponent = AdminPanelComponent;