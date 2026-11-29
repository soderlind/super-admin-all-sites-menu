/**
 * @jest-environment jsdom
 */

import { observeMenuHeight } from '../../src/modules/observe';

describe( 'observeMenuHeight', () => {
	let ioCallback;
	let mediaMatches;
	let mediaListener;

	beforeEach( () => {
		document.body.innerHTML = `
			<li id="wp-admin-bar-my-sites">
				<div class="ab-sub-wrapper">
					<ul id="wp-admin-bar-my-sites-list"></ul>
				</div>
			</li>
		`;
		mediaMatches = true;
		window.matchMedia = jest.fn( () => ( {
			get matches() {
				return mediaMatches;
			},
			addEventListener: ( type, listener ) => {
				mediaListener = listener;
			},
		} ) );
		window.IntersectionObserver = jest.fn( ( cb ) => {
			ioCallback = cb;
			return { observe: jest.fn() };
		} );
		window.innerHeight = 500;
	} );

	const wrapper = () =>
		document.querySelector( '#wp-admin-bar-my-sites > .ab-sub-wrapper' );
	const overflow = () =>
		ioCallback( [ { boundingClientRect: { bottom: 900 } } ] );

	it( 'does nothing when IntersectionObserver is unavailable', () => {
		delete window.IntersectionObserver;

		expect(
			observeMenuHeight(
				document.getElementById( 'wp-admin-bar-my-sites-list' )
			)
		).toBeUndefined();
	} );

	it( 'caps the menu height when it overflows on desktop', () => {
		observeMenuHeight(
			document.getElementById( 'wp-admin-bar-my-sites-list' )
		);
		overflow();

		expect( wrapper().style.height ).toBe( 'calc(100vh - 32px)' );
	} );

	it( 'clears inline styles when leaving desktop width', () => {
		observeMenuHeight(
			document.getElementById( 'wp-admin-bar-my-sites-list' )
		);
		overflow();

		mediaMatches = false;
		mediaListener( { matches: false } );

		expect( wrapper().style.height ).toBe( '' );
		expect(
			document.getElementById( 'wp-admin-bar-my-sites-list' ).style
				.paddingBottom
		).toBe( '' );
	} );
} );
