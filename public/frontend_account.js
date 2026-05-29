//User account
//merged with Galloni's javascript.js to avoid overlap of vue instances with 2 frontend files
axios.defaults.withCredentials = true;

new Vue({
  el: '#app',
  data() {

    return {
      view: 'home',
      searchQuery: '',
      display_items: [],
      user: null,
      currentProfile: {
        username: '',
        address: '',
        avatar_base64: ''
      },
      loginData: {
        username: '',
        password: ''
      },
      signupData: {
        username: '',
        password: '',
        address: '',
        avatar_base64: ''
      },
      profileData: {
        username: '',
        newPassword: '',
        address: '',
        avatar_base64: ''
      },
      loginMessage: '',
      signupMessage: '',
      profileMessage: '',
      signupDisabled: true,
      profileDisabled: false,
      darkMode: localStorage.getItem('darkMode') === 'true' || false,
      passwordStrengthText: 'Weak',
      showProfileDropdown: false,
      profileLoading: false,
      movieId: null,
      movieType: null,
      details: {},
      reviews: [],
      loading: false,
      saving: false,
      error: null,
      saveMessage: '',
      saveError: false,
      showReviews: false,
      librarySearchQuery: '',
      libraryItems: [],
      adminUsers: [],
      newUser: { username: '', password: '', address: '', role: 'user' },
      editingUser: null,
      adminMessage: '',
      adminError: false,
      userReview: {
        rating: 5,
        review_text: ''
      },
      userReviews: [],
      submittingReview: false,
      reviewMessage: '',
      reviewError: false,

      validViews: ['home', 'login', 'signup', 'profile-view', 'profile-update', 'info', 'library', 'admin-panel', 'reviews', 'rankings', 'ratings', 'discussions'],
      
    };
  },
  watch: {
    darkMode: {
      handler(newValue) {
        console.log('Dark mode changed to:', newValue);
        document.body.classList.toggle('dark-mode', newValue);
        localStorage.setItem('darkMode', newValue);
      },
      immediate: true
    },
    view(newView) {
      console.log('View changed to:', newView);
    },
    user(newUser) {
      console.log('User state changed to:', newUser);
    }
  },
  mounted() {
    console.log('Vue instance mounted, initial view:', this.view, 'user:', this.user);
    this.setInitialView();
    this.checkSession();
    this.fetchDetails();
  },

  methods: {
    addReview(review) {
      this.reviews.unshift(review);
    },
    debounce(func, wait) {
      let timeout;
      return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
      };
    },
    setInitialView() {
      const path = window.location.pathname.slice(1) || 'home';
      console.log('Initial path:', path);
      const validViews = ['home', 'login', 'signup', 'profile-view', 'profile-update', 'info', 'library', 'admin-panel', 'reviews', 'rankings', 'discussions', 'ratings'];
      this.view = validViews.includes(path) ? path : 'home';
      console.log('Set view to:', this.view);
      if ((this.view === 'profile-view' || this.view === 'profile-update' || this.view === 'library' || this.view === 'admin-panel' || this.view === 'reviews' || this.view === 'rankings' || this.view === 'discussions' || this.view === 'ratings') && !this.user) {
        this.view = 'login';
        console.log('Redirected to login due to no user');
      }
    },
    async toggleView(target) {
      console.log('Toggling to:', target);
      const validViews = ['home', 'login', 'signup', 'profile-view', 'profile-update', 'info', 'library', 'admin-panel', 'reviews', 'rankings', 'discussions', 'ratings'];
      if (validViews.includes(target)) {
        this.view = target;
        console.log('View set to:', this.view);
        this.loginMessage = '';
        this.signupMessage = '';
        this.profileMessage = '';
        this.saveMessage = '';
        this.reviewMessage = '';
        this.showProfileDropdown = false;
        if (target === 'profile-view' || target === 'profile-update') {
          if (this.user) {
            this.profileLoading = true;
            await this.fetchProfile();
            this.profileData = {
              username: this.currentProfile.username,
              newPassword: '',
              address: this.currentProfile.address || '',
              avatar_base64: this.currentProfile.avatar_base64 || ''
            };
            this.validateProfile();
            this.profileLoading = false;
          } else {
            this.view = 'login';
            console.log('Redirected to login due to no user');
          }
        } else if (target === 'library') {
          if (this.user) {
            this.fetchLibrary();
          } else {
            this.view = 'login';
            console.log('Redirected to login due to no user');
          }
        } else if (target === 'admin-panel') {
          if (this.user && this.user.role === 'admin') {
            this.fetchAdminUsers();
          } else {
            this.view = 'login';
            console.log('Redirected to login due to no user or insufficient permissions');
          }
        } else if (target === 'info') {
          this.fetchDetails();
        } else if (target === 'reviews' || target === 'rankings' || target === 'discussions' || target === 'ratings') {
          if (!this.user) {
            this.view = 'login';
            console.log('Redirected to login due to no user');
          }
          if (target === 'reviews' && (!this.movieId || !this.movieType)) {
            this.view = 'home';
            console.log('Redirected to home due to missing movie data');
          }
        }
        window.history.pushState({}, '', `/${target}`);
        this.$forceUpdate();
      }
    },
    toggleProfileDropdown() {
      this.showProfileDropdown = !this.showProfileDropdown;
    },
    viewProfile() {
      this.toggleView('profile-view');
    },
    updateProfileView() {
      this.toggleView('profile-update');
    },
    viewRankings() {
      this.toggleView('rankings');
    },
    viewDiscussions() {
      this.toggleView('discussions');
    },
    viewRatings() {
      this.toggleView('ratings');
    },
    async fetchProfile() {
      try {
        const res = await axios.get('/auth/profile');
        this.currentProfile = {
          username: res.data.profile.username || this.user.username,
          address: res.data.profile.address || '',
          avatar_base64: res.data.profile.avatar_base64 || ''
        };
        console.log('Profile fetched:', this.currentProfile);
      } catch (err) {
        this.profileMessage = err.response?.data?.message || 'Failed to fetch profile';
        this.currentProfile = {
          username: this.user.username,
          address: '',
          avatar_base64: ''
        };
        console.error('Fetch profile error:', err.response?.data || err.message);
      }
    },
    async checkSession() {
      try {
        console.log('Checking session');
        const res = await axios.get('/auth/session');
        if (res.data.user) {
          this.user = res.data.user;
          console.log('User logged in:', this.user);
          this.profileLoading = true;
          await this.fetchProfile();
          this.profileLoading = false;
          if (this.view === 'profile-view' || this.view === 'profile-update') {
            this.profileData = {
              username: this.currentProfile.username,
              newPassword: '',
              address: this.currentProfile.address || '',
              avatar_base64: this.currentProfile.avatar_base64 || ''
            };
            this.validateProfile();
          }
          if (this.view === 'library') {
            this.fetchLibrary();
          }
          if (this.view === 'info') {
            this.fetchDetails();
          }
        } else {
          this.user = null;
          console.log('No user logged in');
          if (['profile-view', 'profile-update', 'library', 'admin-panel', 'reviews', 'rankings', 'discussions', 'ratings'].includes(this.view)) {
            this.view = 'login';
            console.log('Redirected to login due to no user');
          }
        }
      } catch (err) {
        this.user = null;
        console.log('Session check failed:', err.message);
        if (['profile-view', 'profile-update', 'library', 'admin-panel', 'reviews', 'rankings', 'discussions', 'ratings'].includes(this.view)) {
          this.view = 'login';
          console.log('Redirected to login due to session check failure');
        }
      }
    },
    validateSignup() {
      const { username, password, address } = this.signupData;
      this.signupDisabled = !(
        username.length >= 3 &&
        password.length >= 6 &&
        address.length >= 5
      );
      this.updatePasswordStrength(this.signupData.password);
    },
    validateProfile() {
      const { username, newPassword, address, avatar_base64 } = this.profileData;
      const hasChanges =
        username !== this.currentProfile.username ||
        (newPassword && newPassword !== '') ||
        address !== (this.currentProfile.address || '') ||
        (avatar_base64 && avatar_base64 !== (this.currentProfile.avatar_base64 || ''));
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
        return;
      }
      if (password.length < 6) {
        this.passwordStrengthText = 'Weak';
      } else if (password.length < 10) {
        this.passwordStrengthText = 'Medium';
      } else if (/(?=.*[A-Z])(?=.*\d)/.test(password)) {
        this.passwordStrengthText = 'Strong';
      } else {
        this.passwordStrengthText = 'Medium';
      }
      const strengthElement = document.getElementById('password-strength');
      if (strengthElement) {
        strengthElement.style.color = {
          Weak: '#e74c3c',
          Medium: '#f1c40f',
          Strong: '#2ecc71'
        }[this.passwordStrengthText];
      }
    },
    handleAvatarUpload(event) {
      const file = event.target.files[0];
      if (!file) return;
      const maxSize = 2 * 1024 * 1024;
      if (file.size > maxSize) {
        this.profileMessage = 'Image size exceeds 2MB limit. Please upload a smaller image.';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (this.view === 'signup') {
          this.signupData.avatar_base64 = reader.result;
        } else {
          this.profileData.avatar_base64 = reader.result;
        }
        this.validateProfile();
      };
      reader.onerror = () => {
        this.profileMessage = 'Failed to read the image file.';
      };
      reader.readAsDataURL(file);
    },
    socialLogin(provider) {
      window.location.href = `/auth/${provider}`;
    },
    async login() {
      this.loginMessage = '';
      try {
        const res = await axios.post('/auth/login', this.loginData);
        this.loginMessage = res.data.message;
        this.user = res.data.user;
        this.profileLoading = true;
        await this.fetchProfile();
        this.profileLoading = false;
        this.toggleView('home');
        this.loginData = { username: '', password: '' };
      } catch (err) {
        this.loginMessage = err.response?.data?.message || 'Login failed. Check username or password.';
        console.error('Login error:', err);
      }
    },
    async signup() {
      this.signupMessage = '';
      try {
        const res = await axios.post('/auth/signup', this.signupData);
        this.signupMessage = res.data.message;
        this.user = res.data.user;
        this.profileLoading = true;
        await this.fetchProfile();
        this.profileData = {
          username: this.currentProfile.username,
          newPassword: '',
          address: this.currentProfile.address || '',
          avatar_base64: this.currentProfile.avatar_base64 || ''
        };
        this.profileLoading = false;
        this.toggleView('profile-view');
        this.signupData = { username: '', password: '', address: '', avatar_base64: '' };
      } catch (err) {
        this.signupMessage = err.response?.data?.message || 'Signup failed';
        console.error('Signup error:', err);
      }
    },
    async updateProfile() {
      this.profileMessage = '';
      try {
        const res = await axios.put('/auth/profile', this.profileData);
        this.profileMessage = res.data.message;
        if (res.data.user) {
          this.user = res.data.user;
          this.profileLoading = true;
          await this.fetchProfile();
          this.profileData = {
            username: this.currentProfile.username,
            newPassword: '',
            address: this.currentProfile.address || '',
            avatar_base64: this.currentProfile.avatar_base64 || ''
          };
          this.validateProfile();
          this.profileLoading = false;
        }
      } catch (err) {
        this.profileMessage = err.response?.data?.message || 'Profile update failed';
        console.error('Profile update error:', err.response?.data || err.message);
      }
    },
    async logout() {
      try {
        await axios.post('/auth/logout');
        this.user = null;
        this.currentProfile = { username: '', address: '', avatar_base64: '' };
        this.libraryItems = [];
        this.toggleView('home');
      } catch (err) {
        console.error('Logout failed');
      }
    },
    searchTMDB() {
      console.log('Search triggered with query:', this.searchQuery);
      if (!this.searchQuery) {
        console.log('Clearing display_items (empty query)');
        this.display_items = [];
        return;
      }
      this.debounceSearchTMDB(this.searchQuery);
    },
    debounceSearchTMDB: function (query) {
      this.debounce(async () => {
        try {
          console.log('Debounced search with query:', query);
          const response = await axios.get(`/api/tmdb/search?query=${encodeURIComponent(query)}`);
          console.log('API response:', response.data);
          this.display_items = response.data.results || [];
          console.log('Updated display_items:', this.display_items);
        } catch (err) {
          console.error('TMDB search failed:', err.response ? err.response.data : err.message);
        }
      }, 300)();
    },
    viewDetails(item, fromLibrary = false) {
      this.movieId = fromLibrary ? item.tmdb_id : item.id.toString();
      this.movieType = fromLibrary ? item.type : (item.title ? 'movie' : 'tv');
      console.log('Navigating to info page with:', { movieId: this.movieId, movieType: this.movieType });
      this.toggleView('info');
      this.fetchDetails();
    },
    async fetchDetails() {
      this.loading = true;
      this.error = null;
      console.log('Fetching details for:', { movieType: this.movieType, movieId: this.movieId });
      let attempts = 0;
      const maxAttempts = 3;

      while (attempts < maxAttempts) {
        try {
          const response = await axios.get(`/api/tmdb/details/${this.movieType}/${this.movieId}`);
          console.log('Fetch details response:', response.data);
          this.details = response.data.details || {};
          this.reviews = response.data.reviews || [];
          await this.loadUserReviews(this.movieType, this.movieId);
          if (this.user) {
            try {
              const libraryResponse = await axios.get(`/api/movies/details?tmdb_id=${this.movieId}&type=${this.movieType}&user=${encodeURIComponent(this.user.username)}`);
              this.details.userData = libraryResponse.data;
            } catch (libraryErr) {
              console.warn('Failed to fetch library details:', libraryErr.response?.data?.message || libraryErr.message);
              this.details.userData = null;
            }
          } else {
            this.details.userData = null;
          }
          break;
        } catch (err) {
          attempts++;
          console.error('Fetch attempt', attempts, 'failed:', err.response?.data?.message || err.message);
          if (attempts === maxAttempts) {
            this.error = err.response?.data?.message || 'Failed to load details from TMDB';
          } else {
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
        }
      }
      this.loading = false;
    },

    async loadUserReviews(type, tmdb_id) {
      try {
        const res = await fetch(`/api/reviews/all/${type}/${tmdb_id}`);
        const data = await res.json();
        this.reviews = data.map(r => ({
          id: r.id,
          author: r.username || 'Anonymous',
          content: r.review_text
        })).reverse();
      } catch (err) {
        console.error('Error loading reviews:', err);
      }
    },

    async submitReview(movieId = this.movieId, movieType = this.movieType, rating = this.userReview.rating, review_text = this.userReview.review_text) {
      console.log('Submitting review with:', { movieId, movieType, rating, review_text });
      if (!this.user) {
        this.reviewMessage = 'Please login to submit a review.';
        this.reviewError = true;
        setTimeout(() => {
          this.toggleView('login');
        }, 2000);
        return;
      }
      this.submittingReview = true;
      this.reviewMessage = '';
      this.reviewError = false;
      try {
        const response = await axios.post('/api/reviews/submit', {
          tmdb_id: movieId,
          type: movieType,
          rating,
          review_text
        });
        console.log('Review submission response:', response.data);
        this.reviewMessage = response.data.message;
        this.userReview = { rating: 5, review_text: '' };
        await this.fetchUserReviews();
      } catch (err) {
        this.reviewMessage = err.response?.data?.message || 'Failed to submit review';
        this.reviewError = true;
        console.error('Review submission error:', err.response?.data || err.message);
      } finally {
        this.submittingReview = false;
      }
    },
    async saveToLibrary() {
      if (!this.user) {
        this.saveMessage = 'Please login or signup to save movies to your library.';
        this.saveError = true;
        setTimeout(() => {
          this.toggleView('login');
        }, 2000);
        return;
      }
      this.saving = true;
      this.saveMessage = '';
      this.saveError = false;
      try {
        const response = await axios.post('/api/movies/save', {
          tmdb_id: this.movieId,
          type: this.movieType,
          title: this.details.title || this.details.name,
          overview: this.details.overview,
          poster_path: this.details.poster_path,
          genres: this.details.genres ? this.details.genres.map(g => g.name).join(', ') : '',
          notes: '',
          tags: [],
          user: this.user.username
        });
        this.saveMessage = response.data.message;
        if (this.view === 'library') {
          this.fetchLibrary();
        }
        try {
          const libraryResponse = await axios.get(`/api/movies/details?tmdb_id=${this.movieId}&type=${this.movieType}&user=${encodeURIComponent(this.user.username)}`);
          this.details.userData = libraryResponse.data;
        } catch (libraryErr) {
          console.warn('Failed to fetch library details after save:', libraryErr.response?.data || libraryErr.message);
          this.details.userData = null;
        }
      } catch (err) {
        this.saveMessage = err.response?.data?.message || 'Failed to save movie';
        this.saveError = true;
      } finally {
        this.saving = false;
      }
    },
    async fetchLibrary() {
      try {
        const response = await axios.get('/api/movies/list');
        this.libraryItems = this.user ? response.data.filter(item => item.user === this.user.username) : [];
      } catch (err) {
        console.error('Failed to fetch library:', err);
        this.libraryItems = [];
      }
    },
    async searchLibrary() {


      if (!this.librarySearchQuery) {
        await this.fetchLibrary();
        return;
      }
      try {
        const response = await axios.get(`/api/movies/search?query=${encodeURIComponent(this.librarySearchQuery)}`);
        console.log('Search response:', response.data);
        this.libraryItems = this.user ? response.data.filter(item => item.user === this.user.username) : [];
      } catch (err) {
        console.error('Failed to search library:', err);
        this.libraryItems = [];
      }
    },
    async fetchAdminUsers() {
      try {
        const response = await axios.get('/api/admin/users');
        this.adminUsers = response.data || [];
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to fetch users';
        this.adminError = true;
      }
    },
    async addUser() {
      this.adminMessage = '';
      this.adminError = false;
      try {
        await axios.post('/api/admin/users', this.newUser);
        this.adminMessage = 'User added successfully';
        this.newUser = { username: '', password: '', address: '', role: 'user' };
        await this.fetchAdminUsers();
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to add user';
        this.adminError = true;
      }
    },
    async updateUser() {
      this.adminMessage = '';
      this.adminError = false;
      try {
        await axios.put(`/api/admin/users/${this.editingUser.id}`, {
          address: this.editingUser.address,
          role: this.editingUser.role
        });
        this.adminMessage = 'User updated successfully';
        this.editingUser = null;
        await this.fetchAdminUsers();
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to update user';
        this.adminError = true;
      }
    },
    async deleteUser(id) {
      if (!confirm('Are you sure you want to delete this user?')) return;
      this.adminMessage = '';
      this.adminError = false;
      try {
        await axios.delete(`/api/admin/users/${id}`);
        this.adminMessage = 'User deleted successfully';
        await this.fetchAdminUsers();
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to delete user';
        this.adminError = true;
      }
    },
    editUser(user) {
      this.editingUser = { ...user };
    },
    cancelEdit() {
      this.editingUser = null;
    }
  }
});