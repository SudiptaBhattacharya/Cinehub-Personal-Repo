Vue.component('info-component', {
  template: `
    <div class="info">
      <div v-if="loading" class="loading">Loading...</div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <div v-else-if="details && Object.keys(details).length">
        <div class="movie-poster">
          <img :src="'https://image.tmdb.org/t/p/w500' + details.poster_path" alt="Poster" v-if="details.poster_path" />
        </div>

        <div class="synopsis">
          <h2>{{ details.title || details.name }}</h2>
          <strong>Synopsis</strong>
          <p>{{ details.overview || 'No overview available' }}</p>
        </div>

        <div class="details">
          <p><strong>Genres:</strong> {{ details.genres ? details.genres.map(g => g.name).join(', ') : 'N/A' }}</p>
          <p><strong>Rating:</strong> {{ details.vote_average }} ({{ details.vote_count }} votes)</p>
          <p><strong>Release Date:</strong> {{ getReleaseDate | formatDate}}</p>
        </div>

        <button class="save-button" @click="saveToLibrary" :disabled="isButtonDisabled">
          {{ saving ? 'Saving...' : (details.userData ? 'Already in Library' : 'Save to Library') }}
        </button>
        <p v-if="saveMessage" :class="{ error: saveError }">{{ saveMessage }}</p>

        <div v-if="details.userData">
          <p><strong>Notes:</strong> {{ details.userData.notes || 'None' }}</p>
          <p><strong>Tags:</strong> {{ details.userData.tags.length ? details.userData.tags.join(', ') : 'None' }}</p>
        </div>

        <div class="reviews">
          <h3>
            Reviews
            <button class="toggle-button" @click="toggleReviews">
              {{ showReviews ? 'Hide Reviews' : 'Show Reviews' }}
            </button>
          </h3>

          <div v-if="showReviews" class="reviews-section">
            <div v-if="$root.user" class="write-review">
              <textarea v-model="newReviewText" placeholder="Write your review..." rows="3"></textarea>
              <button @click="submitReview" :disabled="submittingReview || !newReviewText.trim()">
                {{ submittingReview ? 'Submitting...' : 'Post Review' }}
              </button>
              <p v-if="reviewError" class="error">{{ reviewError }}</p>
            </div>

            <ul>
              <li v-for="review in reviews" :key="review.id || review.localId">
                <p><strong>{{ review.author }}</strong>: {{ review.content.substring(0, 200) + '...' }}</p>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div v-else>No details available for this item.</div>
    </div>
  `,
  props: ['details', 'reviews', 'loading', 'saving', 'error', 'showReviews', 'movieType', 'saveMessage', 'saveError'],
  data() {
    return {
      newReviewText: '',
      submittingReview: false,
      reviewError: ''
    };
  },
  computed: {
    isButtonDisabled() {
      return !this.$root.user || !!this.details.userData || this.saving;
    },
    getReleaseDate() {
      if (!this.details) return 'N/A';
      return this.movieType === 'movie' ? this.details.release_date || 'N/A' : this.details.first_air_date || 'N/A';
    }
  },
  methods: {
    saveToLibrary() {
      this.$emit('save-to-library');
    },
    toggleReviews() {
      this.$emit('update:show-reviews', !this.showReviews);
    },

  }
});

//formatting the date 
Vue.filter('formatDate', function(value) {
  if (!value) return 'N/A';
  const date = new Date(value);
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
});
