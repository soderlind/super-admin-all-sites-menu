import { createLoadMore } from '../../src/modules/load-more';

function setup( { load, observer = true, ...options } = {} ) {
	const element = document.createElement( 'li' );
	let callback;
	const observerMock = {
		observe: jest.fn( () => callback() ),
		unobserve: jest.fn(),
		disconnect: jest.fn(),
	};
	const observe = jest.fn( ( el, cb ) => {
		callback = cb;
		return observer ? observerMock : null;
	} );
	const schedule = jest.fn();
	const render = jest.fn();

	const controller = createLoadMore( {
		element,
		load,
		render,
		observe,
		schedule,
		...options,
	} );

	return {
		element,
		controller,
		render,
		schedule,
		observerMock,
		intersect: () => callback(),
	};
}

const flush = () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

describe( 'createLoadMore', () => {
	it( 'renders once, hides the trigger and stops observing', async () => {
		const load = jest.fn().mockResolvedValue( [ { id: 1 } ] );
		const { element, controller, render, observerMock, intersect } = setup(
			{ load }
		);

		intersect();
		intersect();
		await flush();

		expect( load ).toHaveBeenCalledTimes( 1 );
		expect( render ).toHaveBeenCalledWith( [ { id: 1 } ] );
		expect( controller.getState() ).toBe( 'rendered' );
		expect( element.style.display ).toBe( 'none' );
		expect( observerMock.disconnect ).toHaveBeenCalled();
	} );

	it( 'retries silently with backoff after a failure', async () => {
		const load = jest
			.fn()
			.mockRejectedValueOnce( new Error( 'offline' ) )
			.mockRejectedValueOnce( new Error( 'offline' ) )
			.mockResolvedValueOnce( [] );
		const { controller, render, schedule, observerMock, intersect } = setup(
			{ load }
		);

		intersect();
		await flush();
		expect( controller.getState() ).toBe( 'cooldown' );
		expect( observerMock.unobserve ).toHaveBeenCalled();
		expect( render ).not.toHaveBeenCalled();
		expect( schedule ).toHaveBeenLastCalledWith(
			expect.any( Function ),
			1000
		);

		// The scheduled retry re-observes, which reports the current intersection.
		schedule.mock.calls[ 0 ][ 0 ]();
		await flush();
		expect( schedule ).toHaveBeenLastCalledWith(
			expect.any( Function ),
			2000
		);

		schedule.mock.calls[ 1 ][ 0 ]();
		await flush();
		expect( controller.getState() ).toBe( 'rendered' );
		expect( console ).toHaveWarned();
	} );

	it( 'ignores visibility changes during the cooldown', async () => {
		const load = jest
			.fn()
			.mockRejectedValueOnce( new Error( 'offline' ) )
			.mockResolvedValueOnce( [] );
		const { controller, schedule, intersect } = setup( { load } );

		intersect();
		await flush();
		// Closing and reopening the menu before the backoff expires.
		intersect();
		intersect();
		await flush();

		expect( load ).toHaveBeenCalledTimes( 1 );
		expect( schedule ).toHaveBeenCalledTimes( 1 );
		expect( controller.getState() ).toBe( 'cooldown' );

		schedule.mock.calls[ 0 ][ 0 ]();
		schedule.mock.calls[ 0 ][ 0 ]();
		await flush();
		expect( load ).toHaveBeenCalledTimes( 2 );
		expect( controller.getState() ).toBe( 'rendered' );
		expect( console ).toHaveWarned();
	} );

	it( 'stops retrying on a fatal error', async () => {
		const fatal = { code: 'expired', message: 'Reload' };
		const load = jest.fn().mockRejectedValue( fatal );
		const onFatal = jest.fn();
		const { controller, schedule, observerMock, intersect } = setup( {
			load,
			isFatal: ( error ) => error.code === 'expired',
			onFatal,
		} );

		intersect();
		await flush();
		intersect();
		await flush();

		expect( load ).toHaveBeenCalledTimes( 1 );
		expect( controller.getState() ).toBe( 'failed' );
		expect( schedule ).not.toHaveBeenCalled();
		expect( observerMock.disconnect ).toHaveBeenCalled();
		expect( onFatal ).toHaveBeenCalledWith( fatal );
		expect( console ).toHaveWarned();
	} );

	it( 'loads immediately when IntersectionObserver is unavailable', async () => {
		const load = jest.fn().mockResolvedValue( [] );
		const { controller } = setup( { load, observer: false } );

		await flush();

		expect( load ).toHaveBeenCalledTimes( 1 );
		expect( controller.getState() ).toBe( 'rendered' );
	} );
} );
