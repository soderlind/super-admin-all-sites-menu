/**
 * Submenu behaviour for dynamically inserted site menus.
 *
 * Each site item is either closed or open, and at most one item is open.
 * `setOpen()` is the only transition and keeps the `hover` class and
 * `aria-expanded` in sync.
 *   closed → open:  mouseenter, focus moves into the item (others close)
 *   open → closed:  mouseleave (unless it holds keyboard focus), focus leaves
 *                   the item, Escape
 *
 * Submenu offset adjustment based on:
 * @see https://qiita.com/zephyr7501/items/dd0967fddabd888b28c4
 */

const attached = new WeakSet();

export function refreshAdminbar() {
	const sitemenu = document.getElementById( 'wp-admin-bar-my-sites-list' );
	if ( ! sitemenu || attached.has( sitemenu ) ) {
		return;
	}
	attached.add( sitemenu );

	const itemFor = ( node ) => {
		const item = node?.closest?.( 'li.menupop' );
		return item && item !== sitemenu && sitemenu.contains( item )
			? item
			: null;
	};

	sitemenu.addEventListener(
		'mouseenter',
		( e ) => {
			e.stopPropagation();
			if ( e.target.classList?.contains( 'menupop' ) ) {
				open( e.target );
			}
		},
		{ capture: true }
	);

	sitemenu.addEventListener(
		'mouseleave',
		( e ) => {
			e.stopPropagation();
			if (
				e.target.classList?.contains( 'menupop' ) &&
				! hasKeyboardFocus( e.target )
			) {
				setOpen( e.target, false );
			}
		},
		{ capture: true }
	);

	const open = ( item ) => {
		sitemenu.querySelectorAll( 'li.menupop.hover' ).forEach( ( other ) => {
			if ( other !== item && ! other.contains( item ) ) {
				setOpen( other, false );
			}
		} );
		setOpen( item, true );
	};

	// Set while Escape returns focus to the item link, so focusin doesn't reopen it.
	let closingByEscape = null;

	sitemenu.addEventListener( 'focusin', ( e ) => {
		const item = itemFor( e.target );
		if ( item && item !== closingByEscape ) {
			open( item );
		}
	} );

	sitemenu.addEventListener( 'focusout', ( e ) => {
		const item = itemFor( e.target );
		if ( item && ! item.contains( e.relatedTarget ) ) {
			setOpen( item, false );
		}
	} );

	sitemenu.addEventListener( 'keydown', ( e ) => {
		if ( e.key !== 'Escape' ) {
			return;
		}
		const item = itemFor( e.target );
		if ( item?.classList.contains( 'hover' ) ) {
			e.stopPropagation();
			setOpen( item, false );
			closingByEscape = item;
			item.querySelector( ':scope > .ab-item' )?.focus();
			closingByEscape = null;
		}
	} );
}

function hasKeyboardFocus( item ) {
	const active = document.activeElement;
	if ( ! active || ! item.contains( active ) ) {
		return false;
	}
	try {
		return active.matches( ':focus-visible' );
	} catch {
		return true;
	}
}

function setOpen( item, open ) {
	item.classList.toggle( 'hover', open );
	item.querySelector( ':scope > [aria-haspopup]' )?.setAttribute(
		'aria-expanded',
		String( open )
	);
	if ( open ) {
		adjustSubmenuOffset( item );
	}
}

function adjustSubmenuOffset( element ) {
	const subMenu = element.querySelector( '.ab-submenu' );
	if ( ! subMenu ) {
		return;
	}

	const top = element.getBoundingClientRect().top;
	subMenu.style.top = `${ top - 6 }px`;
	subMenu.style.bottom = '';

	if ( subMenu.getBoundingClientRect().bottom > window.innerHeight ) {
		subMenu.style.top = 'auto';
		subMenu.style.bottom = '0';
	}
}
