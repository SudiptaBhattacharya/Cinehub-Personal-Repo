//User account
//merged with Galloni's javascript.js to avoid overlap of vue instances with 2 frontend files

// public/javascripts/main.js
axios.defaults.withCredentials = true;
const app = new Vue({
  el: '#app',
  data() {
    return {
      view: 'home', // Controls which top-level component is rendered
      user: null,
      currentProfile: { username: '', address: '', avatar_base64: '' },
      darkMode: localStorage.getItem('darkMode') === 'true' || false,
      showProfileDropdown: false,
      movieId: null, // For info-detail-component and reviews-component
      movieType: null, // For info-detail-component and reviews-component
      profileLoading: false,
      personId: null, // for person or actor details
      topicId: null, // NEW: For single discussion topic details

      //new: watchlistId for specific watchlist viewing if needed
      watchlistId: null,
      //new: for public user lists
      targetUserId: null,
      listType: null,
    };
  },
  components: {
    'auth-component': AuthComponent,
    'home-component': HomeComponent,
    'info-detail-component': InfoDetailComponent,
    'library-component': LibraryComponent,
    'profile-view-component': ProfileViewComponent,
    'profile-update-component': ProfileUpdateComponent,
    'reviews-component': ReviewsComponent,
    'admin-panel-component': AdminPanelComponent,
    'rankings-component': RankingsComponent,
    'discussions-component': DiscussionsComponent,
    'ratings-component': RatingsComponent,
    'person-detail-component': PersonDetailComponent,
    'discussion-topic-component': DiscussionTopicComponent, // NEW: Register the new component for topic details
    'watchlist-component': WatchlistComponent,
    'public-user-list-component': PublicUserListComponent,
    'notes-tags-component': NotesTagsComponent
  },
  watch: {
    darkMode: {
      handler(newValue) {
        document.body.classList.toggle('dark-mode', newValue);
        localStorage.setItem('darkMode', newValue);
      },
      immediate: true
    },
    view(newView) { // 'newView' is the new value of 'this.view'
      // Update URL without full reload (This is correct to update the URL based on newView)
      const path = newView === 'home' ? '' : newView;
      window.history.pushState({}, '', `/${path}`);

      // Declare protectedViews ONCE
      const protectedViews = [
        'library', 'admin-panel', 'profile-view', 'profile-update',
        'reviews', 'rankings', 'ratings', 'discussions', 'person', // 'discussions' itself is protected if user is null
        'discussion-topic', // NEW: Add 'discussion-topic' to protected views
        'watchlist','public-list',
      ];

      // --- URL parsing (on initial load or direct URL access) ---
      // This logic should ONLY be in setInitialView (for initial page load/refresh)
      // and NOT in the watcher's general handler.
      // The watcher reacts to `this.view` changing; it doesn't set it from URL here.

      // --- Consolidated Protected View Check ---
      // This check needs to happen *after* `this.view` has been potentially updated by `setInitialView` on initial load.
      // For programmatic changes (like from handleViewDetails), `newView` is already the target.
      // This ensures redirection happens *if the user is not logged in and attempts to go to a protected view*.

      if (protectedViews.includes(newView) && !this.user) { // Use newView directly here
        this.view = 'login'; // Redirect to login if trying to access protected view and not logged in
        console.log('Watcher: Redirected to login from protected view:', this.view);
      }
      // Special case for admin-panel requiring admin role
      if (newView === 'admin-panel' && (!this.user || this.user.role !== 'admin')) { // Use newView directly here
        this.view = 'login';
        console.log('Watcher: Redirected to login from admin panel (not admin).');
      }
    }
  },

  mounted() {
    this.setInitialView();
    this.checkSession();
    // FINAL LOG TO CONFIRM Vue app is fully mounted and interactive controls are ready
    console.log('--- Vue app mounted successfully! Interactivity should be active. ---');
  },
  methods: {
    setInitialView() {
      const fullPath = window.location.pathname.slice(1);
      const pathSegments = fullPath.split('/');

      const routeMapping = {
        '': 'home',
        'home': 'home',
        'login': 'login',
        'signup': 'signup',
        'profile-view': 'profile-view',
        'profile-update': 'profile-update',
        'info': 'info',
        'library': 'library',
        'admin-panel': 'admin-panel',
        'reviews': 'reviews',
        'rankings': 'rankings',
        'ratings': 'ratings',
        'discussions': 'discussions',
        'person': 'person-detail',
        //'watchlist': 'watchlist', // Watchlist mapping
        'discussion-topic': 'discussion-topic', // NEW: Mapping for discussion topic
        'watchlist' : 'watchlist',
      };

      let targetView = routeMapping[pathSegments[0]]; // Initial view based on URL segment

      // Specific handling for 'info', 'reviews', 'person', 'discussions/topic' views that require IDs
      if (pathSegments[0] === 'info' || pathSegments[0] === 'reviews') {
          if (pathSegments.length >= 3) {
              this.movieType = pathSegments[1];
              this.movieId = pathSegments[2];
              targetView = pathSegments[0];
          } else {
              targetView = 'home'; // Fallback if ID/type missing
              this.movieType = null;
              this.movieId = null;
              console.warn(`setInitialView: Accessing /${pathSegments[0]} without ID/type. Redirecting to home.`);
          }
      } else if (pathSegments[0] === 'person') {
          if (pathSegments.length >= 2) {
              this.personId = pathSegments[1];
              targetView = 'person-detail';
          } else {
              targetView = 'home'; // Fallback if ID missing
              this.personId = null;
              console.warn(`setInitialView: Accessing /person without ID. Redirecting to home.`);
          }
      }
      // NEW: Handle /discussions/topic/:topic_id view from URL on initial load
      else if (pathSegments[0] === 'discussions' && pathSegments.length >= 2 && pathSegments[1] === 'topic') {
          if (pathSegments.length >= 3) {
              this.topicId = pathSegments[2]; // Extract topic ID
              targetView = 'discussion-topic'; // Set target view name for the component
          } else {
              this.topicId = null;
              targetView = 'discussions'; // Fallback to main discussions list if no topic ID
              console.warn(`setInitialView: Accessing /discussions/topic without ID. Redirecting to main discussions.`);
          }
      }
      // Handle other direct views like /watchlist, /rankings, /discussions etc.
      // This is a generic check for known component paths when no ID is involved.
      else if (pathSegments[0] in this.$options.components && pathSegments[0] !== 'home') {
          targetView = pathSegments[0];
      }
      // NEW: Handle /public/users/:userId/:listType view from URL
      // This pattern means: /public/users/123/watchlist or /public/users/456/rankings
      else if (pathSegments[0] === 'public' && pathSegments[1] === 'users' && pathSegments.length >= 4) {
        this.targetUserId = pathSegments[2]; // Extract user ID
        this.listType = pathSegments[3]; // Extract list type
        targetView = 'public-list'; // Set new view name
    }


      this.view = targetView || 'home'; // Default to home if no valid path segment or map entry found
      console.log('setInitialView: initial view set to', this.view, 'from path', fullPath);
    },

    toggleProfileDropdown() {
      this.showProfileDropdown = !this.showProfileDropdown;
    },
    async fetchProfile() {
      this.profileLoading = true;
      try {
        if (!this.user || !this.user.id) {
            console.warn('fetchProfile: User not defined or ID missing. Cannot fetch profile.');
            this.currentProfile = { username: '', address: '', avatar_base64: '' };
            return;
        }
        const res = await axios.get('/auth/profile');
        this.currentProfile = {
          username: res.data.profile.username || this.user.username,
          address: res.data.profile.address || '',
          avatar_base64: res.data.profile.avatar_base64 || ''
        };
        console.log('fetchProfile: Profile fetched successfully.');
      } catch (err) {
        console.error('fetchProfile: Error fetching profile:', err);
        this.currentProfile = { username: this.user.username, address: '', avatar_base64: '' };
      } finally {
        this.profileLoading = false;
      }
    },

    async checkSession() {
      console.log('checkSession: Initiating session check...');
      try {
        const res = await axios.get('/auth/session');
        if (res.data.user) {
          this.user = res.data.user;
          await this.fetchProfile();
          if (this.view === 'login' || this.view === 'signup') {
             this.view = 'home';
          }
          console.log('checkSession: User is logged in:', this.user.username);
        } else {
          this.user = null;
          this.currentProfile = { username: '', address: '', avatar_base64: '' };
          const protectedViews = ['library', 'admin-panel', 'profile-view', 'profile-update', 'reviews', 'rankings', 'ratings', 'discussions', 'person', 'watchlist', 'discussion-topic']; // Added watchlist and discussion-topic
          if (protectedViews.includes(this.view)) {
            this.view = 'login';
            console.log('checkSession: Not logged in. Redirected to login from protected view:', this.view);
          } else {
            console.log('checkSession: Not logged in. Staying on unprotected view:', this.view);
          }
        }
      } catch (err) {
        console.error('checkSession: Session check failed (e.g., 401 Unauthorized):', err);
        this.user = null;
        this.currentProfile = { username: '', address: '', avatar_base64: '' };
        const protectedViews = ['library', 'admin-panel', 'profile-view', 'profile-update', 'reviews', 'rankings', 'ratings', 'discussions', 'person', 'watchlist', 'discussion-topic']; // Added watchlist and discussion-topic
        if (protectedViews.includes(this.view)) {
          this.view = 'login';
          console.log('checkSession: Error. Not logged in. Redirected to login from protected view:', this.view);
        } else {
          console.log('checkSession: Error. Not logged in. Staying on unprotected view:', this.view);
        }
      }
    },

    async logout() {
      try {
        await axios.post('/auth/logout');
        this.user = null;
        this.currentProfile = { username: '', address: '', avatar_base64: '' };
        this.view = 'home';
        this.showProfileDropdown = false;
        console.log('Logout successful.');
      } catch (err) {
        console.error('Logout failed:', err);
      }
    },

    // Event handlers for child components
    handleAuthSuccess(user) {
      this.user = user;
      this.fetchProfile();
      this.view = 'home';
      console.log('handleAuthSuccess: Auth successful, redirecting to home.');
    },
    handleViewDetails({ movieId, movieType }) {
      console.log('main.js: Received view-details event. Payload:', { movieId, movieType });
      this.movieId = movieId;
      this.movieType = movieType;
      this.view = 'info';
      window.history.pushState({}, '', `/info/${movieType}/${movieId}`);
      console.log('main.js: Navigating to info view for movie ID:', this.movieId);
    },

    handleViewReviews() {
      console.log('main.js: handleViewReviews called. Global movieId:', this.movieId, 'movieType:', this.movieType);
      this.view = 'reviews';
      console.log('main.js: Navigating to reviews view.');
    },
    handleProfileUpdated(user) {
      this.user = user;
      this.fetchProfile();
      this.view = 'profile-view';
      console.log('handleProfileUpdated: Profile updated, navigating to profile view.');
    },
    handleRecommendation(text) {
        console.log("handleRecommendation: AI Recommendation received:", text);
    },
    handleBackToLogin() {
        this.view = 'login';
        console.log('handleBackToLogin: Redirecting to login view.');
    },
    handleGoHome() {
        this.view = 'home';
        console.log('handleGoHome: Redirecting to home view.');
    },

    // Event handler for viewing person details (from InfoDetailComponent)
    handleViewPersonDetails(personId) {
      console.log('main.js: Received view-person-details event. Payload (personId):', personId);
      this.personId = personId;
      this.view = 'person-detail';
      window.history.pushState({}, '', `/person/${personId}`);
      console.log('main.js: Navigating to person details for ID:', this.personId, 'View set to:', this.view);
    },
    // Event handler for viewing movie/TV details from a person's filmography (from PersonDetailComponent)
    handleViewMovieDetailsFromPerson({ movieId, movieType }) {
      this.movieId = movieId;
      this.movieType = movieType;
      this.view = 'info';
      window.history.pushState({}, '', `/info/${movieType}/${movieId}`);
      console.log('handleViewMovieDetailsFromPerson: Navigating back to movie info for ID:', this.movieId);
    },
    // Watchlist Page handler
    handleViewWatchlist() {
        this.view = 'watchlist';
        window.history.pushState({}, '', `/watchlist`);
        console.log('Navigating to Watchlist page.');
    },

    // NEW: Event handler for viewing single topic details (from DiscussionsComponent)
    handleViewTopicDetails(topicId) {
      console.log('main.js: RECEIVED view-topic-details event. Payload (topicId):', topicId);
      this.topicId = topicId;
      this.view = 'discussion-topic'; // Set view to new component
      window.history.pushState({}, '', `/discussions/topic/${topicId}`); // Update URL
      console.log('main.js: AFTER SETTING. this.topicId is:', this.topicId, 'this.view is:', this.view);
      console.log('main.js: Navigating to discussion topic details for ID:', this.topicId);
    },
    // NEW: Event handler for navigating back to main discussions list (from DiscussionTopicComponent)
    handleBackToDiscussions() {
      this.view = 'discussions';
      window.history.pushState({}, '', '/discussions');
      console.log('Navigating back to all discussions.');
    },

    // NEW: Event handler for viewing watchlist (from header/profile dropdown)
    handleViewWatchlist() {
      this.view = 'watchlist';
      window.history.pushState({}, '', `/watchlist`); // Update URL
      console.log('Navigating to Watchlist page.');
  },

  // NEW: Event handler for navigating to a public user list
  handleViewPublicList({ userId, listType }) {
    this.targetUserId = userId;
    this.listType = listType;
    this.view = 'public-list';
    window.history.pushState({}, '', `/public/users/${userId}/${listType}`); // Update URL
    console.log(`Navigating to public ${listType} for user ID: ${userId}`);
  },
//new
handleViewNotesTags({ movieDbId, tmdbId, movieType }) {
  console.log('main.js: Received view-notes-tags event. Payload:', { movieDbId, tmdbId, movieType });
  this.movieId = tmdbId;
  this.movieType = movieType;
  this.movieDbId = movieDbId; // Store the library_id
  this.view = 'notes-tags';
  window.history.pushState({}, '', `/notes-tags/${movieType}/${tmdbId}`);
  console.log('main.js: Navigating to notes-tags view for movie ID:', this.movieId);
},

  }
});

