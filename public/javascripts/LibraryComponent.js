//library view, including searching and displaying the user's saved movies.
Vue.component('library-component', {
  template: `
    <section class="library">
      <h2>My Library</h2>
      <div class="search-bar-container">
        <input
          type="text"
          v-model="localSearchQuery"
          placeholder="Search your library..."
          class="search-bar"
          aria-label="Search library"
          @input="onSearchInput"
          @keyup.enter="onSearchInput"
        />
        <button
          class="search-icon"
          @click="onSearchInput"
          aria-label="Search library"
        >
          🔍
        </button>
      </div>
      <div class="library-items">
        <div
          class="library-item grid"
          v-for="item in libraryItems"
          :key="item.id"
          @click="$emit('view-details', item)"
          tabindex="0"
          @keydown.enter="$emit('view-details', item)"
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
            </div>
          </div>
          <p v-if="!libraryItems.length">No movies in your library yet.</p>
        </div>
      </section>
    `,
  props: {
    librarySearchQuery: String,
    libraryItems: Array
  },
  data() {
    return {
      localSearchQuery: this.librarySearchQuery || ''
    };
  },
  watch: {
    librarySearchQuery(newValue) {
      this.localSearchQuery = newValue || '';
    }
  },
  methods: {
    onSearchInput() {
      this.$emit('update:library-search-query', this.localSearchQuery);
      this.$emit('search-library');
    }
  }
});