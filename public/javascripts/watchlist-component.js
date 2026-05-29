// public/javascripts/components/watchlist-component.js 

const WatchlistComponent = {
    template: `
      <section class="watchlist-page">
        <h2>My Watchlist</h2>
        <p v-if="adminMessage" :class="{ 'error': adminError, 'success': !adminError }" aria-live="polite">{{ adminMessage }}</p>

        <div class="watchlist-filter">
          <button @click="filterStatus = 'all'" :class="{ 'active': filterStatus === 'all' }">All Items</button>
          <button @click="filterStatus = 'watching'" :class="{ 'active': filterStatus === 'watching' }">Currently Watching</button>
          <button @click="filterStatus = 'finished'" :class="{ 'active': filterStatus === 'finished' }">Finished Watching</button>
          <button @click="filterStatus = 'planned'" :class="{ 'active': filterStatus === 'planned' }">Planning to Watch</button>
        </div>

        <div v-if="loading" class="loading">Loading watchlist...</div>
        <div v-else-if="error" class="error">{{ error }}</div>
        <div v-else>
          <div v-if="filteredWatchlist.length" class="watchlist-items-grid">
            <div
              class="watchlist-item-card"
              v-for="item in filteredWatchlist"
              :key="item.id" >
              <img
                v-if="item.poster_path"
                :src="'https://image.tmdb.org/t/p/w200' + item.poster_path"
                :alt="item.title || item.name"
                @click="viewItemDetails(item.tmdb_id, item.type)" class="watchlist-poster"
              />
              <span v-else class="watchlist-poster-placeholder" @click="viewItemDetails(item.tmdb_id, item.type)">{{ item.title ? item.title.charAt(0).toUpperCase() : '?' }}</span>

              <div class="watchlist-item-details">
                  <h4 @click="viewItemDetails(item.tmdb_id, item.type)">{{ item.title || item.name }}</h4>
                  <p>Status: <span :class="'status-' + item.status">{{ formatStatusDisplay(item.status) }}</span></p>
                  <div class="watchlist-actions">
                    <select v-model="item.status" @change="updateItemStatus(item)" aria-label="Change item status">
                      <option value="planned">Planning to Watch</option>
                      <option value="watching">Currently Watching</option>
                      <option value="finished">Finished Watching</option>
                    </select>
                    <button @click="deleteItem(item.id)" class="delete-button">Remove</button>
                  </div>
              </div>
            </div>
          </div>
          <p v-else class="no-results">No items in your watchlist for this filter.</p>
        </div>
      </section>
    `,
    props: ['user'],
    data() {
      return {
        watchlist: [], // Stores all fetched watchlist items
        loading: false,
        error: null, // For fetch errors
        filterStatus: 'all', // all, watching, finished, planned
        adminMessage: '', // For general component messages (success/error)
        adminError: false,
      };
    },
    computed: {
      filteredWatchlist() {
        if (this.filterStatus === 'all') {
          return this.watchlist;
        }
        return this.watchlist.filter(item => item.status === this.filterStatus);
      },
      formatStatusDisplay() { // Helper to convert status enum to display text
          return (status) => {
              switch (status) {
                  case 'planned': return 'Planning to Watch';
                  case 'watching': return 'Currently Watching';
                  case 'finished': return 'Finished Watching';
                  default: return status;
              }
          };
      }
    },
    watch: {
      user: {
        handler(newUser) {
          if (newUser) {
            this.fetchWatchlist(); // Fetch watchlist when user logs in/changes
          } else {
            this.watchlist = []; // Clear watchlist if user logs out
          }
        },
        immediate: true // Fetch on initial load if user is already present
      }
    },
    methods: {
      async fetchWatchlist() {
        if (!this.user) return; // Don't fetch if no user
        this.loading = true;
        this.error = null;
        try {
          const response = await axios.get('/api/watchlist/list'); // Fetches all items for the user
          this.watchlist = response.data.watchlist || [];
        } catch (err) {
          this.error = err.response?.data?.message || 'Failed to load watchlist.';
          console.error('WatchlistComponent: Failed to fetch watchlist:', err.response?.data || err.message);
        } finally {
          this.loading = false;
        }
      },
      async updateItemStatus(item) { // Called when dropdown changes for an item
        this.adminMessage = 'Updating status...';
        this.adminError = false;
        try {
          const payload = {
            tmdb_id: item.tmdb_id,
            type: item.type,
            title: item.title,
            poster_path: item.poster_path, // Keep these for reuse in /add endpoint
            status: item.status, // The updated status from v-model
          };
          // Reuse the /api/watchlist/add endpoint for updates
          const response = await axios.post('/api/watchlist/add', payload);
          this.adminMessage = response.data.message;
          this.adminError = false;
          // No need to re-fetch all items unless something fundamentally broke; v-model handles local update
        } catch (err) {
          this.adminMessage = err.response?.data?.message || 'Failed to update status.';
          this.error = true;
          console.error('WatchlistComponent: Failed to update status:', err.response?.data || err.message);
          await this.fetchWatchlist(); // Re-fetch all if update fails to ensure consistency
        } finally {
          setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
        }
      },
      async deleteItem(itemId) { // itemId is the ID from user_watchlists table
        if (!confirm('Are you sure you want to remove this item from your watchlist?')) return;
        this.adminMessage = 'Removing item...';
        this.adminError = false;
        try {
          const response = await axios.delete(`/api/watchlist/${itemId}`); // Use existing DELETE /api/watchlist/:id
          this.adminMessage = response.data.message;
          this.error = false;
          await this.fetchWatchlist(); // Re-fetch to update the list
        } catch (err) {
          this.adminMessage = err.response?.data?.message || 'Failed to remove item.';
          this.error = true;
          console.error('WatchlistComponent: Failed to remove item:', err.response?.data || err.message);
        } finally {
          setTimeout(() => { this.adminMessage = ''; this.adminError = false; }, 3000);
        }
      },
      viewItemDetails(tmdbId, type) {
          // Emit event to main.js to navigate to info page
          this.$emit('view-details', { movieId: tmdbId.toString(), movieType: type });
      }
    }
  };
  window.WatchlistComponent = WatchlistComponent; // Expose globally