/**
 * Creates and configures an IntersectionObserver for container elements
 *
 * @param {HTMLElement} observedContainer - Element to observe
 * @param {Function} callback - Function to execute when intersection occurs
 * @returns {IntersectionObserver|null} Configured observer or null if setup fails
 * @throws {Error} When invalid parameters are provided
 */
export function observeContainer( observedContainer, callback ) {
	if (
		! observedContainer ||
		! callback ||
		! ( 'IntersectionObserver' in window )
	) {
		console.error(
			'Invalid parameters or IntersectionObserver not supported'
		);
		return null;
	}

	const observer = new IntersectionObserver(
		( entries ) => {
			entries.forEach( ( entry ) => entry.isIntersecting && callback() );
		},
		{ threshold: 0.1 }
	);

	observer.observe( observedContainer );
	return observer;
}

/**
 * Observes menu wrapper height and adjusts based on viewport
 * Uses IntersectionObserver to dynamically adjust menu height
 *
 * @param {HTMLElement} observedWrapper - Menu wrapper element to observe
 * @returns {IntersectionObserver|undefined} Configured observer or undefined if setup fails
 */
export function observeMenuHeight( observedWrapper ) {
	if ( ! observedWrapper || ! ( 'IntersectionObserver' in window ) ) return;

	const MEDIA_QUERY = '(min-width: 783px)';
	const THRESHOLD_STEPS = Array.from( { length: 11 }, ( _, i ) => i / 10 );

	const mediaQuery = window.matchMedia( MEDIA_QUERY );

	const getParts = () => {
		const wrapper = document.querySelector(
			'#wp-admin-bar-my-sites>.ab-sub-wrapper'
		);
		const list = wrapper?.querySelector( 'ul#wp-admin-bar-my-sites-list' );
		return wrapper && list ? { wrapper, list } : null;
	};

	// Two states: fits (no inline styles) or overflowing (capped to viewport).
	const setOverflowing = ( overflowing ) => {
		const parts = getParts();
		if ( ! parts ) return;

		parts.wrapper.style.height = overflowing ? 'calc(100vh - 32px)' : '';
		parts.list.style.paddingBottom = overflowing ? '32px' : '0';
	};

	const reset = () => {
		const parts = getParts();
		if ( ! parts ) return;

		parts.wrapper.style.height = '';
		parts.list.style.paddingBottom = '';
	};

	const updateMenuHeight = ( entry ) => {
		// Below desktop width WP core styles the menu; drop our inline overrides.
		if ( ! mediaQuery.matches ) {
			reset();
			return;
		}

		setOverflowing( entry.boundingClientRect.bottom >= window.innerHeight );
	};

	mediaQuery.addEventListener?.( 'change', ( e ) => {
		if ( ! e.matches ) {
			reset();
		}
	} );

	const observer = new IntersectionObserver(
		( entries ) => entries.forEach( updateMenuHeight ),
		{ threshold: THRESHOLD_STEPS }
	);

	observer.observe( observedWrapper );
	return observer;
}
