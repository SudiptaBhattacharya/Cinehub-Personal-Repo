// public/javascripts/components/auth-component.js

const AuthComponent = {
  template: `
    <section class="auth-form">
      <div v-if="currentAuthView === 'login'">
        <h2>Login</h2>
        <form @submit.prevent="login">
          <input
            v-model="loginData.identifier"
            placeholder="Email or Username"
            aria-label="Email or Username"
            required
          />
          <input
            v-model="loginData.password"
            type="password"
            placeholder="Password"
            aria-label="Password"
            required
          />
          <button type="submit">Login</button>
        </form>
        <p class="error" v-if="loginMessage" aria-live="polite">{{ loginMessage }}</p>
        <div class="social-login">
          <p>Or log in with:</p>
          <button @click="socialLogin('google')" aria-label="Log in with Google">Log in with Google</button>
          <button @click="socialLogin('facebook')" aria-label="Log in with Facebook">Log in with Facebook</button>
        </div>
        <p>
          Don't have an account?
          <a href="#" @click.prevent="emitToggleView('signup')">Sign up to create an account</a>
        </p>
      </div>
      <div v-else-if="currentAuthView === 'signup'">
      <h2>Sign Up</h2>
      <form v-on:submit.prevent="signup">
        <input
          type="text"
          v-model="signupData.username"
          placeholder="Display Name"
          aria-label="Display Name"
          required
          v-on:input="validateSignup"
        />
        <input
          type="email" v-model="signupData.address"  placeholder="Email Address"
          aria-label="Email Address"
          required
          v-on:input="validateSignup"
        />
        <input
          v-model="signupData.password"
          type="password"
          placeholder="Password"
          aria-label="Password"
          required
          v-on:input="updatePasswordStrength(signupData.password)"
        />
        <p :style="{ color: passwordStrengthColor }" aria-live="polite">Password Strength: {{ passwordStrengthText }}</p>

        <input
          type="file"
          v-on:change="handleAvatarUpload($event)"
          accept="image/*"
          aria-label="Upload avatar"
        />
        <img
          v-if="signupData.avatar_base64"
          v-bind:src="signupData.avatar_base64"
          alt="Avatar preview"
          class="avatar-preview"
        />
        <button type="submit" v-bind:disabled="signupDisabled">Sign Up</button>
      </form>
      <p class="error" v-if="signupMessage" aria-live="polite">{{ signupMessage }}</p>

        <div class="social-login">
          <p>Or sign up with:</p>
          <button @click="socialLogin('google')" aria-label="Sign up with Google">Sign up with Google</button>
          <button @click="socialLogin('facebook')" aria-label="Sign up with Facebook">Sign up with Facebook</button>
        </div>
        <p>
          Have an account?
          <a href="#" @click.prevent="emitToggleView('login')">Log in</a>
        </p>
      </div>
    </section>
  `,
  props: ['initialView'], // Prop to tell the component if it should start as login or signup
  data() {
    return {
      currentAuthView: this.initialView || 'login', // Internal state for login/signup
      loginData: { identifier: '', password: '' },
      signupData: { username: '', password: '', address: '', avatar_base64: '' },
      loginMessage: '',
      signupMessage: '',
      signupDisabled: true,
      passwordStrengthText: 'Weak',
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
    initialView(newVal) {
      this.currentAuthView = newVal;
    }
  },
  methods: {
    async login() {
      this.loginMessage = '';
      try {
        const res = await axios.post('/auth/login', {
          identifier: this.loginData.identifier,
          password: this.loginData.password
      });

        this.loginMessage = res.data.message;
        // Emit an event to the parent (main Vue instance) upon successful login
        this.$emit('auth-success', res.data.user);
        this.loginData = { identifier: '', password: '' }; // Clear form
      } catch (err) {
        this.loginMessage = err.response?.data?.message || 'Login failed';
      }
    },
    async signup() {
      this.signupMessage = '';
      try {
        const res = await axios.post('/auth/signup', this.signupData);
        this.signupMessage = res.data.message;
        // Emit an event to the parent upon successful signup
        this.$emit('auth-success', res.data.user);
        this.signupData = { username: '', password: '', address: '', avatar_base64: '' }; // Clear form
      } catch (err) {
        this.signupMessage = err.response?.data?.message || 'Signup failed';
        console.error('Authentication error (signup):', err.response ? err.response.data : err.message);


      if (err.response?.data?.message === 'Email address already registered') {
        this.signupMessage += '. If you registered via OAuth, please use Google/Facebook login.';
        }
      }
    },
    validateSignup() {
      const { username, password, address: emailAddress } = this.signupData; // Renamed address to emailAddress for clarity in validation
      const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress); // Validate this as an email


  // CRITICAL FIX: Use `emailAddress` and `isValidEmail` for signupDisabled condition
  this.signupDisabled = !(
    username.length >= 3 &&             // Username must be at least 3 chars
    password.length >= 6 &&             // Password must be at least 6 chars
    isValidEmail                        // Email must be in a valid format
  );
  
      this.updatePasswordStrength(this.signupData.password);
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
      if (file.size > 2 * 1024 * 1024) { // 2MB limit
        this.signupMessage = 'Image size exceeds 2MB limit.';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.signupData.avatar_base64 = reader.result;
        this.validateSignup();
      };
      reader.readAsDataURL(file);
    },
    socialLogin(provider) {
      window.location.href = `/auth/${provider}`;
    },
    emitToggleView(view) {
      this.currentAuthView = view; // Update internal state
      this.$emit('toggle-auth-view', view); // Also notify parent
    }
  }
};
window.AuthComponent = AuthComponent;