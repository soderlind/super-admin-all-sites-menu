import { observeContainer } from './observe.js';

/**
 * Lazily load and render the site list when the trigger element becomes visible.
 *
 * States: waiting → loading → rendered; loading → waiting on a transient
 * failure, loading → failed (terminal) when `isFatal(error)` is true.
 * Transient failures retry silently with capped exponential backoff by
 * re-observing the trigger, so a retry only fires while the menu is open.
 *
 * @param {Object}   options
 * @param {HTMLElement} options.element Trigger element ("Loading..")
 * @param {() => Promise<Array>} options.load Resolve the items to render
 * @param {(items: Array) => void} options.render Render the items
 * @param {(error: unknown) => boolean} [options.isFatal] Errors that must not be retried
 * @param {(error: unknown) => void} [options.onFatal] Called once on a fatal error
 * @param {Function} [options.observe] Observer factory, defaults to observeContainer
 * @param {Function} [options.schedule] Timer, defaults to setTimeout
 * @param {number}   [options.baseDelayMs] First retry delay
 * @param {number}   [options.maxDelayMs] Retry delay cap
 * @returns {{getState: () => 'waiting'|'loading'|'rendered'|'failed'}}
 */
export function createLoadMore( {
	element,
	load,
	render,
	isFatal = () => false,
	onFatal = () => {},
	observe = observeContainer,
	schedule = ( fn, ms ) => setTimeout( fn, ms ),
	baseDelayMs = 1000,
	maxDelayMs = 30000,
} ) {
	let state = 'waiting';
	let failures = 0;

	const trigger = async () => {
		if ( state !== 'waiting' ) {
			return;
		}
		state = 'loading';

		try {
			const items = await load();
			render( items );
			state = 'rendered';
			element.style.display = 'none';
			observer?.disconnect();
		} catch ( error ) {
			if ( isFatal( error ) ) {
				state = 'failed';
				observer?.disconnect();
				console.warn( 'All Sites menu: load failed', error );
				onFatal( error );
				return;
			}
			state = 'waiting';
			const delay = Math.min( baseDelayMs * 2 ** failures, maxDelayMs );
			failures++;
			console.warn( 'All Sites menu: load failed, retrying', error );
			schedule( retry, delay );
		}
	};

	const observer = observe( element, trigger );

	function retry() {
		if ( ! observer ) {
			trigger();
			return;
		}
		// Re-observing makes IntersectionObserver report the current state again.
		observer.unobserve( element );
		observer.observe( element );
	}

	if ( ! observer ) {
		trigger();
	}

	return {
		getState: () => state,
	};
}
