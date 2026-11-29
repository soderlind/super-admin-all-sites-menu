import apiFetch from '@wordpress/api-fetch';
import { RevisionExpiredError } from './catalog.js';

const REVISION_EXPIRED = 'all_sites_menu_revision_expired';

/** Track whether the nonce middleware has already been registered. */
let nonceMiddlewareSet = false;

/**
 * Register the REST nonce middleware once.
 */
function ensureNonceMiddleware() {
	if ( ! nonceMiddlewareSet ) {
		apiFetch.use(
			apiFetch.createNonceMiddleware( pluginAllSitesMenu.nonce )
		);
		nonceMiddlewareSet = true;
	}
}

/**
 * Fetch a single page of sites from the REST endpoint.
 *
 * The server answers `success` (a page of items) or `done` (no more items);
 * `unobserve` is the pre-1.12.6 spelling of `done`. A missing server revision
 * is a 409 WP_Error, rethrown as RevisionExpiredError.
 *
 * Revision mismatches are reported, not thrown, so the catalog can retry
 * against the newer revision.
 *
 * @param {Object} options Request options
 * @param {number} options.offset Starting offset for the page
 * @param {string} [options.expectedRevision] Revision to assume if the server omits one
 * @returns {Promise<{revision: string, items: Array, done: boolean}>}
 */
export async function fetchSitesPage( { offset = 0, expectedRevision } = {} ) {
	ensureNonceMiddleware();

	let res;
	try {
		res = await apiFetch( {
			url: pluginAllSitesMenu.restURL,
			method: 'POST',
			data: { offset },
		} );
	} catch ( err ) {
		if ( err?.code === REVISION_EXPIRED ) {
			throw new RevisionExpiredError( err.message );
		}
		console.error( 'Error in fetchSitesPage:', err.message );
		throw err;
	}

	if ( ! res || typeof res.response !== 'string' ) {
		throw new Error( 'Invalid response format' );
	}

	const revision =
		typeof res.revision === 'string'
			? res.revision
			: String( expectedRevision || pluginAllSitesMenu.revision || '' );

	switch ( res.response ) {
		case 'success':
			if ( ! Array.isArray( res.data ) ) {
				throw new Error( 'Invalid response format' );
			}
			return { revision, items: res.data, done: res.data.length === 0 };
		case 'done':
		case 'unobserve':
			return { revision, items: [], done: true };
		default:
			throw new Error( 'Invalid response format' );
	}
}

/**
 * Create the production remote catalog adapter.
 *
 * @returns {{fetchPage: ({offset: number, expectedRevision?: string}) => Promise<{revision: string, items: Array, done: boolean}>}}
 */
export function createRemoteCatalogPort() {
	return {
		fetchPage( { offset = 0, expectedRevision } = {} ) {
			return fetchSitesPage( { offset, expectedRevision } );
		},
	};
}
