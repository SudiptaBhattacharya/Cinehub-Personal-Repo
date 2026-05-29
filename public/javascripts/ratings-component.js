// public/javascripts/components/ratings-component.js

const RatingsComponent = {
  template: `
    <section class="ratings">
      <h2>Your Ratings</h2>
      <div v-if="loading" class="loading">Loading your ratings...</div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <div v-else>
        <p v-if="!ratings.length">You haven't rated any items yet.</p>
        <ul>
        <li v-for="ratingItem in ratings" :key="ratingItem.id">
        <strong>{{ ratingItem.title || 'Untitled' }}:</strong>
        Your Rating: {{ ratingItem.rating }}/10
        <span v-if="ratingItem.average_rating">
          &nbsp;|&nbsp; Average: {{ Number(ratingItem.average_rating).toFixed(1) }} ({{ ratingItem.total_ratings }} vote<span v-if="ratingItem.total_ratings > 1">s</span>)
        </span>
      </li>
        </ul>
      </div>
    </section>
  `,
  props: ['user'],
  data() {
    return {
      ratings: [],
      loading: false,
      error: null
    };
  },
  watch: {
    user: {
      handler(newUser) {
        if (newUser) {
          this.fetchRatings();
        } else {
          this.ratings = [];
        }
      },
      immediate: true
    }
  },
  methods: {
    async fetchRatings() {
      this.loading = true;
      this.error = null;
      try {
        const response = await axios.get('/api/reviews/user');
        this.ratings = response.data.reviews || [];
      } catch (err) {
        this.error = err.response?.data?.message || 'Failed to load your ratings';
        console.error('Failed to fetch user ratings:', err);
      } finally {
        this.loading = false;
      }
    }
  }
};
window.RatingsComponent = RatingsComponent; // Expose globally