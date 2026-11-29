/**
 * Debounce helper
 * @param {Function} fn Function to debounce
 * @param {number} delay Delay in milliseconds
 */
const debounce = ( fn, delay ) => {
	let timeoutId;
	return ( ...args ) => {
		clearTimeout( timeoutId );
		timeoutId = setTimeout( () => fn( ...args ), delay );
	};
};

/**
 * Add search functionality to the sites menu
 * @returns {void}
 */
export function addSearch() {
	// Use more specific selector and verify element exists
	const search = document.querySelector( '#all-sites-search-text' );
	if ( ! search ) {
		console.warn( 'Search input not found' );
		return;
	}

	// Get the sites list container
	const sitesContainer = document.querySelector(
		'#wp-admin-bar-my-sites-list'
	);
	if ( ! sitesContainer ) {
		console.warn( 'Sites container not found' );
		return;
	}

	// Create search index on first load
	const createSearchIndex = () => {
		const menuItems =
			sitesContainer.getElementsByClassName( 'menupop' ) || [];
		return Array.from( menuItems ).map( ( li ) => {
			const text =
				li
					.querySelector( '.ab-item' )
					?.textContent?.toLowerCase()
					.trim() || '';
			// Read URL from data-url attribute set by siteMenu()
			const url = ( li.dataset.url || '' )
				.replace( /^https?:\/\//, '' )
				.replace( /\/+$/, '' )
				.toLowerCase();
			return { element: li, text, url };
		} );
	};

	// Filter state: an empty term means every item is visible.
	let term = '';
	let searchIndex = createSearchIndex();

	const applyFilter = () => {
		searchIndex.forEach( ( { element, text, url } ) => {
			const match =
				! term || text.includes( term ) || url.includes( term );
			element.style.display = match ? '' : 'none';
		} );
	};

	const performSearch = debounce( ( searchTerm ) => {
		term = searchTerm.toLowerCase().trim();
		applyFilter();
	}, 150 );

	// Add input event listener (catches all input changes)
	search.addEventListener( 'input', ( e ) => {
		e.preventDefault();
		performSearch( e.target.value );
	} );

	// Re-index when new sites are loaded, keeping the active filter applied.
	const observer = new MutationObserver( () => {
		searchIndex = createSearchIndex();
		if ( term ) {
			applyFilter();
		}
	} );

	observer.observe( sitesContainer, {
		childList: true,
		subtree: true,
	} );
}
