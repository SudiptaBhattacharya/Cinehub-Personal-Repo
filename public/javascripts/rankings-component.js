// public/javascripts/components/rankings-component.js

// public/javascripts/components/rankings-component.js

const RankingsComponent = {
  template: `
    <section class="rankings">
      <h2>My Rankings</h2>
      <p v-if="adminMessage" :class="{ 'error': adminError, 'success': !adminError }" aria-live="polite">{{ adminMessage }}</p>
      <div v-if="loading" class="loading">Loading rankings...</div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <div v-else>
        <div class="ranked-list-section">
          <h3>Ranked Items</h3>
          <p v-if="!rankedItems.length" class="no-results">No items ranked yet. Add items from your library below!</p>
          <ul v-else class="ranked-list">
            <li v-for="(item, index) in rankedItems" :key="item.tmdb_id + '-' + item.type">
              <span class="rank-number">{{ index + 1 }}.</span>
              <img v-if="item.poster_path" :src="'https://image.tmdb.org/t/p/w92' + item.poster_path" :alt="item.title" class="rank-item-poster">
              <span class="rank-item-title" @click="viewItemDetails(item.tmdb_id, item.type)">{{ item.title }}</span>
              <span class="rank-item-actions">
                <button @click="moveUp(index)" :disabled="index === 0 || savingRankings" class="rank-action-button">▲</button>
                <button @click="moveDown(index)" :disabled="index === rankedItems.length - 1 || savingRankings" class="rank-action-button">▼</button>
                <button @click="removeItem(item.tmdb_id, item.type)" :disabled="savingRankings" class="rank-action-button remove-button">Remove</button>
              </span>
            </li>
          </ul>
          <button v-if="rankedItems.length" @click="saveRankings" :disabled="savingRankings" class="save-rankings-button">
            {{ savingRankings ? 'Saving Order...' : 'Save Rankings Order' }}
          </button>
        </div>

        <div class="unranked-list-section">
          <h3>Unranked Library Items</h3>
          <p v-if="!unrankedItems.length" class="no-results">No unranked items in your library.</p>
          <ul v-else class="unranked-list">
            <li v-for="item in unrankedItems" :key="'unranked-' + item.tmdb_id + '-' + item.type">
              <img v-if="item.poster_path" :src="'https://image.tmdb.org/t/p/w92' + item.poster_path" :alt="item.title" class="rank-item-poster">
              <span class="rank-item-title" @click="viewItemDetails(item.tmdb_id, item.type)">{{ item.title }}</span>
              <button @click="addUnrankedToRanked(item)" :disabled="savingRankings" class="rank-action-button add-button">Add to Rankings</button>
            </li>
          </ul>
        </div>
      </div>
    </section>
  `,
  props: ['user'],
  data() {
    return {
      rankedItems: [], // Items currently in the user's ranked list
      unrankedItems: [], // Items in user's library but not yet ranked
      loading: false,
      error: null,
      adminMessage: '', // Used for messages specific to this component (success/error)
      adminError: false,
      savingRankings: false, // Loading state for saving ranking changes
    };
  },
  watch: {
    user: {
      handler(newUser) {
        if (newUser) {
          this.fetchRankings(); // Fetch rankings when user logs in/changes
        } else {
          this.rankedItems = [];
          this.unrankedItems = [];
        }
      },
      immediate: true // Fetch on initial load if user is already present
    }
  },
  methods: {
    async fetchRankings() {
      this.loading = true;
      this.error = null;
      try {
        const response = await axios.get('/api/rankings'); // Calls routes/rankings.js GET /
        this.rankedItems = response.data.ranked || [];
        this.unrankedItems = response.data.unranked || [];
      } catch (err) {
        this.error = err.response?.data?.message || 'Failed to load rankings.';
        console.error('RankingsComponent: Failed to fetch rankings:', err.response?.data || err.message);
      } finally {
        this.loading = false;
      }
    },
    // Reordering actions (local array manipulation)
    moveUp(index) {
      if (index === 0) return;
      // Use Vue's $set to ensure reactivity for array element swaps
      const itemToMove = this.rankedItems[index];
      this.$set(this.rankedItems, index, this.rankedItems[index - 1]);
      this.$set(this.rankedItems, index - 1, itemToMove);
    },
    moveDown(index) {
      if (index === this.rankedItems.length - 1) return;
      const itemToMove = this.rankedItems[index];
      this.$set(this.rankedItems, index, this.rankedItems[index + 1]);
      this.$set(this.rankedItems, index + 1, itemToMove);
    },
    async saveRankings() {
      this.savingRankings = true;
      this.adminMessage = '';
      this.adminError = false;
      try {
        // Prepare payload: send only tmdb_id and type in the new order
        const rankingsPayload = this.rankedItems.map((item, index) => ({
          tmdb_id: item.tmdb_id,
          type: item.type,
          // rank_position is calculated by backend based on array order
        }));
        const response = await axios.post('/api/rankings/update', { rankings: rankingsPayload });
        this.adminMessage = response.data.message;
        this.adminError = false;
        await this.fetchRankings(); // Re-fetch to ensure data is consistent from DB
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to save rankings.';
        this.adminError = true;
        console.error('RankingsComponent: Failed to save rankings:', err.response?.data || err.message);
      } finally {
        this.savingRankings = false;
        setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
      }
    },
    async removeItem(tmdb_id, type) {
      if (!confirm('Are you sure you want to remove this item from your rankings? This will not remove it from your library.')) return;
      this.savingRankings = true;
      this.adminMessage = '';
      this.adminError = false;
      try {
        const response = await axios.delete(`/api/rankings/remove/${tmdb_id}/${type}`);
        this.adminMessage = response.data.message;
        this.adminError = false;
        await this.fetchRankings(); // Re-fetch to update both ranked and unranked lists
      } catch (err) {
        this.adminMessage = err.response?.data?.message || 'Failed to remove item from rankings.';
        this.adminError = true;
        console.error('RankingsComponent: Failed to remove item:', err.response?.data || err.message);
      } finally {
        this.savingRankings = false;
        setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
      }
    },
    async addUnrankedToRanked(item) {
      // Local array manipulation first for immediate feedback
      const indexInUnranked = this.unrankedItems.findIndex(unranked => unranked.tmdb_id === item.tmdb_id && unranked.type === item.type);
      if (indexInUnranked > -1) {
          // Temporarily move to ranked, then trigger save
          this.unrankedItems.splice(indexInUnranked, 1); // Remove from unranked
          this.rankedItems.push(item); // Add to the end of ranked
          // Automatically save the new order
          this.saveRankings(); // This will trigger the backend update
      } else {
        this.adminMessage = 'Item not found in unranked list.';
        this.adminError = true;
        setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
      }
    },
    // Method to navigate to info page for items in rankings/unranked lists
    viewItemDetails(tmdbId, type) {
        // Emit an event to main.js to change view to 'info'
        this.$emit('view-details', { movieId: tmdbId.toString(), movieType: type });
    }
  }
};
window.RankingsComponent = RankingsComponent;