const express = require('express');
const router = express.Router();
const axios = require('axios'); // Using Axios, which is allowed

router.get('/search', async (req, res) => {
  const query = req.query.query;
  if (!query) {
    return res.status(400).json({ error: 'Query parameter is required' });
  }

  try {
    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) {
      throw new Error('TMDB API key is not configured in .env');
    }
    const response = await axios.get(`https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(query)}&api_key=${apiKey}`);
    res.json(response.data);
  } catch (err) {
    console.error('TMDB API Error:', err.response ? err.response.data : err.message);
    res.status(500).json({ error: err.response ? err.response.data.status_message : err.message });
  }
});

//updating to retuns credits data as well for cast members info
router.get('/details/:type/:id', async (req, res) => {
  const { type, id } = req.params;


  if (!['movie', 'tv'].includes(type)) {
    return res.status(400).json({ message: 'Invalid type. Use "movie" or "tv"' });
  }

  try {
    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) {
      throw new Error('TMDB API key is not configured in .env');
    }
    // Fetch details
    const detailsResponse = await axios.get(
      `https://api.themoviedb.org/3/${type}/${id}?api_key=${apiKey}&append_to_response=credits,videos,images`
    );
    // Fetch reviews separately
    const reviewsResponse = await axios.get(
      `https://api.themoviedb.org/3/${type}/${id}/reviews?api_key=${apiKey}`
    );
    //console.log('TMDB API details response:', detailsResponse.data); // Debugging
    //console.log('TMDB API reviews response:', reviewsResponse.data); // Debugging
    res.json({
      details: detailsResponse.data,
      reviews: reviewsResponse.data.results || [],

      //explicitly returning credits data here
      credits: detailsResponse.data.credits || {cast: [], crew: [] }
    });

  } catch (err) {
    console.error('TMDB details error:', err.response?.data || err.message);
    res.status(500).json({ message: 'Failed to fetch details from TMDB', error: err.response?.data?.status_message || err.message });
  }
});


//new route : /api/tmdb/person/:person_id - fetching
//details for specific actor/director
router.get('/person/:person_id', async(req, res) => {

  const personId = req.params.person_id;

  try{
    const apiKey  = process.env.TMDB_API_KEY;
    if (!apiKey) {
      throw new Error('TMDB API key is not configured in .env');
    }

    const response = await axios.get(`https://api.themoviedb.org/3/person/${personId}?api_key=${apiKey}`);
        res.json(response.data);
  }
  catch(err) {
    console.error('TMDB person details error:', err.response?.data || err.message);
        res.status(500).json({ message: 'Failed to fetch person details', error: err.response?.data?.status_message || err.message });
    }

})

//new route: get /api/tmdb/person/:person_id/credits :
/
router.get('/person/:person_id/credits', async (req, res) => {
  const personId = req.params.person_id;
  try {
      const apiKey = process.env.TMDB_API_KEY;
      if (!apiKey) {
        throw new Error('TMDB API key is not configured in .env');
      }

      // Fetch both movie and TV credits separately
      const movieCreditsResponse = await axios.get(`https://api.themoviedb.org/3/person/${personId}/movie_credits?api_key=${apiKey}`);
      const tvCreditsResponse = await axios.get(`https://api.themoviedb.org/3/person/${personId}/tv_credits?api_key=${apiKey}`);

      res.json({
          movieCredits: movieCreditsResponse.data.cast || [], // Only cast for movies
          tvCredits: tvCreditsResponse.data.cast || []       // Only cast for TV
      });
  } catch (err) {
      console.error('TMDB person credits error:', err.response?.data || err.message);
      res.status(500).json({ message: 'Failed to fetch person credits', error: err.response?.data?.status_message || err.message });
  }
});

// new route: GET /api/tmdb/trending/:time_window -
//Fetching trending movies/TV shows
// time_window - 'day' or 'week'
router.get('/trending/:time_window', async (req, res) => {
  const { time_window } = req.params;

  // Validate the time_window parameter for security
  if (!['day', 'week'].includes(time_window)) {
      return res.status(400).json({ message: 'Invalid time window. Use "day" or "week".' });
  }

  try {
      const apiKey = process.env.TMDB_API_KEY; // Get API key using the helper
      // Use '/trending/all/' to get a mix of both movies and TV shows
      const response = await axios.get(`https://api.themoviedb.org/3/trending/all/${time_window}?api_key=${apiKey}`);
      res.json(response.data); // TMDB response contains 'results' array
  } catch (err) {
      console.error('TMDB trending error:', err.response?.data || err.message);
      res.status(500).json({ message: 'Failed to fetch trending items', error: err.response?.data?.status_message || err.message });
  }
});

module.exports = router;