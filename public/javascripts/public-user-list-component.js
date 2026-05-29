// public/javascripts/components/public-user-list-component.js 
const PublicUserListComponent = {
    template: `
      <section class="public-list-page">
        <p v-if="adminMessage" :class="{ 'error': adminError, 'success': !adminError }" aria-live="polite">{{ adminMessage }}</p>

        <div v-if="loading" class="loading">Loading {{ listType }} for {{ targetUsername || 'User' }}...</div>
        <div v-else-if="error" class="error">{{ error }}</div>
        <div v-else>
          <h2>{{ targetUsername || 'User' }}'s {{ formatListType(listType) }}</h2>
          <p v-if="!items.length" class="no-results">No items available in this {{ listType }} for {{ targetUsername || 'this user' }}.</p>
          <ul v-else class="public-list-grid">
            <li v-for="item in items" :key="item.tmdb_id + '-' + item.type + '-' + item.status + '-' + item.id">
              <img v-if="item.poster_path" :src="'https://image.tmdb.org/t/p/w200' + item.poster_path" :alt="item.title || item.name" class="list-poster">
              <span v-else class="list-poster-placeholder">{{ (item.title || item.name).charAt(0).toUpperCase() }}</span>
              <div class="list-item-details">
                <h4>{{ item.title || item.name }}</h4>
                <p v-if="item.status">Status: {{ formatStatus(item.status) }}</p> <p v-if="item.rank_position">Rank: {{ item.rank_position }}</p> <p v-if="item.notes">Notes: {{ item.notes }}</p> <p v-if="item.tags && item.tags.length">Tags: {{ item.tags.join(', ') }}</p> </div>
            </li>
          </ul>
        </div>

        <button @click="$emit('back-to-home')" class="back-button">Back to Home</button>
      </section>
    `,
    props: ['targetUserId', 'listType', 'user'], // listType can be 'watchlist', 'rankings', 'library'
    data() {
      return {
        items: [],
        targetUsername: '',
        loading: false,
        error: null,
        adminMessage: '', // Reusing for general message
        adminError: false,
      };
    },
    watch: {
      targetUserId: { handler: 'fetchPublicList', immediate: true },
      listType: { handler: 'fetchPublicList', immediate: true }, // Re-fetch if list type changes
    },
    methods: {
      async fetchPublicList() {
        if (!this.targetUserId || !this.listType) {
          this.error = 'Missing user ID or list type.';
          this.loading = false;
          return;
        }
        this.loading = true;
        this.error = null;
        try {
          const endpoint = `/api/public/users/${this.targetUserId}/${this.listType}`;
          const response = await axios.get(endpoint);
          this.targetUsername = response.data.username;
          this.items = response.data[this.listType] || []; // Data key matches listType (e.g., response.data.watchlist)
          console.log(`PublicUserListComponent: Fetched ${this.listType} for ${this.targetUsername}:`, this.items);
        } catch (err) {
          this.error = err.response?.data?.message || `Failed to load ${this.listType}.`;
          console.error('PublicUserListComponent: Fetch error:', err.response?.data || err.message);
        } finally {
          this.loading = false;
        }
      },
      formatStatus(status) { // Helper for watchlist status display
          switch (status) {
              case 'planned': return 'Planning to Watch';
              case 'watching': return 'Currently Watching';
              case 'finished': return 'Finished Watching';
              default: return status;
          }
      },
      formatListType(type) { // Helper for list type display in heading
          switch (type) {
              case 'watchlist': return 'Watchlist';
              case 'rankings': return 'Rankings';
              case 'library': return 'General Library';
              default: return type;
          }
      }
    }
  };
  window.PublicUserListComponent = PublicUserListComponent;