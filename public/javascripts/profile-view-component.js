//profile-view and profile-update
// public/javascripts/components/profile-view-component.js


const ProfileViewComponent = {
  template: `
    <section class="auth-form profile-container">
      <h2>Current Profile</h2>
      <div v-if="!user || profileLoading" class="loading">Loading profile...</div>
      <div v-else>
        <div class="avatar-container">
          <img
            :src="profileData.avatar_base64 || 'https://via.placeholder.com/100?text=No+Avatar'"
            alt="User avatar"
            class="avatar"
          />
        </div>
        <p><strong>Username:</strong> {{ profileData.username }}</p>
        <p><strong>Address:</strong> {{ profileData.address || 'Not set' }}</p>
        <button @click="$emit('update-profile-click')" class="update-button">Update Profile</button>
        <button @click="$emit('go-home')" class="back-button">Back to Home</button>
      </div>
    </section>
  `,
  props: ['user', 'profileData', 'profileLoading'], // Receive user and currentProfile data as props
  // No internal data or methods needed beyond what's in props or emitted events
};
window.ProfileViewComponent = ProfileViewComponent; // Expose globally