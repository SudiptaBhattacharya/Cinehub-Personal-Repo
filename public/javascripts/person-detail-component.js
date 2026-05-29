
//public/javascripsts/person-detail-component.js

const PersonDetailComponent = {

    template: `
<div class="person-detail">
<div v-if="loading" class="loading">Loading person details...</div>
<div v-else-if="error" class="error">{{ error }}</div>
<div v-else-if="person && Object.keys(person).length">
  <div class="person-header">
    <img
      v-if="person.profile_path"
      :src="'https://image.tmdb.org/t/p/w300' + person.profile_path"
      :alt="person.name"
      class="person-avatar"
    />
    <span v-else class="person-avatar-placeholder-large">{{ person.name.charAt(0).toUpperCase() }}</span>
    <h2>{{ person.name }}</h2>
    <p v-if="person.birthday">Born: {{ new Date(person.birthday).toLocaleDateString() }}</p>
    <p v-if="person.place_of_birth">From: {{ person.place_of_birth }}</p>
    <p v-if="person.deathday">Died: {{ new Date(person.deathday).toLocaleDateString() }}</p>
  </div>

  <div class="person-bio">
    <h3>Biography:</h3>
    <p>{{ person.biography || 'No biography available.' }}</p>
  </div>

  <div class="person-credits">
    <h3>Filmography:</h3>
    <div v-if="movieCredits.length || tvCredits.length">
      <h4 v-if="movieCredits.length">Movies:</h4>
      <ul v-if="movieCredits.length" class="credits-list">
        <li v-for="credit in movieCredits" :key="'movie-' + credit.id" @click="viewMovieDetails(credit.id, 'movie')" tabindex="0" @keydown.enter="viewMovieDetails(credit.id, 'movie')">
          <img v-if="credit.poster_path" :src="'https://image.tmdb.org/t/p/w92' + credit.poster_path" :alt="credit.title" class="credit-poster">
          <span v-else class="credit-poster-placeholder">{{ credit.title ? credit.title.charAt(0).toUpperCase() : '?' }}</span>
          <span class="credit-title">{{ credit.title }}</span>
          <span v-if="credit.character" class="credit-character"> as {{ credit.character }}</span>
        </li>
      </ul>
      <p v-else-if="!tvCredits.length">No movie credits available.</p>

      <h4 v-if="tvCredits.length">TV Shows:</h4>
      <ul v-if="tvCredits.length" class="credits-list">
        <li v-for="credit in tvCredits" :key="'tv-' + credit.id" @click="viewMovieDetails(credit.id, 'tv')" tabindex="0" @keydown.enter="viewMovieDetails(credit.id, 'tv')">
          <img v-if="credit.poster_path" :src="'https://image.tmdb.org/t/p/w92' + credit.poster_path" :alt="credit.name" class="credit-poster">
          <span v-else class="credit-poster-placeholder">{{ credit.name ? credit.name.charAt(0).toUpperCase() : '?' }}</span>
          <span class="credit-title">{{ credit.name }}</span>
          <span v-if="credit.character" class="credit.character"> as {{ credit.character }}</span>
        </li>
      </ul>
      <p v-else-if="!movieCredits.length">No TV show credits available.</p>
    </div>
    <p v-else>No filmography available.</p>
  </div>
</div>
<div v-else>Person details not available.</div>

<button @click="$emit('back-to-info')" class="back-button">Back to Movie/TV Show</button>
</div>

`,

props: ['personId'] , //from main.js, personId received

data() {
    return {
        person: {}, // Stores main person details (name, bio, etc.)
        movieCredits: [], // Stores list of movie credits
        tvCredits: [], // Stores list of TV credits
        loading: false,
        error: null,
    };
},

watch: {
    //watching for personId prop changes to re-fetch data
    personId: {handler: 'fetchPersonDetails', immediate: true},
},

methods: {
    async fetchPersonDetails() {
        if (!this.personId) {
          this.error = 'Missing person ID.';
          this.person = {};
          this.movieCredits = [];
          this.tvCredits = [];
          this.loading = false;
          return;
        }
        this.loading = true;
        this.error = null;
        try {
          // Fetch person's general details (name, bio, dates)
          const personResponse = await axios.get(`/api/tmdb/person/${this.personId}`);
          this.person = personResponse.data;
          console.log('PersonDetailComponent: Person details fetched:', this.person);

          // Fetch person's movie and TV credits
          const creditsResponse = await axios.get(`/api/tmdb/person/${this.personId}/credits`);
          this.movieCredits = creditsResponse.data.movieCredits;
          console.log('PersonDetailComponent: Credits fetched:', this.movieCredits);
          this.tvCredits = creditsResponse.data.tvCredits;
          console.log('PersonDetailComponent: Credits fetched:', this.tvCredits);

        } catch (err) {
          this.error = err.response?.data?.message || 'Failed to load person details or credits.';
          console.error('PersonDetailComponent: Fetch error:', err.response?.data || err.message);
        } finally {
          this.loading = false;
        }
      },
      // Method to navigate back to movie/TV show details from a person's filmography
      viewMovieDetails(tmdbId, type) {
        // Emit event to main.js to change view back to 'info' and pass relevant movie data
        this.$emit('view-movie-details', { movieId: tmdbId.toString(), movieType: type });
      }
}
};

window.PersonDetailComponent = PersonDetailComponent; //exposing globally