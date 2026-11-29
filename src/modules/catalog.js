import { Dexie } from 'dexie';

/**
 * Raised when the server reports a newer revision mid-hydration.
 */
export class RevisionChangedError extends Error {
	/**
	 * @param {string} revision Revision reported by the server
	 */
	constructor( revision ) {
		super( 'Catalog revision changed during hydration' );
		this.name = 'RevisionChangedError';
		this.revision = revision;
	}
}

/**
 * Raised when the server no longer has a catalog revision. Only a page reload
 * mints a new one, so this is terminal: no retry and no stale fallback.
 */
export class RevisionExpiredError extends Error {
	constructor( message = 'Catalog revision expired' ) {
		super( message );
		this.name = 'RevisionExpiredError';
	}
}

/**
 * Create the runtime catalog boundary for site cache freshness and reads.
 *
 * Boot lifecycle: idle → booting → ready | failed; failed → booting on the next boot().
 * Once ready, boot() resolves with the same result for the rest of the page.
 *
 * @param {Object} deps Catalog dependencies
 * @param {Object} deps.remote Remote adapter
 * @param {Object} deps.store Snapshot store adapter
 * @returns {{boot: (manifest: {revision: string, pageSize?: number}) => Promise<{revision: string, source: 'cache'|'network'|'stale', count: number}>, list: (orderBy?: string) => Promise<Array>, getState: () => {status: string}}}
 */
export function createAllSitesCatalog( { remote, store } ) {
	let state = { status: 'idle' };

	return {
		getState() {
			return state;
		},

		boot( manifest ) {
			if ( ! manifest?.revision ) {
				return Promise.reject(
					new Error( 'Catalog boot requires a revision' )
				);
			}

			if ( state.status === 'ready' ) {
				return Promise.resolve( state.result );
			}
			if ( state.status === 'booting' ) {
				return state.promise;
			}

			const promise = hydrate( manifest, remote, store ).then(
				( result ) => {
					state = { status: 'ready', result };
					return result;
				},
				( error ) => {
					state = { status: 'failed', error };
					throw error;
				}
			);
			state = { status: 'booting', promise };
			return promise;
		},

		list( orderBy = 'name' ) {
			return store.readAll( orderBy );
		},
	};
}

/**
 * Hydrate the snapshot, retrying once on a revision change and falling back
 * to whatever snapshot is already stored when the network fails. An expired
 * revision is never masked by the stale fallback.
 */
async function hydrate( manifest, remote, store ) {
	let failure;
	try {
		return await ensureFreshSnapshot( manifest, remote, store );
	} catch ( error ) {
		failure = error;
	}

	if ( failure instanceof RevisionChangedError ) {
		try {
			return await ensureFreshSnapshot(
				{ ...manifest, revision: failure.revision },
				remote,
				store
			);
		} catch ( error ) {
			failure = error;
		}
	}

	if ( failure instanceof RevisionExpiredError ) {
		throw failure;
	}

	const snapshot = await store.getSnapshotMeta();
	if ( snapshot ) {
		return {
			revision: snapshot.revision,
			source: 'stale',
			count: snapshot.count,
		};
	}

	throw failure;
}

async function ensureFreshSnapshot( manifest, remote, store ) {
	const snapshot = await store.getSnapshotMeta();
	if ( snapshot?.revision === manifest.revision ) {
		return {
			revision: snapshot.revision,
			source: 'cache',
			count: snapshot.count,
		};
	}

	// The old snapshot stays readable until replaceSnapshot() swaps it atomically.
	const items = await fetchSnapshot( manifest, remote );
	await store.replaceSnapshot( {
		revision: manifest.revision,
		items,
	} );

	return {
		revision: manifest.revision,
		source: 'network',
		count: items.length,
	};
}

async function fetchSnapshot( manifest, remote ) {
	const items = [];
	let offset = 0;
	const pageSize = Number( manifest.pageSize ) || 100;

	while ( true ) {
		const page = await remote.fetchPage( {
			offset,
			limit: pageSize,
			expectedRevision: manifest.revision,
		} );

		if ( page.revision !== manifest.revision ) {
			throw new RevisionChangedError( page.revision );
		}

		items.push( ...page.items );

		if ( page.done || page.items.length < pageSize ) {
			return items;
		}

		offset += pageSize;
	}
}

/**
 * Create the production Dexie-backed store for site snapshots.
 *
 * @param {Object} options Store configuration
 * @param {string} options.dbName Database name
 * @param {string} options.sitesTable Sites table name
 * @returns {{getSnapshotMeta: () => Promise<{revision: string, count: number}|null>, replaceSnapshot: (input: {revision: string, items: Array}) => Promise<void>, readAll: (orderBy?: string) => Promise<Array>}}
 */
export function createDexieSnapshotStore( { dbName, sitesTable } ) {
	const db = new Dexie( dbName );
	db.version( 1 ).stores( {
		[ sitesTable ]: 'id,name,url',
	} );
	db.version( 2 ).stores( {
		[ sitesTable ]: 'id,name,url,timestamp',
	} );
	db.version( 3 ).stores( {
		[ sitesTable ]: 'id,name,url,timestamp,blog_id',
	} );
	db.version( 4 ).stores( {
		[ sitesTable ]: 'id,name,url,blog_id',
		catalog_meta: 'key',
	} );

	const metaTable = db.table( 'catalog_meta' );
	const siteTable = db.table( sitesTable );

	return {
		async getSnapshotMeta() {
			const meta = await metaTable.get( 'snapshot' );
			if ( ! meta?.revision ) {
				return null;
			}

			return {
				revision: meta.revision,
				count: Number( meta.count ) || 0,
			};
		},

		async replaceSnapshot( { revision, items } ) {
			await db.transaction( 'rw', siteTable, metaTable, async () => {
				await siteTable.clear();
				if ( items.length > 0 ) {
					await siteTable.bulkPut( items );
				}
				await metaTable.put( {
					key: 'snapshot',
					revision,
					count: items.length,
				} );
			} );
		},

		async readAll( orderBy = 'name' ) {
			return siteTable.orderBy( orderBy ).toArray();
		},
	};
}
