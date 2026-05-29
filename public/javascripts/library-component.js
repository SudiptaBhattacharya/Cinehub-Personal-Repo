//library view, including searching and displaying the user's saved movies.
// public/javascripts/components/library-component.js

// public/javascripts/components/library-component.js

const LibraryComponent = {
  template: `
    <section class="library">
      <h2>My Library</h2>
      <input
        type="text"
        v-model="librarySearchQuery"
        placeholder="Search your library..."
        class="search-bar"
        aria-label="Search library"
        @input="searchLibrary"
      />
      <p v-if="libraryLoading">Loading library...</p>
      <div class="library-items">
        <div
          class="library-item grid"
          v-for="item in filteredLibraryItems"
          :key="item.id"
          @click="viewDetails(item)"
          tabindex="0"
          @keydown.enter="viewDetails(item)"
        >
          <div class="grid-column">
            <span class="library-item-header">
              <div class="library-item-title">{{ item.title }}</div>
            </span>
            <span class="library-item-body">
              <div class="library-item-overview">{{ item.overview }}</div>
              <div class="library-item-tags" v-if="item.tags">Tags: {{ item.tags }}</div>
              <div class="library-item-genres" v-if="item.genres">Genres: {{ item.genres }}</div>
              <div class="library-item-notes" v-if="item.notes">Notes: {{ item.notes }}</div>
            </span>
          </div>
          <div class="grid-column">
            <img
              class="library-item-poster"
              :src="'https://image.tmdb.org/t/p/original/' + item.poster_path"
              :alt="item.title + ' poster'"
              v-if="item.poster_path"
            />
            <button @click.stop="deleteItem(item.id)" class="delete-button">Delete</button>

          </div>
        </div>
        <p v-if="!filteredLibraryItems.length && !libraryLoading" class="no-results">No movies in your library yet or no results found.</p>
      </div>
    </section>
  `,
  props: ['user'], // Receive user data
  data() {
    return {
      librarySearchQuery: '',
      libraryItems: [], // All items from the database
      libraryLoading: false,
    };
  },
  computed: {
    // Filter items based on search query
    filteredLibraryItems() {
      if (!this.librarySearchQuery) {
        return this.libraryItems;
      }
      const query = this.librarySearchQuery.toLowerCase();
      return this.libraryItems.filter(item =>
        (item.title && item.title.toLowerCase().includes(query)) ||
        (item.overview && item.overview.toLowerCase().includes(query)) ||
        (item.genres && item.genres.toLowerCase().includes(query)) ||
        (item.tags && item.tags.join(',').toLowerCase().includes(query)) ||  // <-- FIXED
        (item.notes && item.notes.toLowerCase().includes(query))
      );
      
    }
  },
  watch: {
    user: {
      handler(newUser) {
        if (newUser) {
          this.fetchLibrary();
        } else {
          this.libraryItems = []; // Clear library if user logs out
        }
      },
      immediate: true // Fetch on initial load if user is already present
    }
  },
  methods: {
 // In public/javascripts/components/library-component.js
async fetchLibrary() {
  this.libraryLoading = true;
  try {
    const response = await axios.get('/api/movies/list');
    // Now expecting response.data.movies (an array)
    this.libraryItems = response.data.movies || [];
  } catch (err) {
    console.error('Failed to fetch library:', err);
    this.libraryItems = [];
  } finally {
    this.libraryLoading = false;
  }
},
// And in searchLibrary, if it still calls the server:
async searchLibrary() {
  this.libraryLoading = true;
  if (!this.librarySearchQuery) {
    await this.fetchLibrary();
    return;
  }
  try {
    const response = await axios.get(`/api/movies/search?query=${encodeURIComponent(this.librarySearchQuery)}`);
    this.libraryItems = response.data.movies || []; // Expecting response.data.movies
  } catch (err) {
    console.error('Failed to search library:', err);
    this.libraryItems = [];
  } finally {
    this.libraryLoading = false;
  }
},
    viewDetails(item) {
      // Emit event to parent to navigate to info page
      this.$emit('view-details', { movieId: item.tmdb_id, movieType: item.type });
    },

    async deleteItem(movieId) { // This movieId is the DB ID (id from movies table)
      if (!confirm('Are you sure you want to delete this movie from your library?')) return;
      this.libraryLoading = true;
      try {
        const response = await axios.delete(`/api/movies/${movieId}`); // Send DB ID
        this.adminMessage = response.data.message; // Use adminMessage for feedback
        this.adminError = false;
        await this.fetchLibrary(); // Re-fetch to update list
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to delete movie.';
        this.adminError = true;
        console.error('LibraryComponent: Failed to delete item:', err.response?.data || err.message);
      } finally {
        this.libraryLoading = false;
        setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
      }
    },
  }
};
window.LibraryComponent = LibraryComponent; // Expose globally