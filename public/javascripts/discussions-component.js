// public/javascripts/components/discussions-component.js
const DiscussionsComponent = {
  template: `
    <section class="discussions-page">
      <h2>Discussions</h2>
      <p v-if="message" :class="{ 'error': error, 'success': !error }" aria-live="polite">{{ message }}</p>

      <div class="add-discussion-form" v-if="user">
        <h3>Start a New Discussion</h3>
        <form @submit.prevent="postDiscussion">
          <input type="text" v-model="newDiscussion.title" placeholder="Discussion Title" aria-label="Discussion Title" required />
          <textarea v-model="newDiscussion.content" placeholder="Your main post content..." aria-label="Discussion Content" required></textarea>
          <button type="submit" :disabled="postingDiscussion">{{ postingDiscussion ? 'Posting...' : 'Post Discussion' }}</button>
        </form>
      </div>
      <p v-else class="login-prompt">Please <a href="#" @click.prevent="$emit('back-to-login')">log in</a> to start a discussion.</p>

      <div v-if="loading" class="loading">Loading discussions...</div>
      <div v-else-if="currentError" class="error">{{ currentError }}</div>
      <div v-else>
        <p v-if="!discussions.length" class="no-results">No discussions available yet. Be the first to post!</p>
        <ul v-else class="discussion-list">
          <li v-for="discussion in discussions" :key="discussion.id" class="discussion-item"
           @click="console.log('Clicked discussion LI with ID:', discussion.id); viewTopicDetails(discussion.id)"
           tabindex="0" @keydown.enter="viewTopicDetails(discussion.id)">
            <strong>{{ discussion.title }}</strong> by {{ discussion.author || discussion.username }} ({{ new Date(discussion.created_at).toLocaleDateString() }})
            <p>{{ discussion.content.substring(0, 200) + '...' }}</p>
            </li>
        </ul>
      </div>
    </section>
  `,
  props: ['user'],
  data() {
    return {
      discussions: [],
      loading: false,
      currentError: null, // Renamed from 'error' to avoid conflict with 'error' message prop
      message: '', // General message for success/error
      error: false, // Error flag for general messages
      newDiscussion: { title: '', content: '' },
      postingDiscussion: false, // Loading state for posting
    };
  },
  watch: {
    user: {
      handler(newUser) {
        if (newUser) {
          this.fetchDiscussions();
        } else {
          this.discussions = []; // Clear discussions if not logged in
        }
      },
      immediate: true
    }
  },
  methods: {
    async fetchDiscussions() {
      this.loading = true;
      this.currentError = null;
      try {
        const response = await axios.get('/api/discussions'); // Your backend route for discussions
        this.discussions = response.data.discussions || [];
      } catch (err) {
        this.currentError = err.response?.data?.message || 'Failed to load discussions';
        console.error('DiscussionsComponent: Failed to fetch discussions:', err.response?.data || err.message);
      } finally {
        this.loading = false;
      }
    },
    async postDiscussion() {
      if (!this.user) {
        this.message = 'Please log in to post a discussion.';
        this.error = true;
        setTimeout(() => this.$emit('back-to-login'), 2000);
        return;
      }
      this.postingDiscussion = true;
      this.message = '';
      this.error = false;
      try {
        const response = await axios.post('/api/discussions', this.newDiscussion); // Send new topic data
        this.message = response.data.message;
        this.error = false;
        this.newDiscussion = { title: '', content: '' }; // Clear form
        await this.fetchDiscussions(); // Re-fetch list to show new post
      } catch (err) {
        this.message = err.response?.data?.message || 'Failed to post discussion.';
        this.error = true;
        console.error('DiscussionsComponent: Failed to post discussion:', err.response?.data || err.message);
      } finally {
        this.postingDiscussion = false;
        setTimeout(() => { this.message = ''; this.error = false; }, 3000); // Clear message
      }
    },
    // NEW: Method to navigate to single topic details page
    viewTopicDetails(topicId) {
      this.$emit('view-topic-details', topicId); // Emit event to main.js
    }
  }
};
window.DiscussionsComponent = DiscussionsComponent;