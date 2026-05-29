// public/javascripts/components/notes-tags-component.js (NEW FILE)

const NotesTagsComponent = {
    template: `
      <section class="notes-tags-page">
        <h2>Manage Notes & Tags for "{{ movieTitle }}"</h2>
        <p v-if="message" :class="{ 'error': error, 'success': !error }" aria-live="polite">{{ message }}</p>

        <div v-if="loading" class="loading">Loading notes & tags...</div>
        <div v-else-if="fetchError" class="error">{{ fetchError }}</div>
        <div v-else-if="movieDbId && user">
          <div class="notes-tags-form">
            <label for="notes-input">Personal Notes:</label>
            <textarea id="notes-input" v-model="localNotes" placeholder="Add your personal notes..." rows="5"></textarea>

            <label for="tags-input">Tags (comma-separated):</label>
            <input type="text" id="tags-input" v-model="localTagsInput" placeholder="e.g., Thrilling, Crime, Sci-Fi" @keyup.enter="addTagFromInput" />

            <div class="tags-display-area">
              <span v-for="tag in currentTagsArray" :key="tag" class="tag-badge">
                {{ tag }} <button @click="removeTag(tag)" class="tag-remove-button">×</button>
              </span>
              <button v-if="currentTagsArray.length > 0 || localTagsInput" @click="clearTags" class="clear-tags-button">Clear All Tags</button>
            </div>

            <button @click="updateNotesAndTags" :disabled="saving" class="save-changes-button">
              {{ saving ? 'Saving...' : 'Save Changes' }}
            </button>
            <button @click="suggestTags" :disabled="suggestingTags" class="suggest-tags-button">
              {{ suggestingTags ? 'Suggesting...' : 'Suggest Tags with AI' }}
            </button>
          </div>
        </div>
        <div v-else>Movie not found in your library for notes & tags.</div>

        <button @click="$emit('back-to-info', { movieId: tmdbId, movieType: movieType })" class="back-button">Back to Movie Info</button>
      </section>
    `,
    props: ['movieDbId', 'tmdbId', 'movieType', 'user'], // movieDbId is the 'id' from 'movies' table
    data() {
      return {
        movieTitle: '', // Display the movie title on this page
        localNotes: '',
        localTagsInput: '', // Input field for comma-separated tags
        currentTagsArray: [], // The array of tags for display and manipulation
        loading: false, // Loading state for fetching notes/tags
        fetchError: null, // Error for fetching notes/tags
        message: '', // General success/error message for save/suggest
        error: false, // Error flag for general messages
        saving: false, // Loading state for saving changes
        suggestingTags: false, // Loading state for AI tag suggestion
      };
    },
    watch: {
      // Watch movieDbId and user props to fetch notes/tags
      movieDbId: { handler: 'fetchNotesAndTags', immediate: true },
      user: { handler: 'fetchNotesAndTags', immediate: true },
    },
    methods: {
        async fetchNotesAndTags() {
            if (!this.movieDbId || !this.user) {
              this.fetchError = 'Movie not found in library or user not logged in.';
              this.loading = false;
              return;
            }
            this.loading = true;
            this.fetchError = null;
            try {
              console.log('Fetching notes/tags for movieDbId:', this.movieDbId); // Debug
              const response = await axios.get(`/api/movies/details?tmdb_id=${this.tmdbId}&type=${this.movieType}`);
              this.movieTitle = response.data.title || response.data.name;
              this.localNotes = response.data.notes || '';
              this.currentTagsArray = response.data.tags || [];
              this.localTagsInput = this.currentTagsArray.join(', ');
            } catch (err) {
              this.fetchError = err.response?.data?.message || 'Failed to load notes and tags.';
              console.error('Fetch error:', err.response?.data || err.message);
            } finally {
              this.loading = false;
            }
          },
      // Add a tag from the input field (e.g., when pressing Enter or blur)
      addTagFromInput() {
        const tagsToAdd = this.localTagsInput.split(',').map(tag => tag.trim()).filter(tag => tag);
        tagsToAdd.forEach(tag => {
          if (tag && !this.currentTagsArray.includes(tag)) {
            this.currentTagsArray.push(tag);
          }
        });
        this.localTagsInput = ''; // Clear input field after adding tags
      },
      removeTag(tagToRemove) {
        this.currentTagsArray = this.currentTagsArray.filter(tag => tag !== tagToRemove);
      },
      clearTags() {
          this.currentTagsArray = [];
          this.localTagsInput = '';
      },
      async updateNotesAndTags() {
        console.log('Updating movieDbId:', this.movieDbId);
        if (!this.user || !this.movieDbId) return;
        this.saving = true;
        this.message = 'Saving changes...';
        this.error = false;
        try {
          this.addTagFromInput();
          const payload = {
            notes: this.localNotes,
            tags: this.currentTagsArray,
          };
          const response = await axios.put(`/api/movies/${this.movieDbId}`, payload);
          this.message = response.data.message;
          this.error = false;
          // Re-fetch to update UI
          await this.fetchNotesAndTags();
        } catch (err) {
          this.message = err.response?.data?.message || 'Failed to save changes.';
          this.error = true;
          console.error('NotesTagsComponent: Failed to update notes/tags:', err.response?.data || err.message);
        } finally {
          this.saving = false;
          setTimeout(() => { this.message = ''; this.error = false; }, 3000);
        }
      },
      async suggestTags() {
        if (!this.user) {
          this.message = 'Please log in to use AI tag suggestions.';
          this.error = true;
          return;
        }
        this.suggestingTags = true;
        this.message = 'Getting AI suggestions...';
        this.error = false;
        try {
          const movieDetailsResponse = await axios.get(`/api/tmdb/details/${this.movieType}/${this.tmdbId}`);
          const movieDetails = movieDetailsResponse.data.details;
          const prompt = `Suggest 3-5 concise, comma-separated tags for the ${this.movieType} "${movieDetails.title || movieDetails.name}" with overview "${movieDetails.overview || 'No overview available.'}". Only list tags, no other text.`;
          const response = await axios.post('/api/openai/ask', { prompt });
          const suggestedTags = response.data.response.split(',').map(tag => tag.trim()).filter(tag => tag);
          suggestedTags.forEach(tag => {
            if (!this.currentTagsArray.includes(tag)) {
              this.currentTagsArray.push(tag);
            }
          });
          this.message = 'AI tags suggested!';
        } catch (err) {
          this.message = err.response?.data?.message || 'Failed to get AI tag suggestions.';
          this.error = true;
          console.error('NotesTagsComponent: Failed to suggest tags:', err.response?.data || err.message);
        } finally {
          this.suggestingTags = false;
          setTimeout(() => { this.message = ''; this.error = false; }, 3000);
        }
      }
    }
  };
  window.NotesTagsComponent = NotesTagsComponent;