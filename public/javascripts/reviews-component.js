// public/javascripts/components/reviews-component.js

// public/javascripts/components/reviews-component.js

const ReviewsComponent = {
  template: `
    <div class="full-reviews">
      <h2>Reviews for {{ movieTitle }}</h2>
      <div v-if="loading" class="loading">Loading reviews...</div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <div v-else>
        <div v-if="combinedReviews.length">
            <div class="review-card" v-for="review in combinedReviews" :key="review.source + '-' + review.id">
              <div class="review-header">
                <span class="review-author"><strong>{{ review.author }}</strong> ({{ review.source === 'user' ? 'You' : review.source.toUpperCase() }})</span>
                <span class="review-date">{{ new Date(review.created_at).toLocaleDateString() }}</span>
              </div>
              <div v-if="review.rating" class="review-rating">Rating: {{ review.rating }}/10</div>
              <p class="review-content">
                {{ showFullReview[review.source + '-' + review.id] ? (review.content || 'No review text provided.') : truncateContent(review.content || 'No review text provided.') }}
                <button
                  v-if="review.content && review.content.length > truncateLimit && !showFullReview[review.source + '-' + review.id]"
                  class="read-more"
                  @click="toggleReadMore(review.source + '-' + review.id)"
                >
                  Read More
                </button>
                <button
                  v-if="review.content && review.content.length > truncateLimit && showFullReview[review.source + '-' + review.id]"
                  class="read-more"
                  @click="toggleReadMore(review.source + '-' + review.id)"
                >
                  Read Less
                </button>
              </p>
            </div>
        </div>
        <div v-else class="no-reviews">No reviews available for this item yet.</div>

        <div v-if="user" class="write-review">
          <h3>Write Your Review</h3>
          <div v-if="submitting" class="loading">Submitting...</div>
<<<<<<< HEAD
          <div v-if="submitMessage" :class="{ error: submitError }">{{ submitMessage }}</div>
          <div>
=======
          <div v-else-if="submitMessage" :class="{ error: submitError, 'success': !submitError }" aria-live="polite">{{ submitMessage }}</div>
          <div v-else>
>>>>>>> db8c7febef1b222aec0b4e569260b8e058362e32
            <label for="rating">Rating (1-10):</label>
            <input
              type="number"
              id="rating"
              v-model.number="newReview.rating"
              min="1"
              max="10"
              required
              class="rating-input"
            />
            <label for="review-text">Review:</label>
            <textarea
              id="review-text"
              v-model="newReview.review_text"
              placeholder="Write your review here..."
              class="review-textarea"
            ></textarea>
            <button
              class="submit-review-button"
              @click="submitReview"
              :disabled="submitting || newReview.rating < 1 || newReview.rating > 10"
            >
              Submit Review
            </button>
          </div>
        </div>
        <div v-else class="no-reviews">
          Please <a href="#" @click.prevent="$emit('back-to-login')">log in</a> to write a review.
        </div>
        <button class="back-button" @click="$emit('back-to-info')">Back to Info</button>
      </div>
    </div>
  `,
  props: ['movieId', 'movieType', 'user'],
  data() {
    return {
      movieTitle: '',
      combinedReviews: [], // All reviews (TMDB + User)
      loading: false,
      error: null,
      truncateLimit: 200,
      showFullReview: {},
      newReview: { rating: 5, review_text: '' },
      submitting: false,
      submitMessage: '',
      submitError: false
    };
  },
  watch: {
    //trigger fetchreviews when props change
    movieId: { handler: 'fetchReviews', immediate: true },
    movieType: { handler: 'fetchReviews', immediate: true },
    user: { handler: 'fetchReviews', immediate: true }
  },
  methods: {
    async fetchReviews() {
      //console debug
      console.log('Reviews Component: fetchReviews called');
      if (!this.movieId || !this.movieType) {
        console.warn('ReviewsComponent: Missing movie ID or type, skipping fetch.');
          this.combinedReviews = [];
          this.error = 'Missing movie ID or type to fetch reviews.';
          this.loading - false;
          return;
      }
      this.loading = true;
      this.error = null;
      try {
<<<<<<< HEAD
        const response = await axios.get(`/api/tmdb/details/${this.$root.movieType}/${this.$root.movieId}`);
        console.log('TMDB reviews response:', response.data);
        this.tmdbReviews = response.data.reviews || [];
        this.movieTitle = response.data.details?.title || response.data.details?.name || 'Unknown Title';

        if (this.$root.user) {
          const userResponse = await axios.get(`/api/reviews/user/${this.$root.movieType}/${this.$root.movieId}`);
          console.log('User reviews response:', userResponse.data);
          this.userReviews = userResponse.data || [];
        } else {
          this.userReviews = [];
        }

        // Initialize showFullReview
        this.tmdbReviews.forEach(review => {
          this.$set(this.showFullReview, review.id, false);
        });
        this.userReviews.forEach(review => {
          this.$set(this.showFullReview, review.id, false);
=======
        // Fetch all reviews (TMDB + User) from the new combined backend endpoint
        const response = await axios.get(`/api/reviews/all/${this.movieType}/${this.movieId}`);
        this.combinedReviews = response.data.reviews || [];
        this.movieTitle = response.data.movieTitle || 'Unknown Title';

        // Initialize showFullReview state for all reviews
        this.combinedReviews.forEach(review => {
          this.$set(this.showFullReview, review.source + '-' + review.id, false);
>>>>>>> db8c7febef1b222aec0b4e569260b8e058362e32
        });
      } catch (err) {
        this.error = err.response?.data?.message || 'Failed to load reviews';
        console.error('Failed to load reviews:', err);
      } finally {
        this.loading = false;
      }
    },
    truncateContent(content) {
      if (!content || content.length <= this.truncateLimit) return content;
      return content.substring(0, this.truncateLimit) + '...';
    },
    toggleReadMore(reviewId) {
      this.$set(this.showFullReview, reviewId, !this.showFullReview[reviewId]);
    },
    async submitReview() {
<<<<<<< HEAD
      if (!this.$root.user) {
        this.submitMessage = 'Please log in to submit a review.';
        this.submitError = true;
        setTimeout(() => {
          this.$root.toggleView('login');
        }, 2000);
=======
      if (!this.user) {
        this.submitMessage = 'Please log in to submit a review.';
        this.submitError = true;
        setTimeout(() => this.$emit('back-to-login'), 2000);
>>>>>>> db8c7febef1b222aec0b4e569260b8e058362e32
        return;
      }

      this.submitting = true;
      this.submitMessage = '';
      this.submitError = false;
      try {
<<<<<<< HEAD
        const response = await axios.post('/api/writereviews', {
          tmdb_id: this.$root.movieId,
          type: this.$root.movieType,
          rating: this.newReview.rating,
          review_text: this.newReview.review_text.trim()
        });

        this.submitMessage = 'Review submitted successfully';
        this.newReview = { rating: 5, review_text: '' };
        await this.fetchReviews();
      } catch (err) {
        this.submitMessage = err.response?.data?.message || 'Failed to submit review';
        this.submitError = true;
        console.error('Review submission error:', err);
=======
        const response = await axios.post('/api/reviews/submit', { // Use the consolidated submit route
          tmdb_id: this.movieId,
          type: this.movieType,
          rating: this.newReview.rating,
          review_text: this.newReview.review_text
        });
        this.submitMessage = response.data.message;
        this.submitError = false;
        this.newReview = { rating: 5, review_text: '' }; // Clear form
        await this.fetchReviews(); // Re-fetch all reviews to show the new one
      } catch (err) {
        this.submitMessage = err.response?.data?.message || 'Failed to submit review';
        this.submitError = true;
        console.error('Submit review error:', err.response?.data || err.message);
>>>>>>> db8c7febef1b222aec0b4e569260b8e058362e32
      } finally {
        this.submitting = false;
        setTimeout(() => { this.submitMessage = ''; this.submitError = false; }, 3000); // Clear message
      }
<<<<<<< HEAD
    },
    goBack() {
      this.$root.toggleView('info');
=======
>>>>>>> db8c7febef1b222aec0b4e569260b8e058362e32
    }
  }
};
window.ReviewsComponent = ReviewsComponent;// Expose globally