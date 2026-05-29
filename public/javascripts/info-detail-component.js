// public/javascripts/components/info-detail-component.js


const InfoDetailComponent = {
  template: `
  <div class="info">
  <div v-if="loading" class="loading">Loading...</div>
  <div v-else-if="error" class="error">{{ error }}</div>
  <div v-else-if="details && Object.keys(details).length > 0">
    <div class="movie-poster">
      <img
        v-if="details.poster_path"
        :src="'https://image.tmdb.org/t/p/w500' + details.poster_path"
        :alt="details.title || details.name"
      />
      <button @click="getAiPlotSummary" class="ai-summary-button" :disabled="aiSummaryLoading">
        {{ aiSummaryLoading ? 'Generating...' : 'Get AI Plot Summary' }}
      </button>
      <p v-if="aiSummaryError" class="error-message">{{ aiSummaryError }}</p>
    </div>
    <div class="synopsis">
      <h2>{{ details.title || details.name }}</h2>
      <strong>Synopsis</strong>
      <p>{{ details.overview || 'No overview available' }}</p>
    </div>
    <div class="details-section">
      <p><strong>Genres:</strong> {{ details.genres ? details.genres.map(g => g.name).join(', ') : 'N/A' }}</p>
      <p><strong>Rating:</strong> {{ details.vote_average }} ({{ details.vote_count }} votes)</p>
      <p><strong>Release Date:</strong> {{ formattedReleaseDate }}</p>

      <div v-if="cast.length" class="cast-section">
        <h4>Cast:</h4>
        <ul class="cast-list">
          <li v-for="member in cast.slice(0, 5)" :key="member.id" @click="viewPersonDetails(member.id)" tabindex="0" @keydown.enter="viewPersonDetails(member.id)">
            <img v-if="member.profile_path" :src="'https://image.tmdb.org/t/p/w92' + member.profile_path" :alt="member.name" class="cast-avatar">
            <span v-else class="cast-avatar-placeholder">{{ member.name.charAt(0).toUpperCase() }}</span>
            <span class="cast-name">{{ member.name }}</span>
            <span v-if="member.character" class="cast-character"> as {{ member.character }}</span>
          </li>
          <li v-if="cast.length > 5" class="view-more-cast-toggle">
            <a @click="showAllCast = !showAllCast">
              {{ showAllCast ? 'Show Less Cast' : 'View All Cast' }}
            </a>
          </li>
        </ul>
        <ul v-if="showAllCast" class="cast-list-expanded">
          <li v-for="member in cast.slice(5)" :key="'exp-' + member.id" @click="viewPersonDetails(member.id)" tabindex="0" @keydown.enter="viewPersonDetails(member.id)">
            <img v-if="member.profile_path" :src="'https://image.tmdb.org/t/p/w92' + member.profile_path" :alt="member.name" class="cast-avatar">
            <span v-else class="cast-avatar-placeholder">{{ member.name.charAt(0).toUpperCase() }}</span>
            <span class="cast-name">{{ member.name }}</span>
            <span v-if="member.character" class="cast-character"> as {{ member.character }}</span>
          </li>
        </ul>
      </div>

      <button
        v-if="user && details.userData && !details.userData.isRanked"
        @click="addMovieToRankings"
        class="add-to-rankings-button"
        :disabled="rankingLoading"
      >
        {{ rankingLoading ? 'Adding...' : 'Add to My Rankings' }}
      </button>
      <button
        v-else-if="user && details.userData && details.userData.isRanked"
        class="add-to-rankings-button disabled"
        disabled
      >
        Already in Rankings (Rank: {{ details.userData.rank_position }})
      </button>
      <p v-if="rankingMessage" :class="{ 'error': rankingError, 'success': !rankingError }">{{ rankingMessage }}</p>

      <div v-if="user" class="watchlist-controls">
        <select v-model="selectedWatchlistStatus" class="watchlist-status-select" aria-label="Select watchlist status">
          <option value="planned">Planning to Watch</option>
          <option value="watching">Currently Watching</option>
          <option value="finished">Finished Watching</option>
        </select>
        <button
        @click="addOrUpdateWatchlist"
        class="watchlist-button"
        :disabled="watchlistLoading"
        >
          {{ watchlistLoading ? 'Loading...' : (watchlistStatus ? 'Update Watchlist Status' : 'Add to Watchlist') }}
        </button>
        <p v-if="watchlistMessage" :class="{ 'error': watchlistError, 'success': !watchlistError }">{{ watchlistMessage }}</p>
      </div>
      <p v-else class="login-prompt">Please <a href="#" @click.prevent="$emit('back-to-login')">log in</a> to manage watchlist.</p>

      <div v-if="user" class="general-library-save-section">
      <h4>Manage General Library Details:</h4>
      <p class="login-prompt">This saves to your main library (notes/tags).</p>

      <label for="movie-notes">Notes:</label>
      <textarea id="movie-notes" v-model="localNotes" placeholder="Add your personal notes..." rows="3"></textarea>

      <label for="movie-tags">Tags (comma-separated):</label>
      <input type="text" id="movie-tags" v-model="localTagsInput" placeholder="e.g., Action, Sci-Fi, Thriller" />

      <button
        class="save-button"
        v-if="user && !details.userData?.library_id" @click="saveToLibrary"
        :disabled="saving"
      >
        {{ saving ? 'Saving...' : 'Save to General Library' }}
      </button>
      <button
        v-else-if="user && details.userData?.library_id" @click="updateGeneralLibraryDetails" class="save-button"
        :disabled="saving"
      >
        {{ saving ? 'Updating...' : 'Update Library Details' }}
      </button>
      <button
        class="delete-button"
        v-if="user && details.userData?.library_id" @click="deleteFromGeneralLibrary" :disabled="saving"
      >
        Delete from Library
      </button>
      <p v-if="saveMessage" :class="{ error: saveError }">{{ saveMessage }}</p>

      <div v-if="details.userData && details.userData.library_id">
        <p><strong>Current Notes:</strong> {{ details.userData.notes || 'None' }}</p>
        <p><strong>Current Tags:</strong> {{ details.userData.tags && details.userData.tags.length ? details.userData.tags.join(', ') : 'None' }}</p>

      <button
    v-if="user"
    @click="viewNotesTags"
    class="navigate-notes-tags-button"
    :disabled="!details.userData?.library_id"
    >
      Manage Notes & Tags
    </button>
      </div>

    </div>
    <p v-else class="login-prompt">Please <a href="#" @click.prevent="$emit('back-to-login')">log in</a> to manage general library details.</p>

  </div>
    <div class="reviews">
      <h3>
        Reviews
        <button class="toggle-button" @click="toggleReviews">{{ showReviews ? 'Hide Reviews' : 'Show Reviews' }}</button>
      </h3>
      <div v-if="showReviews" class="reviews-section">
        <ul v-if="combinedReviews.length">
          <li v-for="review in combinedReviews" :key="review.source + '-' + review.id">
            <p>
              <strong>{{ review.author }}</strong>
              <span v-if="review.source === 'user'"> ({{ review.rating }}/10)</span>
              <span v-else> (TMDB)</span>:
              {{ review.content.substring(0, 200) + '...' }}
            </p>
            <span v-if="user && user.role === 'admin' && review.source === 'user'" class="admin-review-controls">
              <button @click="editReview(review)" class="edit-review-button">Edit</button>
              <button @click="deleteReview(review.id)" class="delete-review-button">Delete</button>
            </span>
          </li>
        </ul>
        <p v-else>No reviews available yet.</p>
        <button @click="viewAllReviews" class="view-all-reviews-button">View All Reviews</button>
        <div v-if="user" class="write-review-summary">
          <h4>Write Your Review</h4>
          <div v-if="submitting" class="loading">Submitting...</div>
          <div v-else-if="submitMessage" :class="{ error: submitError, 'success': !submitError }" aria-live="polite">{{ submitMessage }}</div>
          <div v-else>
            <label for="info-rating">Rating (1-10):</label>
            <input type="number" id="info-rating" v-model.number="newReview.rating" min="1" max="10" required class="rating-input" />
            <label for="info-review-text">Review:</label>
            <textarea id="info-review-text" v-model="newReview.review_text" placeholder="Write your review here..." class="review-textarea"></textarea>
            <button type="submit" @click="submitReview" :disabled="submitting || newReview.rating < 1 || newReview.rating > 10">Submit Review</button>
          </div>
        </div>
        <p v-else class="no-reviews-login-prompt">Please <a href="#" @click.prevent="$emit('back-to-login')">log in</a> to write a review.</p>
      </div>
    </div>
  </div>
  <div v-else>No details available for this item.</div>
  <div v-if="showAiSummaryModal" class="ai-summary-modal-overlay" @click.self="closeAiSummaryModal">
    <div class="ai-summary-modal-content">
      <h3>AI Plot Summary for {{ details.title || details.name }}</h3>
      <button @click="closeAiSummaryModal" class="modal-close-button">Close</button>
      <p v-html="aiSummary"></p>
    </div>
  </div>
</div>
  `,
  props: ['movieId', 'movieType', 'user'],
  data() {
    return {
      details: {},
      combinedReviews: [],
      loading: false,
      saving: false,
      error: null,
      saveMessage: '',
      saveError: false,
      showReviews: false,
      newReview: { rating: 5, review_text: '' },
      submitting: false,
      submitMessage: '',
      submitError: false,
      adminMessage: '',
      adminError: false,
      aiSummary: '',
      showAiSummaryModal: false,
      aiSummaryLoading: false,
      aiSummaryError: '',
      cast: [],
      showAllCast: false,
      rankingLoading: false,
      rankingMessage: '',
      rankingError: false,
      // NEW: Watchlist Data Properties
      watchlistStatus: null, // Stores current status if item is in watchlist (watching, finished, planned)
      selectedWatchlistStatus: 'planned', // Default status for dropdown
      watchlistLoading: false, // Loading state for watchlist actions
      watchlistMessage: '', // Messages for watchlist actions
      watchlistError: false, // Error flag for watchlist messages

      movieDbId: null,

      //notes and tag input
      localNotes: '',
      localTagsInput: '', // This will hold the comma-separated string from the input field
    };
  },
  computed: {
    formattedReleaseDate() {
      const date = this.details.release_date || this.details.first_air_date;
      return date ? new Date(date).toLocaleDateString() : 'N/A';
    },
    // Helper for displaying status text (e.g., 'planned' -> 'Planning to Watch')
    formatWatchlistStatus() {
        return (status) => {
            switch (status) {
                case 'planned': return 'Planning to Watch';
                case 'watching': return 'Currently Watching';
                case 'finished': return 'Finished Watching';
                default: return status;
            }
        };
    },

  },
  watch: {
    movieId: { handler: 'fetchDetails', immediate: true },
    movieType: { handler: 'fetchDetails', immediate: true },
    user: { handler: 'fetchDetails', immediate: true } // Re-fetch on user change
  },

  methods: {
    async fetchDetails() {
      console.log('InfoDetailComponent: fetchDetails called. Current props:', this.movieId, this.movieType);
      if (!this.movieId || !this.movieType) {
        console.warn('InfoDetailComponent: Missing movie ID or type, skipping fetch.');
        this.details = {};
        this.combinedReviews = [];
        this.cast = [];
        this.error = 'Missing movie ID or type to display details.';
        this.loading = false;
        return;
      }
      this.loading = true;
      this.error = null;
      let attempts = 0;
      const maxAttempts = 3;

      while (attempts < maxAttempts) {
        try {
          const tmdbDetailsResponse = await axios.get(`/api/tmdb/details/${this.movieType}/${this.movieId}`);
          console.log('InfoDetailComponent: TMDB details response:', tmdbDetailsResponse.data);
          this.details = tmdbDetailsResponse.data.details || {};
          this.cast = tmdbDetailsResponse.data.credits.cast || [];

          const combinedReviewsResponse = await axios.get(`/api/reviews/all/${this.movieType}/${this.movieId}`);
          this.combinedReviews = combinedReviewsResponse.data.reviews || [];

          if (this.user) {
            try {
              const libraryResponse = await axios.get(`/api/movies/details?tmdb_id=${this.movieId}&type=${this.movieType}`);
              this.$set(this.details, 'userData', libraryResponse.data);
              if (this.details.userData && this.details.userData.library_id) {
                this.localNotes = this.details.userData.notes || '';
                this.localTagsInput = (this.details.userData.tags || []).join(', ');
              } else {
                this.$set(this.details, 'userData', null); // Item not in library
                this.localNotes = '';
                this.localTagsInput = '';
              }
              const rankingStatusResponse = await axios.get(`/api/rankings/status/${this.movieId}/${this.movieType}`);
              if (this.details.userData) {
                this.$set(this.details.userData, 'isRanked', rankingStatusResponse.data.isRanked);
                this.$set(this.details.userData, 'rank_position', rankingStatusResponse.data.rank_position);
              }
              const watchlistStatusResponse = await axios.get(`/api/watchlist/status/${this.movieType}/${this.movieId}`);
              this.watchlistStatus = watchlistStatusResponse.data.status || null;
              this.selectedWatchlistStatus = this.watchlistStatus || 'planned';
            } catch (userSpecificErr) {
              console.warn('InfoDetailComponent: Failed to fetch user-specific data:', userSpecificErr.response?.data?.message || userSpecificErr.message);
              this.$set(this.details, 'userData', null);
              this.localNotes = '';
              this.localTagsInput = '';
              this.watchlistStatus = null;
              this.selectedWatchlistStatus = 'planned';
            }
          } else {
            this.$set(this.details, 'userData', null);
            this.localNotes = '';
            this.localTagsInput = '';
            this.watchlistStatus = null;
            this.selectedWatchlistStatus = 'planned';
          }
          break;
        } catch (err) {
          attempts++;
          if (attempts === maxAttempts) {
            this.error = err.response?.data?.message || 'Failed to load details from TMDB';
          } else {
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
        }
      }
      this.loading = false;
    },
    // Keep saveToLibrary if you want to explicitly save to the 'movies' table separately
    // If 'Watchlist' is the ONLY way to save, you can remove this method and its button.
    // For now, assuming saveToLibrary saves to your 'movies' table (general library).
    async saveToLibrary() {
        if (!this.user) {
            this.saveMessage = 'Please log in to save to your general library.';
            this.saveError = true;
            setTimeout(() => this.$emit('back-to-login'), 2000);
            return;
        }
        if (this.details.userData && this.details.userData.library_id) { // Check if already in general library
            this.saveMessage = 'Item is already in your general library.';
            this.saveError = false;
            return;
        }
        this.saving = true;
        this.saveMessage = '';
        this.saveError = false;
        try {
            const payload = {
                tmdb_id: this.movieId,
                type: this.movieType,
                title: this.details.title || this.details.name,
                overview: this.details.overview,
                poster_path: this.details.poster_path,
                genres: this.details.genres ? this.details.genres.map(g => g.name).join(', ') : '',
                notes: this.localNotes, // CRITICAL: Send notes from the input field
                tags: this.localTagsInput.split(',').map(tag => tag.trim()).filter(tag => tag), // CRITICAL: Split tags input into an array
            };
            const response = await axios.post('/api/movies/save', payload); // Call the general library save endpoint
            this.saveMessage = response.data.message;
            this.saveError = false;
            await this.fetchDetails(); // Re-fetch to update button state
        } catch (err) {
            this.saveMessage = err.response?.data?.message || 'Failed to save to general library.';
            this.saveError = true;
            console.error('InfoDetailComponent: Failed to save to general library:', err.response?.data || err.message);
        } finally {
            this.saving = false;
            setTimeout(() => { this.saveMessage = ''; this.saveError = false; }, 3000);
        }
    },

    async deleteFromGeneralLibrary() {
      if (!this.user || !this.details.userData?.library_id) {
        this.saveMessage = 'Item not in library to delete.';
        this.saveError = true;
        return;
      }
      this.saving = true;
      this.saveMessage = '';
      this.saveError = false;
      try {
        const response = await axios.delete(`/api/movies/${this.details.userData.library_id}`);
        this.saveMessage = response.data.message;
        this.saveError = false;
        this.$set(this.details, 'userData', null); // Clear userData after deletion
        this.localNotes = '';
        this.localTagsInput = '';
        await this.fetchDetails(); // Refresh to update UI
      } catch (err) {
        this.saveMessage = err.response?.data?.message || 'Failed to delete from library.';
        this.saveError = true;
        console.error('InfoDetailComponent: Failed to delete:', err.response?.data || err.message);
      } finally {
        this.saving = false;
        setTimeout(() => { this.saveMessage = ''; this.saveError = false; }, 3000);
      }
    },
    // ... (existing toggleReviews, submitReview, viewAllReviews, getAiPlotSummary, closeAiSummaryModal, deleteReview, editReview, viewPersonDetails, addMovieToRankings methods) ...
    toggleReviews() {
      this.showReviews = !this.showReviews;
    },
    async submitReview() {
      if (!this.user) {
        this.submitMessage = 'Please log in to submit a review.';
        this.submitError = true;
        setTimeout(() => this.$emit('back-to-login'), 2000);
        return;
      }

      this.submitting = true;
      this.submitMessage = '';
      this.submitError = false;
      try {
        const response = await axios.post('/api/reviews/submit', {
          tmdb_id: this.movieId,
          type: this.movieType,
          rating: this.newReview.rating,
          review_text: this.newReview.review_text
        });
        this.submitMessage = response.data.message;
        this.submitError = false;
        this.newReview = { rating: 5, review_text: '' }; // Clear form
        // Re-fetch details to show the newly added user review on the info page
        await this.fetchDetails(); // This now refetches combined reviews
        this.$emit('ratings-updated'); //to refresh ratings
      } catch (err) {
        this.submitMessage = err.response?.data?.message || 'Failed to submit review';
        this.submitError = true;
        console.error('Submit review error:', err.response?.data || err.message);
      } finally {
        this.submitting = false;
        setTimeout(() => { this.submitMessage = ''; this.submitError = false; }, 3000); // Clear message
      }
    },
    viewAllReviews() {
      this.$emit('view-reviews');
    },

    // NEW: Method to get AI Plot Summary
    async getAiPlotSummary() {
      this.aiSummary = ''; // Clear previous summary
      this.aiSummaryError = ''; // Clear previous errors
      this.aiSummaryLoading = true; // Set loading state
      try {
        const itemTitle = this.details.title || this.details.name;
        const itemOverview = this.details.overview || 'No overview available.';
        // Construct the prompt for OpenAI based on movie title and overview
        const prompt = `Provide a concise plot summary for the ${this.movieType} "${itemTitle}" based on this overview: "${itemOverview}". Keep it to 100 words or less.`;

        const response = await axios.post('/api/openai/ask', { prompt });
        this.aiSummary = response.data.response; // Store the AI response
        this.showAiSummaryModal = true; // Open the modal on success
      } catch (err) {
        this.aiSummaryError = err.response?.data?.message || 'Failed to generate AI summary. Please try again.';
        console.error('InfoDetailComponent: Failed to get AI plot summary:', err.response?.data || err.message);
      } finally {
        this.aiSummaryLoading = false; // Clear loading state
      }
    },
    // NEW: Method to close the AI Plot Summary Modal
    closeAiSummaryModal() {
      this.showAiSummaryModal = false;
      this.aiSummary = ''; // Clear summary when closing the modal
    },

    //new : method to view person's details
    viewPersonDetails(personId) {
      //debug
      console.log('InfoDetailComponent: Cast member clicked, emitting view-person-details for ID:', personId);
      this.$emit('view-person-details', personId);
    },

    // Update existing movie with new notes and tags
    async updateGeneralLibraryDetails() {
      if (!this.user || !this.details.userData?.library_id) {
        this.saveMessage = 'Item not in library to update details.';
        this.saveError = true;
        return;
      }
      this.saving = true;
      this.saveMessage = '';
      this.saveError = false;
      try {
        const payload = {
          notes: this.localNotes,
          tags: this.localTagsInput.split(',').map(tag => tag.trim()).filter(tag => tag),
        };
        const response = await axios.put(`/api/movies/${this.details.userData.library_id}`, payload);
        this.saveMessage = response.data.message;
        this.saveError = false;
        await this.fetchDetails();
      } catch (err) {
        this.saveMessage = err.response?.data?.message || 'Failed to update notes and tags.';
        this.saveError = true;
        console.error('InfoDetailComponent: Failed to update notes and tags:', err.response?.data || err.message);
      } finally {
        this.saving = false;
        setTimeout(() => { this.saveMessage = ''; this.saveError = false; }, 3000);
      }
    },


    //new: method to add current movie/show to rankings
    async addMovieToRankings() {
      if (!this.user) {
        this.rankingMessage = 'Please log in to add items to your rankings.';
        this.rankingError = true;
        setTimeout(() => this.$emit('back-to-login'), 2000);
        return;
      }
      // Ensure it's in library first, client-side check (backend also checks)
      if (!this.details.userData || !this.details.userData.library_id) { // Assuming library_id is returned from movies/details
          this.rankingMessage = 'Item must be in your library to add to rankings.';
          this.rankingError = true;
          return;
      }

      this.rankingLoading = true;
      this.rankingMessage = '';
      this.rankingError = false;
      try {
        const response = await axios.post('/api/rankings/add', {
          tmdb_id: this.movieId,
          type: this.movieType,
          title: this.details.title || this.details.name, // Pass title for feedback message
        });
        this.rankingMessage = response.data.message;
        this.rankingError = false;
        // Update local ranking status immediately after success
        // This is crucial for the button to change state (from 'Add' to 'Already in Rankings')
        this.$set(this.details.userData, 'isRanked', true);
        this.$set(this.details.userData, 'rank_position', response.data.rank_position); // Assuming backend sends new position
      } catch (err) {
        this.rankingMessage = err.response?.data?.message || 'Failed to add item to rankings.';
        this.rankingError = true;
        console.error('InfoDetailComponent: Failed to add to rankings:', err.response?.data || err.message);
      } finally {
        this.rankingLoading = false;
        setTimeout(() => { this.rankingMessage = ''; this.rankingError = false; }, 3000);
      }
    },


    // NEW METHOD: Add or Update Watchlist Item (called by the new Watchlist button)
    async addOrUpdateWatchlist() {
      if (!this.user) {
        this.watchlistMessage = 'Please log in to manage your watchlist.';
        this.watchlistError = true;
        setTimeout(() => this.$emit('back-to-login'), 2000);
        return;
      }
      this.watchlistLoading = true;
      this.watchlistMessage = '';
      this.watchlistError = false;
      try {
        const payload = {
          tmdb_id: this.movieId,
          type: this.movieType,
          title: this.details.title || this.details.name,
          poster_path: this.details.poster_path,
          status: this.selectedWatchlistStatus, // Send selected status from dropdown
        };
        const response = await axios.post('/api/watchlist/add', payload); // Use the new watchlist add/update endpoint
        this.watchlistMessage = response.data.message;
        this.watchlistError = false;
        this.watchlistStatus = this.selectedWatchlistStatus; // Update local status to reflect saved one
      } catch (err) {
        this.watchlistMessage = err.response?.data?.message || 'Failed to update watchlist.';
        this.watchlistError = true;
        console.error('InfoDetailComponent: Failed to update watchlist:', err.response?.data || err.message);
      } finally {
        this.watchlistLoading = false;
        setTimeout(() => { this.watchlistMessage = ''; this.watchlistError = false; }, 3000);
      }
    },

      // NEW METHOD: Navigate to Notes & Tags Page (if movie is in general library)
      viewNotesTags() {
        if (!this.user || !this.details.userData || !this.details.userData.library_id) {
          this.saveMessage = 'Save to General Library first to manage notes & tags.';
          this.saveError = true;
          setTimeout(() => { this.saveMessage = ''; this.saveError = false; }, 3000);
          return;
        }
        this.$emit('view-notes-tags', {
          movieDbId: this.details.userData.library_id,
          tmdbId: this.movieId,
          movieType: this.movieType,
        });
      }


}
};
window.InfoDetailComponent = InfoDetailComponent;