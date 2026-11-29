/**
 * @jest-environment jsdom
 */

let fetchSitesPage;
let apiFetchMock;

beforeEach( () => {
	jest.resetModules();

	global.pluginAllSitesMenu = {
		nonce: 'test-nonce',
		restURL: '/wp-json/super-admin-all-sites-menu/v1/sites',
		revision: 'r-1',
	};

	apiFetchMock = jest.fn();
	apiFetchMock.use = jest.fn();
	apiFetchMock.createNonceMiddleware = jest
		.fn()
		.mockReturnValue( 'nonce-mw' );

	jest.doMock( '@wordpress/api-fetch', () => ( {
		__esModule: true,
		default: apiFetchMock,
	} ) );

	( { fetchSitesPage } = require( '../../src/modules/rest' ) );
} );

afterEach( () => {
	delete global.pluginAllSitesMenu;
} );

describe( 'fetchSitesPage', () => {
	it( 'registers nonce middleware only once across pages', async () => {
		apiFetchMock.mockResolvedValue( {
			response: 'success',
			data: [ { id: 1 } ],
			revision: 'r-1',
		} );

		await fetchSitesPage( { offset: 0 } );
		await fetchSitesPage( { offset: 100 } );

		expect( apiFetchMock.use ).toHaveBeenCalledTimes( 1 );
		expect( apiFetchMock.mock.calls[ 1 ][ 0 ].data.offset ).toBe( 100 );
	} );

	it( 'returns items with the server revision', async () => {
		apiFetchMock.mockResolvedValueOnce( {
			response: 'success',
			data: [ { id: 1 } ],
			revision: 'r-2',
		} );

		await expect(
			fetchSitesPage( { offset: 0, expectedRevision: 'r-1' } )
		).resolves.toEqual( {
			revision: 'r-2',
			items: [ { id: 1 } ],
			done: false,
		} );
	} );

	it.each( [ 'done', 'unobserve' ] )(
		'treats "%s" as the end of the catalog',
		async ( response ) => {
			apiFetchMock.mockResolvedValueOnce( {
				response,
				data: '',
				revision: 'r-1',
			} );

			await expect( fetchSitesPage() ).resolves.toEqual( {
				revision: 'r-1',
				items: [],
				done: true,
			} );
		}
	);

	it.each( [
		null,
		{ response: 'success', data: 'x' },
		{ response: 'nope' },
	] )( 'throws on invalid response %p', async ( res ) => {
		apiFetchMock.mockResolvedValueOnce( res );

		await expect( fetchSitesPage() ).rejects.toThrow(
			'Invalid response format'
		);
	} );

	it( 'maps an expired revision to RevisionExpiredError', async () => {
		apiFetchMock.mockRejectedValueOnce( {
			code: 'all_sites_menu_revision_expired',
			message: 'The sites catalog changed.',
			data: { status: 409 },
		} );

		await expect( fetchSitesPage() ).rejects.toMatchObject( {
			name: 'RevisionExpiredError',
			message: 'The sites catalog changed.',
		} );
	} );

	it( 'rethrows other REST errors', async () => {
		const error = { code: 'rest_forbidden', message: 'Nope' };
		apiFetchMock.mockRejectedValueOnce( error );

		await expect( fetchSitesPage() ).rejects.toBe( error );
		expect( console ).toHaveErrored();
	} );
} );
