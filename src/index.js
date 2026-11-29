/**
 * All Sites Menu.
 *
 * @author Per Søderlind
 * @date  10.06.2021
 * @class AllSitesMenu
 */

import { addSearch } from './modules/search.js';
import {
	createAllSitesCatalog,
	createDexieSnapshotStore,
} from './modules/catalog.js';
import { createRemoteCatalogPort } from './modules/rest.js';
import { observeMenuHeight } from './modules/observe.js';
import { createLoadMore } from './modules/load-more.js';
import { refreshAdminbar } from './modules/refresh.js';
import { siteMenu } from './modules/menu.js';

/**
 * Configuration settings for the database
 * @constant {Object}
 */
const SETTINGS = {
	DB_NAME: 'allsites',
	TABLE_NAME: 'sites',
};

/**
 * Initializes the all sites menu functionality
 * Handles setup of search, database, and observers
 */
function init() {
	const $wpadminbar = document.getElementById( 'wpadminbar' );
	if ( ! $wpadminbar ) return;

	const elements = {
		load: document.querySelector( '#wp-admin-bar-load-more' ),
		menu: document.querySelector( '#wp-admin-bar-my-sites-list' ),
	};

	if ( ! elements.load || ! elements.menu ) return;

	let catalog;
	try {
		catalog = createAllSitesCatalog( {
			remote: createRemoteCatalogPort(),
			store: createDexieSnapshotStore( {
				dbName: SETTINGS.DB_NAME,
				sitesTable: SETTINGS.TABLE_NAME,
			} ),
		} );
	} catch ( error ) {
		console.error( 'Initialization failed:', error );
		return;
	}

	if ( pluginAllSitesMenu.displaySearch ) {
		addSearch();
	}

	observeMenuHeight( elements.menu );

	const manifest = {
		revision: pluginAllSitesMenu.revision,
		pageSize: pluginAllSitesMenu.loadincrements,
	};
	const orderBy =
		pluginAllSitesMenu.orderBy === 'id'
			? 'blog_id'
			: pluginAllSitesMenu.orderBy;

	// Warm the cache before the menu is opened; load-more awaits the same boot.
	catalog.boot( manifest ).catch( () => {} );

	createLoadMore( {
		element: elements.load,
		load: async () => {
			await catalog.boot( manifest );
			return catalog.list( orderBy );
		},
		render: ( sites ) => {
			const html = sites.map( siteMenu ).join( '' );
			elements.load.insertAdjacentHTML( 'beforebegin', html );
			refreshAdminbar();
		},
		// The server never mints a revision over REST; only a page reload fixes this.
		isFatal: ( error ) => error?.code === 'all_sites_menu_revision_expired',
		onFatal: ( error ) => {
			const label =
				elements.load.querySelector( '.ab-item' ) ?? elements.load;
			label.textContent = error.message;
		},
	} );
}

document.addEventListener( 'DOMContentLoaded', init );
