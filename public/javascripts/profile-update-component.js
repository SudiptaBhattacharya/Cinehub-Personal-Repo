// public/javascripts/components/profile-update-component.js

const ProfileUpdateComponent = {
    template: `
      <section class="auth-form profile-container">
        <h2>Update Profile</h2>
        <p class="error" v-if="profileMessage" aria-live="polite">{{ profileMessage }}</p>
        <form @submit.prevent="updateProfile">
          <input
            v-model="internalProfileData.username"
            placeholder="New Username"
            aria-label="New Username"
            @input="validateProfile"
          />
          <input
            v-model="internalProfileData.newPassword"
            type="password"
            placeholder="New Password (optional)"
            aria-label="New Password"
            @input="updatePasswordStrength(internalProfileData.newPassword)"
          />
          <p :style="{ color: passwordStrengthColor }" aria-live="polite">Password Strength: {{ passwordStrengthText }}</p>
          <textarea
            v-model="internalProfileData.address"
            placeholder="New Address"
            aria-label="New Address"
            @input="validateProfile"
          ></textarea>
          <input
            type="file"
            @change="handleAvatarUpload($event)"
            accept="image/*"
            aria-label="Upload new avatar"
          />
          <img
            v-if="internalProfileData.avatar_base64"
            :src="internalProfileData.avatar_base64"
            alt="Avatar preview"
            class="avatar-preview"
          />
          <button type="submit" :disabled="profileDisabled">Update Profile</button>
        </form>
        <button @click="$emit('go-home')" class="back-button">Back to Home</button>
      </section>
    `,
    props: ['user', 'profileData'], // Receive `user` and the current `profileData` from parent
    data() {
      return {
        internalProfileData: { // Use internal copy for reactivity and manipulation
          username: this.profileData.username || '',
          newPassword: '',
          address: this.profileData.address || '',
          avatar_base64: this.profileData.avatar_base64 || ''
        },
        profileMessage: '',
        profileDisabled: false,
        passwordStrengthText: 'Weak'
      };
    },
    computed: {
      passwordStrengthColor() {
        return {
          Weak: '#e74c3c',
          Medium: '#f1c40f',
          Strong: '#2ecc71'
        }[this.passwordStrengthText];
      }
    },
    watch: {
      // Watch for changes in the `profileData` prop to update internal data
      profileData: {
        handler(newVal) {
          this.internalProfileData.username = newVal.username || '';
          this.internalProfileData.address = newVal.address || '';
          this.internalProfileData.avatar_base64 = newVal.avatar_base64 || '';
          this.internalProfileData.newPassword = ''; // Clear password field on prop update
          this.validateProfile();
        },
        deep: true, // Watch nested properties
        immediate: true // Run handler immediately on component creation
      }
    },
    methods: {
      async updateProfile() {
        this.profileMessage = '';
        try {
          const res = await axios.put('/auth/profile', this.internalProfileData);
          this.profileMessage = res.data.message;
          if (res.data.user) {
            // Emit an event to the parent to signal successful update and potentially update global user/profile data
            this.$emit('profile-updated', res.data.user);
            // Clear password field after successful update
            this.internalProfileData.newPassword = '';
            this.validateProfile(); // Re-validate after clearing password
          }
        } catch (err) {
          this.profileMessage = err.response?.data?.message || 'Profile update failed';
          console.error('Profile update error:', err.response?.data || err.message);
        } finally {
          setTimeout(() => { this.profileMessage = ''; }, 3000); // Clear message
        }
      },
      validateProfile() {
        const { username, newPassword, address, avatar_base64 } = this.internalProfileData;
        // Compare with original prop values to determine if changes exist
        const hasChanges =
          username !== (this.profileData.username || '') ||
          (newPassword && newPassword !== '') ||
          address !== (this.profileData.address || '') ||
          (avatar_base64 && avatar_base64 !== (this.profileData.avatar_base64 || ''));

        this.profileDisabled = !(
          hasChanges &&
          username.length >= 3 &&
          (newPassword === '' || newPassword.length >= 6) &&
          (address === '' || address.length >= 5)
        );
        this.updatePasswordStrength(newPassword);
      },
      updatePasswordStrength(password) {
        if (!password) {
          this.passwordStrengthText = 'Weak';
        } else if (password.length < 6) {
          this.passwordStrengthText = 'Weak';
        } else if (password.length < 10) {
          this.passwordStrengthText = 'Medium';
        } else if (/(?=.*[A-Z])(?=.*\d)/.test(password)) {
          this.passwordStrengthText = 'Strong';
        } else {
          this.passwordStrengthText = 'Medium';
        }
      },
      handleAvatarUpload(event) {
        const file = event.target.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
          this.profileMessage = 'Image size exceeds 2MB limit.';
          setTimeout(() => { this.profileMessage = ''; }, 3000);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          this.internalProfileData.avatar_base64 = reader.result;
          this.validateProfile();
        };
        reader.onerror = () => {
          this.profileMessage = 'Failed to read the image file.';
          setTimeout(() => { this.profileMessage = ''; }, 3000);
        };
        reader.readAsDataURL(file);
      }
    }
  };
  window.ProfileUpdateComponent = ProfileUpdateComponent; // Expose globally