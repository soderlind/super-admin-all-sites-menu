import {
	createAllSitesCatalog,
	RevisionExpiredError,
} from '../../src/modules/catalog';

function createStoreMock( { revision = null, items = [] } = {} ) {
	let snapshotRevision = revision;
	let snapshotItems = [ ...items ];

	return {
		getSnapshotMeta: jest.fn( async () => {
			if ( ! snapshotRevision ) {
				return null;
			}

			return {
				revision: snapshotRevision,
				count: snapshotItems.length,
			};
		} ),
		replaceSnapshot: jest.fn(
			async ( { revision: nextRevision, items: nextItems } ) => {
				snapshotRevision = nextRevision;
				snapshotItems = [ ...nextItems ];
			}
		),
		readAll: jest.fn( async () => snapshotItems ),
	};
}

describe( 'createAllSitesCatalog', () => {
	it( 'reuses the local snapshot when revisions match', async () => {
		const store = createStoreMock( {
			revision: 'r-1',
			items: [ { id: 'blog-1' }, { id: 'blog-2' } ],
		} );
		const remote = { fetchPage: jest.fn() };

		const catalog = createAllSitesCatalog( { remote, store } );
		const result = await catalog.boot( { revision: 'r-1', pageSize: 100 } );

		expect( result ).toEqual( {
			revision: 'r-1',
			source: 'cache',
			count: 2,
		} );
		expect( remote.fetchPage ).not.toHaveBeenCalled();
	} );

	it( 'refills when the stored revision is stale', async () => {
		const store = createStoreMock( {
			revision: 'stale',
			items: [ { id: 'blog-old' } ],
		} );
		const remote = {
			fetchPage: jest
				.fn()
				.mockResolvedValueOnce( {
					revision: 'fresh',
					items: [ { id: 'blog-1' } ],
					done: false,
				} )
				.mockResolvedValueOnce( {
					revision: 'fresh',
					items: [ { id: 'blog-2' } ],
					done: true,
				} ),
		};

		const catalog = createAllSitesCatalog( { remote, store } );
		const result = await catalog.boot( { revision: 'fresh', pageSize: 1 } );

		expect( result ).toEqual( {
			revision: 'fresh',
			source: 'network',
			count: 2,
		} );
		expect( store.replaceSnapshot ).toHaveBeenCalledWith( {
			revision: 'fresh',
			items: [ { id: 'blog-1' }, { id: 'blog-2' } ],
		} );
		expect( remote.fetchPage ).toHaveBeenNthCalledWith( 1, {
			offset: 0,
			limit: 1,
			expectedRevision: 'fresh',
		} );
		expect( remote.fetchPage ).toHaveBeenNthCalledWith( 2, {
			offset: 1,
			limit: 1,
			expectedRevision: 'fresh',
		} );
	} );

	it( 'falls back to the stale snapshot when hydration fails', async () => {
		const store = createStoreMock( {
			revision: 'stale',
			items: [ { id: 'blog-old' } ],
		} );
		const remote = {
			fetchPage: jest
				.fn()
				.mockRejectedValue( new Error( 'Network failure' ) ),
		};

		const catalog = createAllSitesCatalog( { remote, store } );
		const result = await catalog.boot( {
			revision: 'fresh',
			pageSize: 100,
		} );

		expect( result ).toEqual( {
			revision: 'stale',
			source: 'stale',
			count: 1,
		} );
		expect( store.replaceSnapshot ).not.toHaveBeenCalled();
		expect( await catalog.list() ).toEqual( [ { id: 'blog-old' } ] );
	} );

	it( 'does not mask an expired revision with the stale snapshot', async () => {
		const store = createStoreMock( {
			revision: 'stale',
			items: [ { id: 'blog-old' } ],
		} );
		const remote = {
			fetchPage: jest
				.fn()
				.mockRejectedValue( new RevisionExpiredError() ),
		};

		const catalog = createAllSitesCatalog( { remote, store } );

		await expect(
			catalog.boot( { revision: 'fresh', pageSize: 100 } )
		).rejects.toBeInstanceOf( RevisionExpiredError );
		expect( catalog.getState().status ).toBe( 'failed' );
	} );

	it( 'rejects and allows a later retry when nothing is cached', async () => {
		const store = createStoreMock();
		const remote = {
			fetchPage: jest
				.fn()
				.mockRejectedValueOnce( new Error( 'Network failure' ) )
				.mockResolvedValueOnce( {
					revision: 'fresh',
					items: [ { id: 'blog-1' } ],
					done: true,
				} ),
		};

		const catalog = createAllSitesCatalog( { remote, store } );
		const manifest = { revision: 'fresh', pageSize: 100 };

		await expect( catalog.boot( manifest ) ).rejects.toThrow(
			'Network failure'
		);
		expect( catalog.getState().status ).toBe( 'failed' );

		await expect( catalog.boot( manifest ) ).resolves.toMatchObject( {
			source: 'network',
		} );
		expect( catalog.getState().status ).toBe( 'ready' );
	} );

	it( 'retries once against the newer revision reported mid-hydration', async () => {
		const store = createStoreMock();
		const remote = {
			fetchPage: jest
				.fn()
				.mockResolvedValueOnce( {
					revision: 'fresh',
					items: [ { id: 'blog-1' } ],
					done: false,
				} )
				.mockResolvedValueOnce( {
					revision: 'newer',
					items: [ { id: 'blog-2' } ],
					done: false,
				} )
				.mockResolvedValueOnce( {
					revision: 'newer',
					items: [ { id: 'blog-1' } ],
					done: true,
				} ),
		};

		const catalog = createAllSitesCatalog( { remote, store } );
		const result = await catalog.boot( { revision: 'fresh', pageSize: 1 } );

		expect( result ).toEqual( {
			revision: 'newer',
			source: 'network',
			count: 1,
		} );
		expect( remote.fetchPage ).toHaveBeenLastCalledWith( {
			offset: 0,
			limit: 1,
			expectedRevision: 'newer',
		} );
	} );

	it( 'rejects when the revision keeps changing and nothing is cached', async () => {
		const store = createStoreMock();
		let n = 0;
		const remote = {
			fetchPage: jest.fn( async () => ( {
				revision: `r-${ ++n }`,
				items: [],
				done: true,
			} ) ),
		};

		const catalog = createAllSitesCatalog( { remote, store } );

		await expect(
			catalog.boot( { revision: 'r-0', pageSize: 1 } )
		).rejects.toThrow( 'Catalog revision changed during hydration' );
		expect( remote.fetchPage ).toHaveBeenCalledTimes( 2 );
		expect( store.replaceSnapshot ).not.toHaveBeenCalled();
	} );

	it( 'stops paging after a short page', async () => {
		const store = createStoreMock();
		const remote = {
			fetchPage: jest.fn().mockResolvedValue( {
				revision: 'fresh',
				items: [ { id: 'blog-1' } ],
				done: false,
			} ),
		};

		const catalog = createAllSitesCatalog( { remote, store } );
		await catalog.boot( { revision: 'fresh', pageSize: 100 } );

		expect( remote.fetchPage ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'serves concurrent and later boots from one hydration', async () => {
		const store = createStoreMock( { revision: 'r-1', items: [] } );
		const catalog = createAllSitesCatalog( {
			remote: { fetchPage: jest.fn() },
			store,
		} );
		const manifest = { revision: 'r-1', pageSize: 100 };

		const [ first, second ] = await Promise.all( [
			catalog.boot( manifest ),
			catalog.boot( manifest ),
		] );
		await catalog.boot( manifest );

		expect( first ).toBe( second );
		expect( store.getSnapshotMeta ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'reads the active snapshot through list()', async () => {
		const store = createStoreMock();
		const remote = {
			fetchPage: jest.fn().mockResolvedValue( {
				revision: 'fresh',
				items: [ { id: 'blog-2' }, { id: 'blog-1' } ],
				done: true,
			} ),
		};

		const catalog = createAllSitesCatalog( { remote, store } );
		await catalog.boot( { revision: 'fresh', pageSize: 100 } );

		const sites = await catalog.list( 'blog_id' );

		expect( sites ).toEqual( [ { id: 'blog-2' }, { id: 'blog-1' } ] );
		expect( store.readAll ).toHaveBeenCalledWith( 'blog_id' );
	} );
} );
