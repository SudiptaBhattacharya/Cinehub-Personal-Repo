require('dotenv').config();
const express = require('express');
//xss-clean
const xss = require('xss-clean');

const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const db = require('./db');

const path = require('path');
const passport = require('passport');
const authRoutes = require('./routes/auth');
const cors = require('cors'); // Added cors import
require('./config/passport');
const cookieParser = require('cookie-parser');
const db = require('./db');

const tmdbRouter = require('./routes/tmdb');

const openaiRoutes = require('./routes/openai');

const adminRoutes = require('./routes/admin'); //admin

//allowing public viw of watchlists and rankings
const publicRoutes = require('./routes/public');

// writereviews route
//const writeReviewsRouter = require('./routes/writereviews');

//add movie route
const movieRoutes = require('./routes/movies');
const rankingsRoutes = require('./routes/rankings');
const reviewsRoutes = require('./routes/reviews');

//discussions routing and backend
const discussionsRoutes = require('./routes/discussions');

//watchlist route
const watchlistRoutes = require('./routes/watchlist');
const { ensureAuthenticated } = require('./config/passport');

const app = express();

// Middleware
app.use(express.json( {limit: '50mb'}));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session store
const sessionStore = new MySQLStore({}, db);

app.use(session({
  key: 'session_cookie_name',
  secret: process.env.SESSION_SECRET || 'cinehub_secret',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  store: sessionStore,
  cookie: {

    maxAge : 1000 * 60 * 60 * 24 //24 hrs
  }
}));

// CORS
const cors = require('cors');
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));

app.use(passport.initialize());
app.use(passport.session());

// Routes
app.use('/auth', authRoutes);
///app.use('/', indexRouter);

app.use('/api/admin', adminRoutes); //

//use tmdb router
app.use('/api/tmdb', tmdbRouter);

app.use('/api/openai', openaiRoutes);

//use writereviews route
/*app.use('/api/writereviews', writeReviewsRouter);*/

app.use('/api/movies', movieRoutes);
app.use('/api/rankings', rankingsRoutes);
app.use('/api/reviews', reviewsRoutes);

app.use('/api/discussions', discussionsRoutes);

app.use('/api/watchlist', watchlistRoutes);

app.use('/api/public', ensureAuthenticated, publicRoutes); //mounting public routes

//use xss-cleam
app.use(xss());

// Social login routes
app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
app.get('/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/' }),
  (req, res) => {
    console.log('--- Google Callback Success Route Initiated ---');
    console.log('req.user after Passport auth:', req.user);
    req.session.user = { id: req.user.id, username: req.user.username, role: req.user.role , address: req.user.address};
    console.log('Session user set:', req.session.user);
    res.redirect('/');
  }
);

app.get('/auth/facebook', passport.authenticate('facebook', { scope: ['email', 'public_profile'] }));
app.get('/auth/facebook/callback',
  passport.authenticate('facebook', { failureRedirect: '/' }),
  (req, res) => {
    console.log('--- Facebook Callback Success Route Initiated ---'); // Add this
    console.log('req.user after Passport auth:', req.user);
    req.session.user = { id: req.user.id, username: req.user.username, role: req.user.role, address: req.user.address };
    console.log('Session user set:', req.session.user);
    res.redirect('/');
  }
);

// Serve index.html for all valid view routes
const validViews = [
  '/', '/home', '/login', '/signup', '/profile-view', '/profile-update',
  '/info', '/library', '/admin-panel', '/reviews', '/rankings', '/ratings', '/discussions'
];
app.get(validViews, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Handle 404 for other routes
app.use((req, res) => {
  res.status(404).send('Page not found');
});

app.listen(3000, () => console.log('🎬 CineHub running at http://localhost:3000'));

module.exports = app;