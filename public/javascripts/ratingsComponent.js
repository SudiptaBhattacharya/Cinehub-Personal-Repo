Vue.component('ratings-component', {
  template: `
    <div class="ratings">
      <h2>Your Ratings</h2>
      <div v-if="loading" class="loading">Loading...</div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <div v-else>
        <!-- Add New Rating -->
        <div class="add-rating">
          <h3>Add a New Rating</h3>
          <div v-if="$root.user">
            <input
              type="text"
              v-model="searchQuery"
              placeholder="Search for a movie or show..."
              class="search-bar"
              @input="searchItems"
              aria-label="Search for a movie or show"
            />
            <div v-if="searchResults.length" class="search-results">
              <div
                v-for="item in searchResults"
                :key="item.id"
                class="search-result-item"
                @click="selectItem(item)"
              >
                {{ item.title || item.name }} ({{ item.media_type === 'movie' ? 'Movie' : 'TV' }})
              </div>
            </div>
            <div v-if="selectedItem" class="selected-item">
              <p>Selected: {{ selectedItem.title || selectedItem.name }} ({{ selectedItem.media_type === 'movie' ? 'Movie' : 'TV' }})</p>
              <label for="new-rating">Rating (1-10):</label>
              <input
                type="number"
                id="new-rating"
                v-model.number="newRating.rating"
                min="1"
                max="10"
                required
                class="rating-input"
              />
              <label for="new-review-text">Review (Optional):</label>
              <textarea
                id="new-review-text"
                v-model="newRating.review_text"
                placeholder="Write your review here..."
                class="review-textarea"
              ></textarea>
              <button
                class="submit-rating-button"
                @click="submitRating"
                :disabled="submitting || newRating.rating < 1 || newRating.rating > 10"
              >
                Submit Rating
              </button>
            </div>
            <p v-if="submitMessage" :class="{ error: submitError }">{{ submitMessage }}</p>
          </div>
          <div v-else class="no-user">
            Please <a href="#" @click="$root.toggleView('login')">log in</a> to add a rating.
          </div>
        </div>

        <!-- Display Ratings -->
        <div class="rating-item" v-for="rating in ratings" :key="rating.id">
          <div class="rating-header">
            <span class="rating-title">{{ rating.title || 'Untitled' }}</span>
            <span class="rating-type">({{ rating.type }})</span>
          </div>
          <div class="rating-value">Your Rating: {{ rating.rating }}/10</div>
          <div v-if="rating.ai_rating" class="ai-rating">AI Sentiment Rating: {{ rating.ai_rating.toFixed(1) }}/10</div>
          <p class="rating-review">{{ rating.review_text || 'No review provided.' }}</p>
          <p class="rating-date">Rated on: {{ new Date(rating.created_at).toLocaleDateString() }}</p>
        </div>
        <div v-if="!ratings.length" class="no-ratings">You haven't rated any movies or shows yet.</div>
        <button class="back-button" @click="$root.toggleView('home')">Back to Home</button>
      </div>
    </div>
  `,
  data() {
    return {
      ratings: [],
      loading: false,
      error: null,
      searchQuery: '',
      searchResults: [],
      selectedItem: null,
      newRating: {
        rating: 5,
        review_text: ''
      },
      submitting: false,
      submitMessage: '',
      submitError: false
    };
  },
  mounted() {
    this.fetchRatings();
  },
  methods: {
    async fetchRatings() {
      this.loading = true;
      this.error = null;
      try {
        const response = await axios.get('/api/reviews/all');
        const reviews = response.data || [];

        this.ratings = await Promise.all(reviews.map(async (review) => {
          try {
            const tmdbResponse = await axios.get(`/api/tmdb/details/${review.type}/${review.tmdb_id}`);
            const title = tmdbResponse.data.details?.title || tmdbResponse.data.details?.name || 'Untitled';
            return { ...review, title };
          } catch (err) {
            console.error(`Failed to fetch title for ${review.tmdb_id}:`, err);
            return { ...review, title: 'Untitled' };
          }
        }));
      } catch (err) {
        this.error = err.response?.data?.message || 'Failed to load ratings';
        console.error('Fetch ratings error:', err);
      } finally {
        this.loading = false;
      }
    },
    async searchItems() {
      if (!this.searchQuery.trim()) {
        this.searchResults = [];
        return;
      }
      try {
        const response = await axios.get(`/api/tmdb/search?query=${encodeURIComponent(this.searchQuery)}`);
        this.searchResults = response.data.results.filter(item => ['movie', 'tv'].includes(item.media_type)) || [];
      } catch (err) {
        console.error('Search error:', err);
        this.searchResults = [];
      }
    },
    selectItem(item) {
      this.selectedItem = item;
      this.searchResults = [];
      this.searchQuery = '';
    },
    async submitRating() {
      if (!this.$root.user) {
        this.submitMessage = 'Please log in to submit a rating.';
        this.submitError = true;
        setTimeout(() => {
          this.$root.toggleView('login');
        }, 2000);
        return;
      }

      if (!this.selectedItem) {
        this.submitMessage = 'Please select a movie or show.';
        this.submitError = true;
        return;
      }

      this.submitting = true;
      this.submitMessage = '';
      this.submitError = false;

      try {
        const type = this.selectedItem.media_type === 'movie' ? 'movie' : 'tv';
        const response = await axios.post('/api/writereviews', {
          tmdb_id: this.selectedItem.id,
          type,
          rating: this.newRating.rating,
          review_text: this.newRating.review_text.trim() || ''
        });

        this.submitMessage = 'Rating submitted successfully';
        this.newRating = { rating: 5, review_text: '' };
        this.selectedItem = null;
        await this.fetchRatings();
      } catch (err) {
        this.submitMessage = err.response?.data?.message || 'Failed to submit rating';
        this.submitError = true;
        console.error('Submit rating error:', err);
      } finally {
        this.submitting = false;
      }
    }
  }
});