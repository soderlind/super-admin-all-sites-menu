let refreshAdminbar;

describe( 'refreshAdminbar', () => {
	beforeEach( () => {
		// Re-import the module for each test to reset attachment tracking.
		jest.resetModules();
		( { refreshAdminbar } = require( '../../src/modules/refresh' ) );

		document.body.innerHTML = `
			<input id="outside" />
			<ul id="wp-admin-bar-my-sites-list">
				<li class="menupop" id="site-1">
					<a class="ab-item" aria-haspopup="true" aria-expanded="false" href="#1">Site 1</a>
					<div class="ab-sub-wrapper">
						<ul class="ab-submenu">
							<li><a class="ab-item" href="#1d">Dashboard</a></li>
						</ul>
					</div>
				</li>
				<li class="menupop" id="site-2">
					<a class="ab-item" aria-haspopup="true" aria-expanded="false" href="#2">Site 2</a>
				</li>
			</ul>
		`;
	} );

	afterEach( () => {
		document.body.innerHTML = '';
	} );

	const site = ( n ) => document.getElementById( `site-${ n }` );
	const isOpen = ( item ) =>
		item.classList.contains( 'hover' ) &&
		item
			.querySelector( '[aria-haspopup]' )
			.getAttribute( 'aria-expanded' ) === 'true';

	it( 'does not throw when menu element is missing', () => {
		document.body.innerHTML = '';
		expect( () => refreshAdminbar() ).not.toThrow();
	} );

	it( 'opens on mouseenter and closes on mouseleave', () => {
		refreshAdminbar();

		site( 1 ).dispatchEvent( new MouseEvent( 'mouseenter' ) );
		expect( isOpen( site( 1 ) ) ).toBe( true );

		site( 1 ).dispatchEvent( new MouseEvent( 'mouseleave' ) );
		expect( site( 1 ).classList.contains( 'hover' ) ).toBe( false );
		expect(
			site( 1 )
				.querySelector( '[aria-haspopup]' )
				.getAttribute( 'aria-expanded' )
		).toBe( 'false' );
	} );

	it( 'keeps only one item open when hovering another', () => {
		refreshAdminbar();

		site( 1 ).querySelector( 'a' ).focus();
		site( 2 ).dispatchEvent( new MouseEvent( 'mouseenter' ) );

		expect( isOpen( site( 1 ) ) ).toBe( false );
		expect( isOpen( site( 2 ) ) ).toBe( true );
	} );

	it( 'closes on mouseleave when focus came from a mouse click', () => {
		refreshAdminbar();
		const link = site( 1 ).querySelector( 'a' );

		site( 1 ).dispatchEvent( new MouseEvent( 'mouseenter' ) );
		link.focus();
		jest.spyOn( link, 'matches' ).mockReturnValue( false );
		site( 1 ).dispatchEvent( new MouseEvent( 'mouseleave' ) );
		expect( isOpen( site( 1 ) ) ).toBe( false );
	} );

	it( 'stays open on mouseleave while it holds keyboard focus', () => {
		refreshAdminbar();
		const link = site( 1 ).querySelector( 'a' );

		link.focus();
		jest.spyOn( link, 'matches' ).mockReturnValue( true );
		site( 1 ).dispatchEvent( new MouseEvent( 'mouseleave' ) );
		expect( isOpen( site( 1 ) ) ).toBe( true );
	} );

	it( 'opens on focus and stays open while focus moves inside the item', () => {
		refreshAdminbar();

		site( 1 ).querySelector( 'a' ).focus();
		expect( isOpen( site( 1 ) ) ).toBe( true );

		site( 1 ).querySelector( '.ab-submenu a' ).focus();
		expect( isOpen( site( 1 ) ) ).toBe( true );
	} );

	it( 'closes when focus moves to another item or out of the menu', () => {
		refreshAdminbar();

		site( 1 ).querySelector( 'a' ).focus();
		site( 2 ).querySelector( 'a' ).focus();
		expect( isOpen( site( 1 ) ) ).toBe( false );
		expect( isOpen( site( 2 ) ) ).toBe( true );

		document.getElementById( 'outside' ).focus();
		expect( isOpen( site( 2 ) ) ).toBe( false );
	} );

	it( 'does not trap Tab', () => {
		refreshAdminbar();

		const event = new KeyboardEvent( 'keydown', {
			key: 'Tab',
			bubbles: true,
			cancelable: true,
		} );
		site( 1 ).querySelector( 'a' ).dispatchEvent( event );

		expect( event.defaultPrevented ).toBe( false );
	} );

	it( 'closes on Escape and returns focus to the item link without reopening', () => {
		refreshAdminbar();

		const submenuLink = site( 1 ).querySelector( '.ab-submenu a' );
		submenuLink.focus();
		submenuLink.dispatchEvent(
			new KeyboardEvent( 'keydown', { key: 'Escape', bubbles: true } )
		);

		expect( isOpen( site( 1 ) ) ).toBe( false );
		expect( document.activeElement ).toBe( site( 1 ).querySelector( 'a' ) );
	} );

	it( 'does not duplicate listeners when called multiple times', () => {
		refreshAdminbar();
		refreshAdminbar();

		const addSpy = jest.spyOn(
			document.getElementById( 'wp-admin-bar-my-sites-list' ),
			'addEventListener'
		);
		refreshAdminbar();

		expect( addSpy ).not.toHaveBeenCalled();
	} );

	it( 'attaches to a replaced menu element', () => {
		refreshAdminbar();

		const list = document.getElementById( 'wp-admin-bar-my-sites-list' );
		list.replaceWith( list.cloneNode( true ) );
		refreshAdminbar();

		site( 1 ).dispatchEvent( new MouseEvent( 'mouseenter' ) );
		expect( isOpen( site( 1 ) ) ).toBe( true );
	} );
} );
