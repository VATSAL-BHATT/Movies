// Constants for the TMDB API
const TMDB_API_KEY = '52f6182037b25994d1c59e6780764026';
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/';
const POSTER_SIZE = 'w500';
const BACKDROP_SIZE = 'w1280';
const PROFILE_SIZE = 'w185';

// Function to fetch popular movies
async function fetchPopularMovies() {
    try {
        const response = await fetch(`${BASE_URL}/movie/popular?api_key=${TMDB_API_KEY}&language=en-US&page=1`);
        const data = await response.json();
        return data.results;
    } catch (error) {
        console.error('Error fetching popular movies:', error);
        return [];
    }
}

// Function to fetch movie details by ID (using your existing function)
async function fetchMovieDetails(movieId) {
    try {
        // Fetch basic movie data
        const movieResponse = await fetch(`${BASE_URL}/movie/${movieId}?api_key=${TMDB_API_KEY}&append_to_response=videos,credits,similar,reviews`);
        const movieData = await movieResponse.json();
        
        // Create a well-structured movie object
        const trailer = movieData.videos.results.find(video => video.type === 'Trailer' && video.site === 'YouTube');
        
        return {
            id: movieData.id,
            title: movieData.title,
            releaseDate: new Date(movieData.release_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
            runtime: `${movieData.runtime} min`,
            genres: movieData.genres.map(genre => genre.name).join(', '),
            rating: movieData.vote_average.toFixed(1),
            description: movieData.overview,
            trailerUrl: trailer ? `https://www.youtube.com/embed/${trailer.key}` : null,
            posterUrl: movieData.poster_path ? `${IMAGE_BASE_URL}${POSTER_SIZE}${movieData.poster_path}` : '/api/placeholder/400/600',
            cast: movieData.credits.cast.slice(0, 5).map(person => ({
                name: person.name,
                character: person.character,
                image: person.profile_path ? `${IMAGE_BASE_URL}${PROFILE_SIZE}${person.profile_path}` : '/api/placeholder/200/300'
            })),
            otherPosters: movieData.images?.backdrops?.slice(0, 4).map(image => 
                `${IMAGE_BASE_URL}${BACKDROP_SIZE}${image.file_path}`
            ) || ['/api/placeholder/800/450', '/api/placeholder/800/450', '/api/placeholder/800/450', '/api/placeholder/800/450'],
            similarMovies: movieData.similar.results.slice(0, 5).map(movie => ({
                id: movie.id,
                title: movie.title,
                poster: movie.poster_path ? `${IMAGE_BASE_URL}${POSTER_SIZE}${movie.poster_path}` : '/api/placeholder/300/450',
                rating: movie.vote_average.toFixed(1)
            })),
            reviews: movieData.reviews.results.slice(0, 2).map(review => ({
                user: review.author,
                date: new Date(review.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
                rating: Math.round(review.author_details.rating / 2) || 4, // TMDB uses 10-point scale, we convert to 5
                comment: review.content.length > 300 ? review.content.substring(0, 297) + '...' : review.content
            }))
        };
    } catch (error) {
        console.error('Error fetching movie data:', error);
        return fallbackMovieData;
    }
}

// Function to create movie cards
function createMovieCards(movies) {
    const cardsContainer = document.getElementById('movieCards');
    cardsContainer.innerHTML = ''; // Clear existing content
    
    movies.forEach(movie => {
        const card = document.createElement('div');
        card.className = 'col-md-3 col-sm-6 mb-4';
        card.innerHTML = `
            <div class="card movie-card h-100 border-0">
                <img src="${movie.poster_path ? `${IMAGE_BASE_URL}${POSTER_SIZE}${movie.poster_path}` : '/api/placeholder/300/450'}" 
                     class="card-img-top" alt="${movie.title}">
                <div class="card-body">
                    <h5 class="card-title">${movie.title}</h5>
                    <p class="card-text">
                        <i class="fas fa-star text-warning"></i> ${movie.vote_average.toFixed(1)}
                    </p>
                </div>
            </div>
        `;
        
        // Add click event to the card
        card.addEventListener('click', () => {
            fetchAndDisplayMovieDetails(movie.id);
        });
        
        cardsContainer.appendChild(card);
    });
}

// Function to fetch and display movie details
async function fetchAndDisplayMovieDetails(movieId) {
    // Show loading state
    document.getElementById('movieDetails').style.display = 'none';
    document.getElementById('loadingSpinner').style.display = 'block';
    
    // Fetch movie details
    const movieData = await fetchMovieDetails(movieId);
    
    // Add images if not included
    if (!movieData.otherPosters || movieData.otherPosters.length === 0) {
        const images = await fetchMovieImages(movieId);
        movieData.otherPosters = images;
    }
    
    // Update UI with movie data
    updateMovieUI(movieData);
    
    // Setup event listeners for purchase, etc.
    setupEventListeners(movieData);
    
    // Hide movie cards, show details
    document.getElementById('movieCardSection').style.display = 'none';
    document.getElementById('loadingSpinner').style.display = 'none';
    document.getElementById('movieDetails').style.display = 'block';
    
    // Scroll to top
    window.scrollTo(0, 0);
}

// Function to go back to movie cards
function backToMovies() {
    document.getElementById('movieDetails').style.display = 'none';
    document.getElementById('purchaseSuccess').style.display = 'none';
    document.getElementById('movieCardSection').style.display = 'block';
}

// Initialize the app
document.addEventListener('DOMContentLoaded', async function() {
    // Add back button to the existing HTML
    const backButtonContainer = document.createElement('div');
    backButtonContainer.className = 'mb-4';
    backButtonContainer.innerHTML = `
        <button id="backButton" class="btn btn-outline-primary">
            <i class="fas fa-arrow-left"></i> Back to Movies
        </button>
    `;
    
    // Add movie cards section
    const movieCardsSection = document.createElement('section');
    movieCardsSection.id = 'movieCardSection';
    movieCardsSection.innerHTML = `
        <div class="container">
            <h2 class="mb-4">Popular Movies</h2>
            <div id="movieCards" class="row"></div>
        </div>
    `;
    
    // Add loading spinner
    const loadingSpinner = document.createElement('div');
    loadingSpinner.id = 'loadingSpinner';
    loadingSpinner.className = 'text-center my-5';
    loadingSpinner.style.display = 'none';
    loadingSpinner.innerHTML = `
        <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
        </div>
        <p class="mt-2">Loading movie details...</p>
    `;
    
    // Insert elements into the DOM
    const mainElement = document.querySelector('main') || document.body;
    mainElement.insertBefore(movieCardsSection, document.getElementById('movieDetails'));
    mainElement.insertBefore(loadingSpinner, document.getElementById('movieDetails'));
    
    // Insert back button at the top of movie details
    const movieDetailsElement = document.getElementById('movieDetails');
    if (movieDetailsElement) {
        movieDetailsElement.insertBefore(backButtonContainer, movieDetailsElement.firstChild);
        
        // Hide movie details initially
        movieDetailsElement.style.display = 'none';
    }
    
    // Add event listener to back button
    document.getElementById('backButton').addEventListener('click', backToMovies);
    
    // Also add back button to success page
    const successPage = document.getElementById('purchaseSuccess');
    if (successPage) {
        const successBackButton = document.createElement('button');
        successBackButton.id = 'successBackButton';
        successBackButton.className = 'btn btn-primary mt-4';
        successBackButton.textContent = 'Browse More Movies';
        successBackButton.addEventListener('click', backToMovies);
        
        const successContent = successPage.querySelector('.container') || successPage;
        successContent.appendChild(successBackButton);
        
        // Hide success page initially
        successPage.style.display = 'none';
    }
    
    // Fetch and display popular movies
    const popularMovies = await fetchPopularMovies();
    if (popularMovies.length > 0) {
        createMovieCards(popularMovies);
    } else {
        document.getElementById('movieCards').innerHTML = `
            <div class="col-12 text-center">
                <p class="text-muted">Unable to load movies. Please try again later.</p>
            </div>
        `;
    }
});

// Using your existing functions
function updateMovieUI(movieData) {
    // Set basic movie info
    document.getElementById('poster').src = movieData.posterUrl;
    document.getElementById('title').textContent = movieData.title;
    document.getElementById('rating').textContent = movieData.rating;
    document.getElementById('releaseDate').textContent = movieData.releaseDate;
    document.getElementById('runtime').textContent = movieData.runtime;
    document.getElementById('genres').textContent = movieData.genres;
    document.getElementById('description').textContent = movieData.description;
    
    // Set trailer
    const trailerElement = document.getElementById('trailer');
    if (movieData.trailerUrl) {
        trailerElement.innerHTML = `<iframe width="100%" height="100%" src="${movieData.trailerUrl}" 
            frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; 
            gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    } else {
        trailerElement.innerHTML = `<div class="d-flex justify-content-center align-items-center h-100 bg-light">
            <p class="text-muted">No trailer available</p>
        </div>`;
    }
    
    // Set cast
    const castContainer = document.getElementById('cast');
    castContainer.innerHTML = ''; // Clear existing content
    movieData.cast.forEach(actor => {
        castContainer.innerHTML += `
            <div class="col">
                <div class="card cast-card h-100 border-0">
                    <img src="${actor.image}" class="card-img-top" alt="${actor.name}">
                    <div class="card-body">
                        <h5 class="card-title">${actor.name}</h5>
                        <p class="card-text text-secondary">${actor.character}</p>
                    </div>
                </div>
            </div>
        `;
    });
    
    // Update other posters
    updateOtherPosters(movieData.otherPosters);
    
    // Set similar movies
    const similarMoviesContainer = document.getElementById('similarMovies');
    similarMoviesContainer.innerHTML = ''; // Clear existing content
    movieData.similarMovies.forEach(movie => {
        const similarMovieCard = document.createElement('div');
        similarMovieCard.className = 'col';
        similarMovieCard.innerHTML = `
            <div class="card similar-movie-card border-0">
                <img src="${movie.poster}" class="card-img-top" alt="${movie.title}">
                <div class="card-body">
                    <h5 class="card-title">${movie.title}</h5>
                    <p class="card-text">
                        <i class="fas fa-star text-warning"></i> ${movie.rating}
                    </p>
                </div>
            </div>
        `;
        
        // Add click event to similar movie cards
        similarMovieCard.addEventListener('click', () => {
            fetchAndDisplayMovieDetails(movie.id);
        });
        
        similarMoviesContainer.appendChild(similarMovieCard);
    });
    
    // Set reviews
    const reviewsContainer = document.getElementById('reviews');
    reviewsContainer.innerHTML = ''; // Clear existing content
    if (movieData.reviews && movieData.reviews.length > 0) {
        movieData.reviews.forEach(review => {
            const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
            reviewsContainer.innerHTML += `
                <div class="col">
                    <div class="review-card">
                        <div class="d-flex justify-content-between mb-2">
                            <h5>${review.user}</h5>
                            <span class="text-warning">${stars}</span>
                        </div>
                        <p class="text-secondary mb-2">${review.date}</p>
                        <p>${review.comment}</p>
                    </div>
                </div>
            `;
        });
    } else {
        reviewsContainer.innerHTML = `
            <div class="col-12">
                <div class="review-card">
                    <p class="text-center text-muted">No reviews available yet.</p>
                </div>
            </div>
        `;
    }

    // Set modal data
    document.getElementById('modalPoster').src = movieData.posterUrl;
    document.getElementById('modalTitle').textContent = movieData.title;
    document.getElementById('modalReleaseDate').textContent = movieData.releaseDate;
    
    // Set success page data
    document.getElementById('successPoster').src = movieData.posterUrl;
    document.getElementById('successTitle').textContent = movieData.title;
    document.getElementById('successReleaseDate').textContent = movieData.releaseDate;
    document.getElementById('successRating').textContent = movieData.rating;
    document.getElementById('successDescription').textContent = movieData.description;
}

// Reusing your functions
function updateOtherPosters(posters) {
    const otherPostersContainer = document.getElementById('otherPosters');
    otherPostersContainer.innerHTML = ''; // Clear existing content
    posters.forEach(poster => {
        otherPostersContainer.innerHTML += `
            <div class="col">
                <img src="${poster}" class="img-fluid rounded" alt="Movie Screenshot">
            </div>
        `;
    });
}

// Fetch movie images function (reused from your code)
async function fetchMovieImages(movieId) {
    try {
        const response = await fetch(`${BASE_URL}/movie/${movieId}/images?api_key=${TMDB_API_KEY}`);
        const data = await response.json();
        return data.backdrops.slice(0, 4).map(image => `${IMAGE_BASE_URL}${BACKDROP_SIZE}${image.file_path}`);
    } catch (error) {
        console.error('Error fetching movie images:', error);
        return ['/api/placeholder/800/450', '/api/placeholder/800/450', '/api/placeholder/800/450', '/api/placeholder/800/450'];
    }
}

// Setup event listeners (reused from your code)
function setupEventListeners(movieData) {
    // Purchase button action
    document.getElementById('purchaseBtn').addEventListener('click', function() {
        const paymentModal = new bootstrap.Modal(document.getElementById('paymentModal'));
        paymentModal.show();
    });
    
    // Confirm purchase action
    document.getElementById('confirmPurchase').addEventListener('click', function() {
        const form = document.getElementById('paymentForm');
        
        // Basic form validation
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }
        
        // Hide payment modal
        const paymentModal = bootstrap.Modal.getInstance(document.getElementById('paymentModal'));
        paymentModal.hide();
        
        // Show success page, hide movie details
        document.getElementById('movieDetails').style.display = 'none';
        document.getElementById('purchaseSuccess').style.display = 'block';
        
        // Scroll to top
        window.scrollTo(0, 0);
    });
    
    // Format card number with spaces
    document.getElementById('cardNumber').addEventListener('input', function(e) {
        let value = e.target.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
        let formattedValue = '';
        
        for (let i = 0; i < value.length; i++) {
            if (i > 0 && i % 4 === 0) {
                formattedValue += ' ';
            }
            formattedValue += value[i];
        }
        
        e.target.value = formattedValue;
    });
    
    // Format expiry date
    document.getElementById('expiryDate').addEventListener('input', function(e) {
        let value = e.target.value.replace(/\D/g, '');
        
        if (value.length > 2) {
            value = value.substring(0, 2) + '/' + value.substring(2);
        }
        
        e.target.value = value;
    });
    
    // Only allow numbers for CVV
    document.getElementById('cvv').addEventListener('input', function(e) {
        e.target.value = e.target.value.replace(/\D/g, '');
    });
}

async function fetchGenres() {
    try {
        const response = await fetch(`${TMDB_BASE_URL}/genre/movie/list?api_key=${TMDB_API_KEY}`);
        const data = await response.json();

        // Store genres in a map for easy lookup
        window.genreMap = new Map(data.genres.map(genre => [genre.id, genre.name]));

        // Populate genre dropdown
        const genreSelect = document.getElementById('genreSelect');
        if (genreSelect) {
            data.genres.forEach(genre => {
                const option = document.createElement('option');
                option.value = genre.id;
                option.textContent = genre.name;
                genreSelect.appendChild(option);
            });

            // Add event listener to fetch movies when genre is selected
            genreSelect.addEventListener('change', fetchMoviesByGenre);
        }
    } catch (error) {
        console.error('Error fetching genres:', error);
    }
}

async function fetchMoviesByGenre() {
    const genreSelect = document.getElementById('genreSelect');
    const selectedGenreId = genreSelect.value;
    const moviesContainer = document.getElementById('moviesContainer');

    // Clear previous movies
    moviesContainer.innerHTML = '';

    try {
        // Fetch movies for the selected genre
        const response = await fetch(`${TMDB_BASE_URL}/discover/movie?api_key=${TMDB_API_KEY}&with_genres=${selectedGenreId}`);
        const data = await response.json();

        // Display movies
        data.results.forEach(movie => {
            const movieCard = document.createElement('div');
            movieCard.classList.add('movie-card');

            const moviePoster = document.createElement('img');
            moviePoster.src = movie.poster_path 
                ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                : 'placeholder-image.jpg'; // Fallback image if no poster
            moviePoster.alt = movie.title;

            const movieTitle = document.createElement('h3');
            movieTitle.textContent = movie.title;

            const movieRating = document.createElement('p');
            movieRating.textContent = `Rating: ${movie.vote_average.toFixed(1)}/10`;

            movieCard.appendChild(moviePoster);
            movieCard.appendChild(movieTitle);
            movieCard.appendChild(movieRating);

            moviesContainer.appendChild(movieCard);
        });
    } catch (error) {
        console.error('Error fetching movies by genre:', error);
        moviesContainer.innerHTML = '<p>Error loading movies. Please try again.</p>';
    }
}

// Call fetchGenres when the page loads
document.addEventListener('DOMContentLoaded', fetchGenres);

// Fetch and populate languages
async function fetchLanguages() {
    try {
        const response = await fetch(`${TMDB_BASE_URL}/configuration/languages?api_key=${TMDB_API_KEY}`);
        const data = await response.json();
        
        // Store languages in a map for easy lookup
        window.languageMap = new Map(data.map(lang => [lang.iso_639_1, lang.english_name]));
        
        // Populate language dropdown
        const languageSelect = document.getElementById('languageSelect');
        if (languageSelect) {
            data.forEach(lang => {
                const option = document.createElement('option');
                option.value = lang.iso_639_1;
                option.textContent = lang.english_name;
                languageSelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error fetching languages:', error);
    }
}

// Search movies function
async function searchMovies(query, genre = '', language = '') {
    try {
        // Construct query parameters
        const params = new URLSearchParams({
            api_key: TMDB_API_KEY,
            query: query,
            include_adult: 'false',
            language: 'en-US',
            page: '1'
        });

        // Add optional genre and language filters
        if (genre) params.append('with_genres', genre);
        if (language) params.append('with_original_language', language);

        const response = await fetch(`${TMDB_BASE_URL}/search/movie?${params}`);
        const data = await response.json();

        // Display search results
        displaySearchResults(data.results);
    } catch (error) {
        console.error('Error searching movies:', error);
    }
}

// Display search results
function displaySearchResults(movies) {
    const resultsContainer = document.getElementById('searchResults');
    resultsContainer.innerHTML = ''; // Clear previous results

    if (movies.length === 0) {
        resultsContainer.innerHTML = '<p>No movies found.</p>';
        return;
    }

    movies.forEach(movie => {
        const movieCard = document.createElement('div');
        movieCard.classList.add('col', 'mb-4');
        
        // Convert genre IDs to names
        const genres = movie.genre_ids
            .map(genreId => window.genreMap.get(genreId) || 'Unknown')
            .join(', ');

        movieCard.innerHTML = `
            <div class="card h-100">
                <img src="${TMDB_IMAGE_BASE_URL}${movie.poster_path}" 
                     class="card-img-top" 
                     alt="${movie.title}" 
                     onerror="this.src='/api/placeholder/300/450'">
                <div class="card-body">
                    <h5 class="card-title">${movie.title}</h5>
                    <p class="card-text">
                        <strong>Release Date:</strong> ${movie.release_date}<br>
                        <strong>Genres:</strong> ${genres}<br>
                        <strong>Rating:</strong> ${movie.vote_average.toFixed(1)}
                    </p>
                    <a href="#" class="btn btn-primary" onclick="loadMovieDetails(${movie.id})">View Details</a>
                </div>
            </div>
        `;

        resultsContainer.appendChild(movieCard);
    });
}

// Event listener for search form
document.addEventListener('DOMContentLoaded', () => {
    // Fetch genres and languages on page load
    fetchGenres();
    fetchLanguages();

    const searchForm = document.getElementById('searchForm');
    const searchInput = document.getElementById('searchInput');
    const genreSelect = document.getElementById('genreSelect');
    const languageSelect = document.getElementById('languageSelect');

    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const query = searchInput.value.trim();
        const genre = genreSelect.value;
        const language = languageSelect.value;

        if (query) {
            searchMovies(query, genre, language);
        }
    });
});

// Function to load movie details (to be implemented)
async function loadMovieDetails(movieId) {
    try {
        const movieResponse = await fetch(`${TMDB_BASE_URL}/movie/${movieId}?api_key=${TMDB_API_KEY}&append_to_response=credits,videos,images,recommendations`);
        const movieData = await movieResponse.json();
        
        // Update movie details on the page
        document.getElementById('poster').src = `${TMDB_IMAGE_BASE_URL}${movieData.poster_path}`;
        document.getElementById('title').textContent = movieData.title;
        document.getElementById('rating').textContent = movieData.vote_average.toFixed(1);
        document.getElementById('releaseDate').textContent = movieData.release_date;
        document.getElementById('runtime').textContent = `${movieData.runtime} mins`;
        
        // Format genres
        const genres = movieData.genres.map(genre => genre.name).join(', ');
        document.getElementById('genres').textContent = genres;
        
        document.getElementById('description').textContent = movieData.overview;

        // You can add more details population here for cast, trailer, etc.
    } catch (error) {
        console.error('Error loading movie details:', error);
    }
}

async function fetchPopularMovies() {
    try {
        const response = await fetch(`${BASE_URL}/movie/popular?api_key=${TMDB_API_KEY}&language=en-US&page=1`);
        const data = await response.json();
        return data.results;
    } catch (error) {
        console.error('Error fetching popular movies:', error);
        return [];
    }
}

// Fetch and populate genres
async function fetchGenres() {
    try {
        const response = await fetch(`${BASE_URL}/genre/movie/list?api_key=${TMDB_API_KEY}`);
        const data = await response.json();
        
        // Store genres in a map for easy lookup
        window.genreMap = new Map(data.genres.map(genre => [genre.id, genre.name]));
        
        // Populate genre dropdown
        const genreSelect = document.getElementById('genreSelect');
        if (genreSelect) {
            genreSelect.innerHTML = '<option value="">All Genres</option>'; // Reset first
            data.genres.forEach(genre => {
                const option = document.createElement('option');
                option.value = genre.id;
                option.textContent = genre.name;
                genreSelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error fetching genres:', error);
    }
}

// Fetch and populate languages
async function fetchLanguages() {
    try {
        const response = await fetch(`${BASE_URL}/configuration/languages?api_key=${TMDB_API_KEY}`);
        const data = await response.json();
        
        // Store languages in a map for easy lookup
        window.languageMap = new Map(data.map(lang => [lang.iso_639_1, lang.english_name]));
        
        // Populate language dropdown
        const languageSelect = document.getElementById('languageSelect');
        if (languageSelect) {
            languageSelect.innerHTML = '<option value="">All Languages</option>'; // Reset first
            data.forEach(lang => {
                const option = document.createElement('option');
                option.value = lang.iso_639_1;
                option.textContent = lang.english_name;
                languageSelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error fetching languages:', error);
    }
}

// Search movies function
async function searchMovies(query, genre = '', language = '') {
    try {
        // Construct query parameters
        const params = new URLSearchParams({
            api_key: TMDB_API_KEY,
            query: query,
            include_adult: 'false',
            language: 'en-US',
            page: '1'
        });

        // Add optional genre and language filters
        if (genre) params.append('with_genres', genre);
        if (language) params.append('with_original_language', language);

        const response = await fetch(`${BASE_URL}/search/movie?${params}`);
        const data = await response.json();

        // Hide other sections and show search results
        document.getElementById('movieCardSection').style.display = 'none';
        document.getElementById('movieDetails').style.display = 'none';
        document.getElementById('searchResultsSection').style.display = 'block';

        // Display search results
        displaySearchResults(data.results);
    } catch (error) {
        console.error('Error searching movies:', error);
    }
}

// Display search results
function displaySearchResults(movies) {
    const resultsContainer = document.getElementById('searchResults');
    resultsContainer.innerHTML = ''; // Clear previous results

    if (movies.length === 0) {
        resultsContainer.innerHTML = '<p class="text-center text-muted">No movies found.</p>';
        return;
    }

    movies.forEach(movie => {
        const movieCard = document.createElement('div');
        movieCard.classList.add('col', 'mb-4');
        
        // Convert genre IDs to names
        const genres = movie.genre_ids
            .map(genreId => window.genreMap?.get(genreId) || 'Unknown')
            .join(', ');

        movieCard.innerHTML = `
            <div class="card h-100">
                <img src="${IMAGE_BASE_URL}${POSTER_SIZE}${movie.poster_path}" 
                     class="card-img-top" 
                     alt="${movie.title}" 
                     onerror="this.src='/api/placeholder/300/450'">
                <div class="card-body">
                    <h5 class="card-title">${movie.title}</h5>
                    <p class="card-text">
                        <strong>Release Date:</strong> ${movie.release_date}<br>
                        <strong>Genres:</strong> ${genres}<br>
                        <strong>Rating:</strong> ${movie.vote_average.toFixed(1)}
                    </p>
                    <button onclick="fetchAndDisplayMovieDetails(${movie.id})" class="btn btn-primary">View Details</button>
                </div>
            </div>
        `;

        resultsContainer.appendChild(movieCard);
    });
}