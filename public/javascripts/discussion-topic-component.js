

// public/javascripts/components/discussion-topic-component.js

const DiscussionTopicComponent = {
  template: `
    <section class="discussion-topic-page">
      <p v-if="message" :class="{ 'error': error, 'success': !error }" aria-live="polite">{{ message }}</p>

      <div v-if="loading" class="loading">Loading topic...</div>
      <div v-else-if="currentError" class="error">{{ currentError }}</div>
      <div v-else-if="topic && Object.keys(topic).length">
        <div class="topic-header">
          <h2>{{ topic.title }}</h2>
          <p class="topic-meta">Posted by <strong>{{ topic.username }}</strong> on {{ new Date(topic.created_at).toLocaleDateString() }}</p>
        </div>
        <div class="topic-content">
          <p>{{ topic.content }}</p>
        </div>

        <div class="topic-comments">
          <h3>Comments</h3>
          <p v-if="!comments.length" class="no-results">No comments yet. Be the first to reply!</p>
          <ul v-else class="comments-list">
            <li v-for="comment in comments" :key="comment.id" class="comment-item">
              <p class="comment-author"><strong>{{ comment.username }}</strong> on {{ new Date(comment.created_at).toLocaleDateString() }}:</p>
              <p class="comment-text">{{ comment.comment_text }}</p>
            </li>
          </ul>

          <div class="add-comment-form" v-if="user">
            <h4>Post a Comment</h4>
            <form @submit.prevent="postComment">
              <textarea v-model="newCommentText" placeholder="Your comment..." aria-label="Your comment" required></textarea>
              <button type="submit" :disabled="postingComment">{{ postingComment ? 'Posting...' : 'Post Comment' }}</button>
            </form>
          </div>
          <p v-else class="login-prompt">Please <a href="#" @click.prevent="$emit('back-to-login')">log in</a> to post a comment.</p>
        </div>
      </div>
      <div v-else>Topic not found.</div>

      <button @click="$emit('back-to-discussions')" class="back-button">Back to All Discussions</button>
    </section>
  `,
  props: ['topicId', 'user'], // Receives topicId from main.js
  data() {
    return {
      topic: null, // Stores the main topic details
      comments: [], // Stores the list of comments
      loading: false,
      currentError: null, // Renamed from 'error' to avoid conflict with 'error' message prop
      message: '', // General message for success/error
      error: false, // Error flag for general messages
      newCommentText: '', // For new comment input
      postingComment: false, // Loading state for posting comment
    };
  },
  mounted() { // ADD THIS HOOK
    console.log('DiscussionTopicComponent: MOUNTED! Props (topicId, user):', this.topicId, this.user ? this.user.username : 'null');
    if (this.topicId) { // Ensure fetch is called if mounted with ID
      this.fetchTopicAndComments();
    }
  },
  watch: {
    topicId: {
      handler(newVal) {
        console.log('DiscussionTopicComponent Watcher: topicId changed to', newVal); // ADD THIS
        this.fetchTopicAndComments();
      },
      immediate: true
    },
    user: {
      handler(newUser) {
        console.log('DiscussionTopicComponent Watcher: user changed to', newUser ? newUser.username : 'null'); // ADD THIS
        this.fetchTopicAndComments();
      },
      immediate: true
    },
  },
  methods: {
    async fetchTopicAndComments() {
      console.log('DiscussionTopicComponent: fetchTopicAndComments called. Current topicId prop:', this.topicId); // ADD THIS
      if (!this.topicId) {
        this.currentError = 'Missing topic ID.';
        this.topic = null;
        this.comments = [];
        this.loading = false;
        console.warn('DiscussionTopicComponent: Skipping fetch due to missing topic ID.'); // ADD THIS
        return;
      }
      this.loading = true;
      this.currentError = null;
      try {
        // Axios call to your backend to get topic and comments
        const response = await axios.get(`/api/discussions/topic/${this.topicId}`);
        console.log('DiscussionTopicComponent: Backend response:', response.data); // ADD THIS (Check this log!)
        this.topic = response.data.topic;
        this.comments = response.data.comments;
      } catch (err) {
        this.currentError = err.response?.data?.message || 'Failed to load discussion topic or comments.';
        console.error('DiscussionTopicComponent: Fetch error:', err.response?.data || err.message); // THIS LOG WILL SHOW THE ERROR
      } finally {
        this.loading = false;
      }
    },
    async postComment() {
      console.log('--- postComment method CALLED ---'); // ADD THIS AS THE VERY FIRST LINE HERE

      if (!this.user) {
        console.log('postComment: User not logged in.'); // Add this for clarity
        this.message = 'Please log in to post a comment.';
        this.error = true;
        setTimeout(() => this.$emit('back-to-login'), 2000);
        return;
      }
      if (!this.newCommentText || this.newCommentText.length < 5) {
          console.log('postComment: Validation failed (comment too short).'); // Add this for clarity
          this.message = 'Comment cannot be empty and must be at least 5 characters.';
          this.error = true;
          return;
      }
      console.log('postComment: Validation passed. Attempting Axios POST.'); // Add this for clarity

      this.postingComment = true;
      this.message = '';
      this.error = false;
      try {
        const response = await axios.post(`/api/discussions/topic/${this.topicId}/comment`, { comment_text: this.newCommentText });
        console.log('postComment: Axios POST successful. Response:', response.data); // Add this for clarity
        this.message = response.data.message;
        this.error = false;
        this.newCommentText = ''; // Clear form
        await this.fetchTopicAndComments(); // Re-fetch to show new comment
      } catch (err) {
        console.error('postComment: Axios POST failed. Error:', err.response?.data || err.message); // Add this for clarity
        this.message = err.response?.data?.message || 'Failed to post comment.';
        this.error = true;
      } finally {
        console.log('postComment: Method finished. Setting postingComment to false.'); // Add this for clarity
        this.postingComment = false;
        setTimeout(() => { this.message = ''; this.error = false; }, 3000);
      }
    }
  }
};
window.DiscussionTopicComponent = DiscussionTopicComponent;// Expose globally