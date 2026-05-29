//for the home view
// public/javascripts/components/home-component.js


const HomeComponent = {
  template: `
    <div class="home-container">
      <h2>Welcome to CineHub</h2>
      <p>Discover, track, and explore your favorite movies and shows!</p>

      <!-- AI Recommendation Button -->
      <button @click="getRecommendation">
        {{ firstRecommendationFetched ? '🔁 Refresh Recommendations' : '🎬 Get AI Recommendation' }}
      </button>

      <!-- AI Recommendations Section -->
      <div v-if="recommendation.length" class="recommendation-box">
        <h3>🎬 AI-Picked Hidden Gems</h3>
        <ul class="recommendation-list">
          <li v-for="(movie, index) in recommendation" :key="index" class="recommendation-item">
            <a v-if="movie.title" href="#" @click.prevent="viewDetails(movie)" class="recommendation-link">
              • {{ movie.title }}
            </a>
            <span v-else class="recommendation-error">• {{ movie }}</span>
          </li>
        </ul>
      </div>

      <!-- Search Section -->
      <div class="search-container">
        <input
          type="text"
          class="search-bar"
          placeholder="Search for movies or TV shows..."
          v-model="searchQuery"
          @input="handleInput"
          @keyup.enter="handleSearch"
          aria-label="Search for movies or TV shows"
        />
        <button class="search-icon" @click="handleSearch" aria-label="Search">
          <svg viewBox="0 0 24 24" width="24" height="24">
            <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
          </svg>
        </button>
      </div>

      <!-- Extended Search (Mood, Tag, Theme) -->
      <div class="extended-search" style="margin: 0 auto 1rem auto; max-width: 500px; display: flex; gap: 8px;">
        <input v-model="extendedMood" placeholder="Mood (e.g. thrilling, feel-good)" aria-label="Mood" />
        <input v-model="extendedTag" placeholder="Tag (e.g. murder-mystery, time travel)" aria-label="Tag" />
        <input v-model="extendedTheme" placeholder="Theme (e.g. coming-of-age, dystopian)" aria-label="Theme" />
      </div>

      <!-- Search Results -->
      <div class="results">
        <div
          class="result-item"
          v-for="item in filteredDisplayItems"
          :key="item.id"
          @click="viewDetails(item)"
        >
          <img
            v-if="item.poster_path"
            :src="'https://image.tmdb.org/t/p/w200' + item.poster_path"
            :alt="item.title || item.name"
          />
          <p>{{ item.title || item.name }}</p>
          <p>{{ item.release_date || item.first_air_date }}</p>
        </div>
      </div>
      <p v-if="searchQuery && !filteredDisplayItems.length" class="no-results">No results found</p>

      <!-- Trending Section -->
      <div class="trending-section">
        <h3>Trending Movies & TV Shows (Today)</h3>
        <p v-if="trendingLoading" class="loading-message">Loading trending items...</p>
        <p v-if="trendingError" class="error-message">{{ trendingError }}</p>
        <div v-else-if="trendingItems.length" class="results">
          <div
            class="result-item"
            v-for="item in trendingItems"
            :key="'trending-' + item.id + '-' + item.media_type"
            @click="viewDetails(item)"
          >
            <img
              v-if="item.poster_path"
              :src="'https://image.tmdb.org/t/p/w200' + item.poster_path"
              :alt="item.title || item.name"
            />
            <p>{{ item.title || item.name }}</p>
            <p class="trending-media-type">({{ item.media_type === 'movie' ? 'Movie' : 'TV Show' }})</p>
            <p>{{ item.release_date || item.first_air_date }}</p>
          </div>
        </div>
        <p v-else class="no-results">No trending items available.</p>
      </div>
    </div>
  `,

  data() {
    return {
      searchQuery: '',
      display_items: [],
      recommendation: [],
      extendedMood: '',
      extendedTag: '',
      extendedTheme: '',
      trendingItems: [],
      trendingLoading: false,
      trendingError: '',
      firstRecommendationFetched: false,
      enrichedItems: [], // Store enriched data
    };
  },

  mounted() {
    this._debouncedSearch = _.debounce(this.handleSearch, 300);
    this.fetchTrendingItems();
  },

  watch: {
    display_items: {
      immediate: true,
      handler(newItems) {
        console.log('Watch triggered with new items:', newItems);
        this.enrichItems(newItems); // Call the method with proper context
      },
    },
  },

  computed: {
    filteredDisplayItems() {
      console.log('Filtering enriched items with mood:', this.extendedMood, 'tag:', this.extendedTag, 'theme:', this.extendedTheme);
      if (!this.extendedMood && !this.extendedTag && !this.extendedTheme) {
        return this.enrichedItems;
      }

      const mood = this.extendedMood ? this.extendedMood.toLowerCase() : '';
      const tag = this.extendedTag ? this.extendedTag.toLowerCase() : '';
      const theme = this.extendedTheme ? this.extendedTheme.toLowerCase() : '';

      return this.enrichedItems.filter(item => {
        const genreMap = {
          28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
          99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
          27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction',
          10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western'
        };
        const genreNames = item.genre_ids ? item.genre_ids.map(id => genreMap[id] || 'Unknown').join(', ').toLowerCase() : '';
        const overview = (item.overview || '').toLowerCase();
        const title = (item.title || item.name || '').toLowerCase();
        const tagString = (item.tags || []).join(', ').toLowerCase();
        const notes = (item.notes || '').toLowerCase();

        const moodMatch = !mood || overview.includes(mood) || title.includes(mood) || genreNames.includes(mood) || notes.includes(mood);
        const tagMatch = !tag || overview.includes(tag) || title.includes(tag) || genreNames.includes(tag) || tagString.includes(tag) || notes.includes(tag);
        const themeMatch = !theme || overview.includes(theme) || title.includes(theme) || genreNames.includes(theme) || tagString.includes(theme) || notes.includes(theme);

        return moodMatch || tagMatch || themeMatch; // Allow any match
      });
    },
  },

  methods: {
    debounce(func, wait) {
      let timeout;
      return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
      };
    },

    getRecommendation: async function () {
      let personalizationData = {};
      if (this.$root.user) {
        try {
          const response = await axios.get('/api/movies/personalization-data');
          personalizationData = response.data;
        } catch (err) {
          console.error('Failed to fetch personalization data:', err);
        }
      }

      let previousTitles = JSON.parse(localStorage.getItem('previousRecommendations') || '[]');
      const seed = Math.floor(Math.random() * 1000);

      const prompt = `
User's recent searches: ${personalizationData.uniqueQueries.join(', ') || 'None'}
User's saved movies: ${personalizationData.libraryRows.map(m => m.title).join(', ') || 'None'}

[seed: ${seed}] Recommend 5 *unique and underrated* high-quality movies released after 2015, each from a different genre for university students:
- thriller
- romantic
- horror
- comedy
- sci-fi

Avoid popular titles and these ones already shown: ${previousTitles.join(', ')}

Return a JSON array like:
["Coherence", "Palm Springs", "The Invitation", "Love and Monsters", "Colossal"]
`;

      this.recommendation = [];

      try {
        const response = await axios.post('/api/openai/ask', { prompt });

        let titles;
        try {
          let cleaned = response.data.response.trim();
          if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/```json|```/g, '').trim();
          }
          titles = JSON.parse(cleaned);
        } catch {
          titles = response.data.response
            .split('\n')
            .map(line => line.replace(/^\d+[\).\s]*/, '').trim())
            .filter(Boolean);
        }

        const enrichedResults = await Promise.all(
          titles.map(async title => {
            try {
              const tmdbRes = await axios.get(`/api/tmdb/search`, { params: { query: title } });
              const match = tmdbRes.data.results?.find(r =>
                r.title?.toLowerCase() === title.toLowerCase() ||
                r.name?.toLowerCase() === title.toLowerCase()
              ) || tmdbRes.data.results?.[0];
              return match && match.title
                ? {
                    title: match.title,
                    id: match.id,
                    media_type: 'movie'
                  }
                : null;
            } catch (err) {
              console.warn(`TMDb search failed for "${title}"`);
              return null;
            }
          })
        );

        const validRecommendations = enrichedResults.filter(m => m);

        this.recommendation = validRecommendations.length
          ? validRecommendations
          : [{ title: "No valid recommendations found. Please try again." }];

        this.firstRecommendationFetched = true;
        const newTitles = validRecommendations.map(m => m.title);
        const updatedTitles = [...new Set([...previousTitles, ...newTitles])];
        localStorage.setItem('previousRecommendations', JSON.stringify(updatedTitles));
      } catch (error) {
        console.error("Failed to get recommendation:", error);
        this.recommendation = [{ title: "Sorry, couldn't fetch recommendations." }];
      }
    },

    handleInput() {
      this._debouncedSearch();
    },

    async handleSearch() {
      if (!this.searchQuery.trim()) {
        this.display_items = [];
        return;
      }
      try {
        if (this.$root.user) {
          await axios.post('/api/movies/search-history', { query: this.searchQuery });
        }
        const response = await axios.get(`/api/tmdb/search?query=${encodeURIComponent(this.searchQuery)}`);
        this.display_items = response.data.results || [];
      } catch (err) {
        console.error('TMDB search failed:', err);
        this.display_items = [];
      }
    },

    async fetchTrendingItems() {
      this.trendingLoading = true;
      this.trendingError = '';
      try {
        const response = await axios.get('/api/tmdb/trending/day');
        this.trendingItems = response.data.results || [];
        console.log('HomeComponent: Fetched trending items:', this.trendingItems);
      } catch (err) {
        this.trendingError = err.response?.data?.message || 'Failed to load trending items.';
        console.error('HomeComponent: Failed to fetch trending items:', err.response?.data || err.message);
      } finally {
        this.trendingLoading = false;
      }
    },

    viewDetails(item) {
      const movieId = item.id.toString();
      const movieType = item.title ? 'movie' : 'tv';
      console.log('HomeComponent: Emitting view-details for:', { movieId, movieType, itemTitle: item.title || item.name });
      const mediaType = item.media_type || (item.title ? 'movie' : 'tv');
      this.$emit('view-details', { movieId: item.id.toString(), movieType: mediaType });
    },

    async enrichItems(items) {
      if (!this.$root.user || !items.length) {
        this.enrichedItems = [...items];
        return;
      }
      const enriched = await Promise.all(items.map(async item => {
        try {
          const response = await axios.get(`/api/movies/details?tmdb_id=${item.id}&type=${item.title ? 'movie' : 'tv'}`);
          return { ...item, tags: response.data.tags || [], notes: response.data.notes || '' };
        } catch (err) {
          console.warn(`Failed to enrich item ${item.id}:`, err.message);
          // Fallback to original item data if 404
          return { ...item, tags: [], notes: '' };
        }
      }));
      this.enrichedItems = enriched;
    },
  },

  created() {
    this._debouncedSearch = this.debounce(this.handleSearch, 300);
    this.firstRecommendationFetched = false;
  },
};

window.HomeComponent = HomeComponent;